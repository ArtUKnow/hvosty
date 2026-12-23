"""Temporary Flask + real SQLite. Supply Telegram updates locally, without a token."""
import os
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from flask import send_file
from werkzeug.serving import make_server

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'api'))
tmp = tempfile.TemporaryDirectory()
os.environ.update(HV_DB=str(Path(tmp.name) / 'test.db'), HV_ORIGIN='http://localhost')
from server import app, DB
import server
from telegram_bot import handle
from news import classify, TTL
from datetime import datetime, timedelta
from interpret import analyze_one
from giga import GigaChat, MOSCOW, prepare, verify as verify_facts

me = {'id': 42, 'username': 'HvostyFixtureBot'}
chat = {'id': -1002345678901, 'title': 'М8О · Новости группы', 'type': 'supergroup'}
now = int(time.time())
db = sqlite3.connect(DB)
db.row_factory = sqlite3.Row
db.execute('PRAGMA foreign_keys=ON')
tomorrow = (datetime.fromtimestamp(now,MOSCOW).date()+timedelta(days=1)).isoformat()


class FixtureModel:
    def parse(self, body, published):
        if 'матану' in body:
            return dict(action='move',date=tomorrow,subject='Математический анализ',
                        time='09:00',new_time='10:45',number='1',room='',new_date='',end='')
        return {'action':'review'}



def event(body, mid=1, sender=11, room=chat, edited=False, admin=True, **extra):
    def lookup(method, chat_id, user_id):
        assert method == 'getChatMember' and chat_id == chat['id']
        return {'status': 'administrator' if admin and user_id == me['id'] else 'member'}
    msg = {'date': now, 'from': {'id': sender}, 'chat': room, 'text': body, 'message_id': mid, **extra}
    with db:
        handle(db, {'edited_message' if edited else 'message': msg}, me, lookup, now)


def post(browser, path, **values):
    return browser.post('/api/'+path, json=values, headers={'Origin': server.ORIGIN})


def news(browser):
    response = browser.get('/api/news')
    assert response.status_code == 200
    return response.json


def join(browser, uid, sender):
    result = post(browser, 'news/link', uid=uid)
    code = parse_qs(urlparse(result.json['url']).query)['start'][0]
    event('/start '+code, sender=sender, room={'type':'private'})
    event('/start '+code, sender=101, room={'type':'private'})
    assert news(browser)['stage'] == 'group'
    event('/hvosty', sender=sender+100)
    assert news(browser)['stage'] == 'group'
    event('/hvosty', sender=sender, admin=False)
    assert 'администратор' in news(browser)['error']
    event('/hvosty@HvostyFixtureBot', sender=sender)
    assert news(browser)['stage'] == 'linked'


