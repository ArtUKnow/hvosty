"""Хвосты. Личные записи отделены от публичного расписания МАИ."""
import hashlib
import json
import os
import re
import secrets
import sqlite3
import ssl
import time
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen, Request

from flask import Flask, request, g, jsonify
from news import SCHEMA, register_news
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__, static_folder=None)
app.config['MAX_CONTENT_LENGTH'] = 512 * 1024
BASE = Path(__file__).resolve().parent
DB = Path(os.environ.get('HV_DB', BASE / 'hvosty.db'))
ORIGIN = os.environ.get('HV_ORIGIN', 'https://hvosty.uxuid.ru')
HTTPS = ORIGIN.startswith('https:')
COOKIE = '__Host-hvosty' if HTTPS else 'hvosty-local'
MAI = 'https://public.mai.ru/schedule/data/'
CTX = ssl.create_default_context(cafile=str(BASE / 'mai-ca.pem'))
with sqlite3.connect(DB, timeout=10) as init:
    init.executescript('''
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT UNIQUE, password TEXT, expires INTEGER,
      faculty TEXT, grp TEXT, state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value TEXT NOT NULL, fetched INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS student_directory (
      grp TEXT NOT NULL, name_key TEXT NOT NULL, position INTEGER NOT NULL CHECK(position > 0),
      PRIMARY KEY(grp, name_key), UNIQUE(grp, position));
    ''')
    init.executescript(SCHEMA)
init.close()


class Problem(Exception):
    def __init__(self, msg, code=400):
        self.msg, self.code = msg, code


@app.errorhandler(Problem)
def problem(e):
    return jsonify(error=e.msg), e.code


@app.before_request
def guard():
    if request.method != 'GET':
        if request.headers.get('Origin') != ORIGIN or not request.is_json:
            raise Problem('Открой «Хвосты» в новой вкладке и повтори действие.', 403)
        if not isinstance(request.json, dict):
            raise Problem('Сервер не смог прочитать данные формы.')
    g.db = sqlite3.connect(DB, timeout=8)
    g.db.row_factory = sqlite3.Row
    g.db.execute('PRAGMA foreign_keys=ON')
    g.now = int(time.time())
    g.token = hashlib.sha256(request.cookies.get(COOKIE,'').encode()).hexdigest()


@app.after_request
def private(response):
    response.headers['Cache-Control'] = 'no-store'
    return response


@app.teardown_request
def close(_):
    if 'db' in g:
        g.db.close()


def user(optional=False):
    row = g.db.execute('''SELECT u.* FROM users u JOIN sessions s ON u.id=s.uid
        WHERE token=? AND s.expires>? AND (u.expires IS NULL OR u.expires>?)''',
        (g.token, g.now, g.now)).fetchone()
    if not row and not optional:
        raise Problem('Срок входа истёк. Войди снова.', 401)
    return row


register_news(app, user, Problem)


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def classes(src, group):
    if src.get('group') != group:
        raise ValueError('Unexpected group')
    rows = []
    kinds = {'ЛК':'Лекция','ЛР':'Лабораторная','ПЗ':'Практика','ЭК':'Экзамен','Экзамен':'Экзамен','ЗЧ':'Зачёт','КП':'Курсовой проект'}
    for d, day in src.items():
        if not re.fullmatch(r'\d{2}\.\d{2}\.\d{4}', d):
            continue
        date = datetime.strptime(d, '%d.%m.%Y').date().isoformat()
        for bunch in day['pairs'].values():
            for subject, info in bunch.items():
                def hm(k):
                    return datetime.strptime(info[k], '%H:%M:%S').strftime('%H:%M')
                room = ', '.join(filter(None, info['room'].values()))
                names = (info.get('lector') or {}).values()
                teacher = ', '.join(dict.fromkeys(name.strip() for name in names if name and name.strip()))
                kind = ', '.join(kinds.get(k,k) for k,v in info['type'].items() if v)
                rows.append(dict(id='mai-'+str(len(rows)), date=date, time=hm('time_start'),
                                 end=hm('time_end'), subject=subject, type=kind or 'Занятие',
                                 room=room or 'Аудитория не указана', teacher=teacher, mai=True))
    if not rows:
        raise ValueError('No published classes')
    return rows


