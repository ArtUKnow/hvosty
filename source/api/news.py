"""Group news is independent of the public MAI group and of planner revisions."""
import json
import re
import secrets
from flask import g, jsonify, request

TTL = 7 * 86400
SCHEMA = """
CREATE TABLE IF NOT EXISTS tg_worker (
    singleton INTEGER PRIMARY KEY CHECK(singleton=1), bot INTEGER NOT NULL,
    username TEXT NOT NULL, heartbeat INTEGER NOT NULL, cursor INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tg_links (
    uid INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nonce TEXT UNIQUE, expires INTEGER, telegram INTEGER UNIQUE,
    chat INTEGER, title TEXT, joined INTEGER, problem TEXT, seen INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS tg_news (
    id INTEGER PRIMARY KEY AUTOINCREMENT, chat INTEGER NOT NULL, msg INTEGER NOT NULL,
    kind TEXT NOT NULL, body TEXT NOT NULL, published INTEGER NOT NULL, changed INTEGER NOT NULL,
    UNIQUE(chat,msg));
CREATE TABLE IF NOT EXISTS tg_analysis (
    news INTEGER PRIMARY KEY REFERENCES tg_news(id) ON DELETE CASCADE, facts TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tg_ignored (
    uid INTEGER REFERENCES tg_links(uid) ON DELETE CASCADE,
    news INTEGER REFERENCES tg_news(id) ON DELETE CASCADE, PRIMARY KEY(uid,news));
CREATE INDEX IF NOT EXISTS tg_latest ON tg_news(chat,changed);
"""

# A mention of a subject on its own is not an announcement.
TOPIC = re.compile(r'\b(?:пар(?:а|ы|у|е|ой|ам|ах|ой|ами)?|заняти\w*|лекц\w*|семинар\w*|'
                   r'практик\w*|лаб\w*|зач[её]т\w*|экзамен\w*|консультаци\w*|'
                   r'расписани\w*|препод\w*|физик\w*|матан\w*|английск\w*|аудитори\w*|ауд)\b')
CLOCK = re.compile(r'\b(?:[01]?\d|2[0-3])[:.][0-5]\d\b')
ROOM = re.compile(r'\b(?:ауд(?:итори\w*)?\.?|каб(?:инет\w*)?\.?|корпус\w*|гук)\s*№?\s*[а-яa-z]?-?\s*\d')
DEADLINE = re.compile(r'\b(?:дедлайн\w*|сдать|сда[тч]\w*|принима\w*|жду работы|прислать|присыла\w*)\b')


def classify(body):
    s = ' '.join(body.lower().split())
    if not s or s.startswith('/') or s.endswith('?'):
        return None
    topic, clock = TOPIC.search(s), CLOCK.search(s)
    if DEADLINE.search(s) and re.search(r'\b(?:до|срок\w*|к|завтра|сегодня|дедлайн\w*)\b', s):
        return 'due'
    if topic and re.search(r'\b(?:отмен\w*|не будет|не состо\w*|не прид[её]т|снима\w*|нет пар\w*)\b', s):
        if not re.search(r'\bне отмен\w*', s):
            return 'cancel'
    if ROOM.search(s) and (topic or re.search(r'\b(?:вместо|теперь|замен\w*|переход\w*|ид[её]м)\b', s)):
        return 'room'
    if topic and re.search(r'\b(?:перен\w*|сдви\w*|вместо|замен\w*|поменя\w*|измен\w*|раньше|позже)\b', s):
        if not re.search(r'\bне перен\w*', s):
            return 'move'
    if topic and (clock or re.search(r'\b(?:дистант\w*|онлайн|зум|zoom|дистанционно)\b', s)):
        return 'class'
    return None