def verify():
    assert not prepare('Завтра пара в 09:00, @student')
    assert not prepare('Завтра пара в 09:00, напиши +7 999 123 45 67')
    sample = FixtureModel().parse('матану', now)
    assert verify_facts(sample,'перенос на 12:00',datetime.now(MOSCOW).date())['action']=='review'
    a,b,c = app.test_client(), app.test_client(), app.test_client()
    assert a.get('/api/news').status_code == 401
    with db:
        group = dict(name='М8О-407Б-23', fac='Институт №8', course='4')
        db.executemany('INSERT INTO cache VALUES(?,?,?)', [
            ('groups', server.compact([group]), now), (group['name'], '[]', now)])
    assert post(c, 'register', login='no_group', password='only-for-tests',
                fullName='Иванов Иван Петрович').status_code == 400
    uid, uid2 = [post(client, 'register', login=name, password='only-for-tests',
                      faculty=group['fac'], group=group['name'],
                      fullName='Иванов Иван Петрович').json['account']['uid']
                 for client, name in [(a,'test_a'),(b,'test_b')]]
    assert post(a,'news/link',uid=uid).status_code == 503
    with db:
        db.execute('INSERT INTO tg_worker VALUES(1,?,?,?,0)',(me['id'],me['username'],now))
    assert post(b,'news/link',uid=uid).status_code == 409
    join(a,uid,11)
    assert not news(a)['items']
    for body, expected in [('Кто знает, перенесли пару?', None), ('Пару не отменяли',None),
                           ('Пары по физике не будет', 'cancel'),('Пару перенесли на 12:45', 'move'),
                           ('Лабораторную сдать до пятницы','due'),('Сегодня в аудитории Б-207', 'room'),
                           ('Лекция онлайн','class'), ('Когда будет пара?',None)]:
        assert classify(body)==expected,(body,classify(body))
    event('Скиньте мем',2)
    event('Завтра первая пара отменена',3,room={**chat,'id':-123})
    event('Завтра первая пара отменена',4,has_protected_content=True)
    event('Перенос пары на 12:00',5,date=now-TTL-1)
    assert not news(a)['items']
    event('Первая пара отменена',6)
    event('Первая пара отменена',6)
    assert len(news(a)['items'])==1 and not news(b)['items']
    item = news(a)['items'][0]
    assert item['url']=='https://t.me/c/2345678901/6'
    assert post(a, 'news/read', uid=uid, id=item['id']).status_code==200
    assert news(a)['seen']==item['id']
    event('Пару перенесли на 14:45',6,edited=True)
    assert len(news(a)['items'])==1 and news(a)['items'][0]['id']>item['id']
    event('Ошибся чатом',6,edited=True)
    assert not news(a)['items']
    join(b,uid2,12)
    event('Практика в аудитории Б-402',7)
    assert news(a)['items'] and news(b)['items']
    assert analyze_one(db,FixtureModel(),now)
    mid = news(a)['items'][0]['id']
    assert post(c,'news/undo',uid=uid,id=mid).status_code==401
    assert post(b,'news/undo',uid=uid,id=mid).status_code==409
    assert post(a,'news/undo',uid=uid,id=mid).status_code==200
    assert news(a)['items'][0]['ignored'] and not news(b)['items'][0]['ignored']
    assert post(a,'news/disconnect',uid=uid).status_code==200
    assert not news(a)['items'] and news(b)['items']
    with db:
        handle(db,{'chat_member':{'chat':chat,'new_chat_member':{'status':'left','user':{'id':12}}}},me,None,now)
    assert news(b)['stage']=='off'
    with db:
        db.execute('DELETE FROM tg_news')
    print('PASS Telegram linking, access, edits, retention, read state, removal', flush=True)


@app.get('/')
def home():
    return send_file(ROOT/'dist/index.html')


def browser_test():
    httpd=make_server('127.0.0.1',0,app,threaded=True)
    server.ORIGIN=f'http://127.0.0.1:{httpd.server_port}'
    threading.Thread(target=httpd.serve_forever,daemon=True).start()
    child=subprocess.Popen(['node',str(ROOT/'check-news.cjs'),server.ORIGIN,*sys.argv[1:]],text=True,
                           stdout=subprocess.PIPE,stdin=subprocess.PIPE,env={**os.environ,'TARGET_DATE':tomorrow})
    try:
        for line in child.stdout:
            op=line.strip()
            if op=='start':
                code=db.execute('SELECT nonce FROM tg_links WHERE nonce IS NOT NULL').fetchone()[0]
                event('/start '+code, room={'type':'private'})
            elif op=='join':
                event('/hvosty')
            elif op=='messages':
                event('Лабу по оптике можно сдать до пятницы, 18:00. Отчёт пришлите в PDF.',10)
                event('На физику идём в аудиторию Б-412 вместо Б-204.',11)
                event('Завтра первую пару по матану перенесли с 9:00 на 10:45.',12)
                model = GigaChat() if os.environ.get('HV_TEST_LIVE_GIGA')=='1' else FixtureModel()
                while analyze_one(db,model,now):
                    pass
            else:
                print(op)
                continue
            child.stdin.write('ok\n')
            child.stdin.flush()
        assert child.wait(timeout=15)==0
    finally:
        if child.poll() is None:
            child.terminate()
        httpd.shutdown()


if __name__ == '__main__':
    try:
        verify()
        browser_test()
    finally:
        db.close()
        tmp.cleanup()