def mai(group='', refresh=False):
    key = group or 'groups'
    old = g.db.execute('SELECT * FROM cache WHERE key=?',(key,)).fetchone()
    if old and g.now - old['fetched'] < (180 if refresh else 21600):
        cached = json.loads(old['value'])
        # Refresh earlier schedules once to include lecturer names.
        if not group or all('teacher' in lesson for lesson in cached):
            return cached,old['fetched'],None
    # Public MAI file naming convention.
    name = hashlib.md5(group.encode(), usedforsecurity=False).hexdigest() if group else 'groups'
    try:
        req = Request(MAI + name + '.json',headers={'User-Agent':'Hvosty/1.0 (hvosty.uxuid.ru)'})
        with urlopen(req, timeout=7, context=CTX) as r:
            src = json.loads(r.read(6 * 1024 * 1024))
        if group:
            data = classes(src,group)
        else:
            data = [dict(name=o['name'],fac=o['fac'],course=str(o['course'])) for o in src if o['name'] and o['fac']]
            if not data:
                raise ValueError('No groups')
    except (OSError,ValueError,TypeError,KeyError,AttributeError) as exc:
        app.logger.warning('MAI data unavailable: %s', exc)
        if old:
            return json.loads(old['value']), old['fetched'], 'Сайт МАИ не ответил, поэтому мы показываем сохранённую копию.'
        raise Problem('Сайт МАИ не ответил. Попробуй загрузить данные позже.',503) from exc
    with g.db:
        g.db.execute('INSERT OR REPLACE INTO cache VALUES(?,?,?)',(key,compact(data),g.now))
    return data,g.now,None


def selected_group(obj):
    group,fac = obj.get('group'),obj.get('faculty')
    if not group or not fac:
        raise Problem('Выбери группу МАИ.')
    if not any(s['name']==group and s['fac']==fac for s in mai()[0]):
        raise Problem('Проверь, к какому институту относится группа, и выбери её из списка.')
    return fac,group


def group_data(obj):
    fac,group = selected_group(obj)
    return fac,group,mai(group,True)


def student_key(name):
    return ' '.join(name.casefold().replace('ё', 'е').split())


def profile(row, schedule=None):
    if not row:
        return jsonify(account=None)
    if row['grp'] and not schedule:
        try:
            schedule = mai(row['grp'])
        except Problem as exc:
            schedule = ([],None,exc.msg)
    lessons,ts,warning = schedule or ([],None,None)
    state = json.loads(row['state'])
    name = state.get('fullName')
    student = None
    if row['grp'] and isinstance(name, str) and name:
        match = g.db.execute('SELECT position FROM student_directory WHERE grp=? AND name_key=?',
                             (row['grp'], student_key(name))).fetchone()
        if match:
            student = dict(group=row['grp'], fullName=name, position=match['position'])
    return jsonify(account=dict(login=row['login'], demo=row['login'] is None, uid=row['id'],
                    faculty=row['faculty'], group=row['grp'], student=student, updated=ts, warning=warning),
                    lessons=lessons,state=state,revision=row['revision'])


def start(row,schedule=None):
    token = secrets.token_urlsafe(32)
    ttl = 86400 if not row['login'] else 86400*30
    with g.db:
        g.db.execute('DELETE FROM sessions WHERE token=? OR expires<=?',(g.token,g.now))
        g.db.execute('DELETE FROM users WHERE expires<=?',(g.now,))
        g.db.execute('INSERT INTO sessions VALUES(?,?,?)',
                     (hashlib.sha256(token.encode()).hexdigest(),row['id'],g.now+ttl))
    resp = profile(row,schedule)
    resp.set_cookie(COOKIE,token,max_age=ttl,httponly=True,secure=HTTPS,samesite='Lax',path='/')
    return resp


def validate(obj, require_name=False):
    if not isinstance(obj,dict):
        raise Problem('Сервер не смог прочитать записи.')
    if require_name or 'fullName' in obj:
        name = obj.get('fullName')
        if not isinstance(name, str) or not name.strip():
            raise Problem('Укажи ФИО.')
        if len(name) > 160:
            raise Problem('В ФИО может быть до 160 символов.')
        obj['fullName'] = ' '.join(name.split())
    obj['pet'] = 'cat'
    if not isinstance(obj.get('opened'),list) or not all(k in ('nerd','panic','six','cool','tiger','peng','cry','rest') for k in obj['opened']):
        raise Problem('Не удалось сохранить открытые ачивки.')
    for table in ('tasks','lessons'):
        items=obj.get(table)
        if not isinstance(items,list) or len(items)>1200:
            raise Problem('Список не сохранился. В нём может быть до 1200 записей.')
        for item in items:
            if not isinstance(item,dict) or not re.fullmatch('[a-zA-Z0-9_-]{1,90}',str(item.get('id',''))):
                raise Problem('Не удалось распознать одну из записей.')
            if not all(isinstance(item.get(k),str) for k in (['subject','date','time','title'] if table=='tasks' else ['subject','date','time','room','type','end'])):
                raise Problem('Проверь, все ли обязательные поля заполнены.')
            if table == 'lessons' and not isinstance(item.get('teacher', ''), str):
                raise Problem('Проверь имя преподавателя.')
            if item.get('mai') or str(item['id']).startswith('mai-'):
                raise Problem('Чтобы обновить пары из МАИ, заново загрузи расписание группы.')
    return compact(obj)