def register_news(app, user, problem):
    def owner():
        row = user()
        if not row['login']:
            raise problem('Войди в аккаунт, чтобы подключить Telegram.', 403)
        if request.method == 'POST' and request.json.get('uid') != row['id']:
            raise problem('Аккаунт изменился. Обнови страницу.', 409)
        return row['id']

    def status():
        worker = g.db.execute('SELECT * FROM tg_worker WHERE singleton=1').fetchone()
        return worker['username'] if worker and worker['heartbeat'] >= g.now - 75 else None

    @app.get('/api/news')
    def news():
        uid = owner()
        link = g.db.execute('SELECT * FROM tg_links WHERE uid=?', (uid,)).fetchone()
        bot = status()
        if not link or (not link['chat'] and link['expires'] <= g.now):
            return jsonify(uid=uid, bot=bot, stage='off', items=[])
        if not link['chat']:
            return jsonify(uid=uid, bot=bot, stage='group' if link['telegram'] else 'start',
                           error=link['problem'], expires=link['expires'], items=[])
        rows = g.db.execute("""SELECT n.id,n.kind,n.body,n.changed,n.msg,a.facts,i.uid AS ignored
             FROM tg_news n LEFT JOIN tg_analysis a ON a.news=n.id
             LEFT JOIN tg_ignored i ON i.uid=? AND i.news=n.id
             WHERE n.chat=? AND n.published>=? AND n.changed>=?
             ORDER BY n.changed DESC,n.id DESC""",
             (uid,link['chat'],link['joined'],g.now-TTL))
        prefix = str(link['chat'])
        items = []
        for row in rows:
            facts = json.loads(row['facts']) if row['facts'] else None
            if len(items)>=40 and (not facts or facts['action'] not in ('move','room','cancel')):
                continue
            url = f"https://t.me/c/{prefix[4:]}/{row['msg']}" if prefix.startswith('-100') else None
            items.append(dict(row, url=url, facts=facts, ignored=bool(row['ignored'])))
        return jsonify(uid=uid, bot=bot, stage='linked', title=link['title'],
                       items=items, seen=link['seen'])

    @app.post('/api/news/link')
    def link_news():
        uid, bot = owner(), status()
        if not bot:
            raise problem('Бот пока не на связи. Попробуй подключиться позже.', 503)
        nonce = secrets.token_urlsafe(24)
        with g.db:
            row = g.db.execute('''INSERT INTO tg_links(uid,nonce,expires) VALUES (?,?,?)
                ON CONFLICT(uid) DO UPDATE SET nonce=excluded.nonce,expires=excluded.expires,
                telegram=NULL,problem=NULL WHERE chat IS NULL''', (uid, nonce, g.now + 600))
            if not row.rowcount:
                raise problem('Этот аккаунт уже подключён к чату.', 409)
        return jsonify(url=f'https://t.me/{bot}?start={nonce}', bot=bot, expires=g.now+600)

    @app.post('/api/news/disconnect')
    def disconnect():
        uid = owner()
        with g.db:
            g.db.execute('DELETE FROM tg_links WHERE uid=?', (uid,))
            g.db.execute('DELETE FROM tg_news WHERE NOT EXISTS (SELECT 1 FROM tg_links WHERE chat=tg_news.chat)')
        return jsonify(ok=True)

    @app.post('/api/news/read')
    def mark_read():
        uid = owner()
        last = request.json.get('id')
        if type(last) is not int or not 0 < last < 2**63:
            raise problem('Выбери новость из ленты.')
        with g.db:
            g.db.execute('''UPDATE tg_links SET seen=max(seen,?) WHERE uid=? AND EXISTS
                  (SELECT 1 FROM tg_news n WHERE n.id=? AND n.chat=tg_links.chat AND n.published>=joined)''',
                         (last, uid, last))
        return jsonify(ok=True)

    @app.post('/api/news/undo')
    def undo_notice():
        uid = owner()
        news_id = request.json.get('id')
        if type(news_id) is not int or not 0 < news_id < 2**63:
            raise problem('Выбери новость из ленты.')
        with g.db:
            row = g.db.execute("""SELECT 1 FROM tg_news n JOIN tg_links l ON l.chat=n.chat
                                  JOIN tg_analysis a ON n.id=a.news
                                  WHERE l.uid=? AND n.id=? AND n.published>=l.joined AND n.changed>=?""",
                               (uid, news_id, g.now-TTL)).fetchone()
            if not row:
                raise problem('Объявление уже изменилось. Обнови ленту.', 409)
            g.db.execute('INSERT OR IGNORE INTO tg_ignored VALUES(?,?)',(uid,news_id))
        return jsonify(ok=True)