@app.get('/api/groups')
def groups():
    items,ts,warning=mai()
    return jsonify(groups=items,updated=ts,warning=warning)


@app.post('/api/schedule')
def guest_schedule():
    fac,group,(lessons,updated,warning) = group_data(request.json)
    return jsonify(faculty=fac,group=group,lessons=lessons,updated=updated,warning=warning)


@app.get('/api/me')
def me():
    return profile(user(True))


@app.post('/api/demo')
def demo():
    if user(True):
        raise Problem('Ты уже вошёл в аккаунт. Обнови страницу.',409)
    state=validate(request.json.get('state'))
    with g.db:
        uid=g.db.execute('INSERT INTO users(state,expires) VALUES (?,?)',(state,g.now+86400)).lastrowid
    return start(g.db.execute('SELECT * FROM users WHERE id=?',(uid,)).fetchone())


def credentials():
    login,password=request.json.get('login'),request.json.get('password')
    if not isinstance(login,str) or not re.fullmatch(r'[а-яА-ЯёЁa-zA-Z0-9_.-]{3,32}',login):
        raise Problem('В логине может быть от 3 до 32 знаков. Подойдут буквы, цифры, точка, дефис и подчёркивание.')
    if not isinstance(password,str) or not 8<=len(password)<=128:
        raise Problem('Введи пароль длиной от 8 до 128 символов.')
    return login.lower(),password


@app.post('/api/register')
def register():
    login,password=credentials()
    # Create the account and its guest records together. Imported classes stay separate.
    initial = request.json.get('state', dict(tasks=[],lessons=[],sound=False,opened=['nerd']))
    if isinstance(initial, dict) and 'fullName' in request.json:
        initial['fullName'] = request.json['fullName']
    state = validate(initial, require_name=True)
    fac,group = selected_group(request.json)
    hashed=generate_password_hash(password,method='scrypt')
    try:
        with g.db:
            uid=g.db.execute('INSERT INTO users(login,password,faculty,grp,state) VALUES(?,?,?,?,?)',
                             (login,hashed,fac,group,state)).lastrowid
    except sqlite3.IntegrityError as exc:
        raise Problem('Этот логин уже занят. Придумай другой или войди в свой аккаунт.',409) from exc
    return start(g.db.execute('SELECT * FROM users WHERE id=?',(uid,)).fetchone())


@app.post('/api/login')
def login():
    name,password=credentials()
    row=g.db.execute('SELECT * FROM users WHERE login=?',(name,)).fetchone()
    if not row:
        generate_password_hash(password,method='scrypt')
    if not row or not check_password_hash(row['password'],password):
        raise Problem('Проверь, правильно ли введены логин и пароль.',401)
    return start(row)


@app.post('/api/logout')
def logout():
    row=user(True)
    with g.db:
        g.db.execute('DELETE FROM sessions WHERE token=?',(g.token,))
        if row and row['login'] is None:
            g.db.execute('DELETE FROM users WHERE id=?',(row['id'],))
    resp=jsonify(ok=True)
    resp.delete_cookie(COOKIE,path='/',secure=HTTPS,httponly=True,samesite='Lax')
    return resp


@app.post('/api/state')
@app.post('/api/group')
@app.post("/api/reset")
def update():
    row=user()
    obj=request.json
    if obj.get('uid')!=row['id'] or obj.get('revision')!=row['revision']:
        raise Problem('В другой вкладке записи уже изменились. Скопируй свои правки, прежде чем обновить страницу.',409)
    schedule=None
    reset = request.path.endswith('/reset')
    if reset:
        if row['login'] is not None:
            raise Problem('Сброс доступен только в демоверсии.',403)
        fac,group=None,None
        text=validate(obj.get('state'))
    elif request.path.endswith('/group'):
        fac,group,schedule=group_data(obj)
        state=json.loads(row['state'])
        state['lessons']=[l for l in state['lessons'] if not l.get('example')]
        text=compact(state)
    else:
        fac,group=row['faculty'],row['grp']
        # Older accounts can still save their planner without a name.
        text=validate(obj.get('state'), require_name=bool(json.loads(row['state']).get('fullName')))
    with g.db:
        changed=g.db.execute('UPDATE users SET state=?,faculty=?,grp=?,revision=revision+1 WHERE id=? AND revision=?',
                             (text,fac,group,row['id'],row['revision'])).rowcount
    if not changed:
        raise Problem('Скопируй свои правки и обнови страницу, чтобы увидеть последние изменения.',409)
    if schedule or reset:
        return profile(user(), schedule)
    return jsonify(revision=row['revision']+1)
