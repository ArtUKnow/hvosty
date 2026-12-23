"""Run one Telegram long poller beside the Flask service, sharing HV_DB."""
import json
import os
import re
import sqlite3
import sys
import time
import threading
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from news import TTL, classify
from interpret import monitor
from server import BASE, DB

UPDATES = ['message', 'edited_message', 'my_chat_member', 'chat_member']


def token():
    value = os.getenv('TELEGRAM_BOT_TOKEN', '').strip()
    path = BASE / '.env'
    if not value and path.exists():
        for line in path.read_text().splitlines():
            if line.startswith('TELEGRAM_BOT_TOKEN='):
                value = line.split('=', 1)[1].strip()
    if not re.fullmatch(r'\d+:[\w-]{25,}', value, re.ASCII):
        raise SystemExit('Заполни TELEGRAM_BOT_TOKEN в source/api/.env. Токен в лог не выводится.')
    return value


class Offline(Exception):
    pass


def telegram(secret):
    def call(method, **params):
        req = Request(f'https://api.telegram.org/bot{secret}/{method}',
                      json.dumps(params).encode(), {'Content-Type': 'application/json'})
        try:
            with urlopen(req, timeout=35) as response:
                result = json.load(response)
        except HTTPError as exc:
            if exc.code in (400, 403) and method == 'getChatMember':
                return {'status': 'unknown'}
            raise Offline(f'{method}: HTTP {exc.code}') from None
        except (URLError, OSError, ValueError):
            raise Offline(f'{method}: нет ответа от Telegram') from None
        if not result.get('ok'):
            raise Offline(f'{method}: ошибка Telegram')
        return result['result']
    return call


def active(member):
    return member['status'] in ('creator', 'administrator', 'member') or (
        member['status'] == 'restricted' and member.get('is_member'))


def start_link(db, code, sender, now):
    row = db.execute('SELECT uid FROM tg_links WHERE nonce=? AND expires>?', (code, now)).fetchone()
    if not row:
        return
    if db.execute('SELECT 1 FROM tg_links WHERE telegram=? AND (chat IS NOT NULL OR expires>?)',
                  (sender, now)).fetchone():
        db.execute("UPDATE tg_links SET problem=? WHERE uid=?",
                   ('Этот Telegram уже привязан. Сначала отключи его в прежнем аккаунте.', row['uid']))
        return
    db.execute('DELETE FROM tg_links WHERE chat IS NULL AND expires<=?', (now,))
    db.execute('UPDATE tg_links SET telegram=?,nonce=NULL WHERE uid=? AND nonce=?',
               (sender, row['uid'], code))


def handle(db, update, me, call, now):
    membership = update.get('my_chat_member') or update.get('chat_member')
    if membership:
        chat, member = membership['chat']['id'], membership['new_chat_member']
        if 'my_chat_member' in update and member['status'] != 'administrator':
            db.execute('DELETE FROM tg_links WHERE chat=?', (chat,))
            db.execute('DELETE FROM tg_news WHERE chat=?', (chat,))
        elif not active(member):
            db.execute('DELETE FROM tg_links WHERE chat=? AND telegram=?', (chat, member['user']['id']))
        return
    m = update.get('message') or update.get('edited_message')
    if not m or m.get('from', {}).get('is_bot'):
        return
    chat, sender = m['chat'], m.get('from', {}).get('id')
    body = (m.get('text') or m.get('caption') or '').strip()
    if chat['type'] == 'private':
        if sender and 'message' in update and body.startswith('/start '):
            start_link(db, body[7:].strip(), sender, now)
        return
    if chat['type'] not in ('group', 'supergroup'):
        return
    cid = chat['id']
    if sender and 'message' in update and body.lower() in ('/hvosty', '/hvosty@' + me['username'].lower()):
        link = db.execute('SELECT uid FROM tg_links WHERE telegram=? AND chat IS NULL AND expires>?',
                          (sender, now)).fetchone()
        if not link:
            return
        admin = call('getChatMember', chat_id=cid, user_id=me['id'])
        if admin['status'] != 'administrator':
            db.execute('UPDATE tg_links SET problem=? WHERE uid=?',
                       ('Попроси админа назначить бота администратором и отправь команду ещё раз.', link['uid']))
        elif active(call('getChatMember', chat_id=cid, user_id=sender)):
            db.execute('''UPDATE tg_links SET chat=?,title=?,joined=?,problem=NULL,expires=NULL
                        WHERE uid=? AND telegram=? AND chat IS NULL AND expires>?''',
                       (cid, chat.get('title', 'Чат группы'), m['date'], link['uid'], sender, now))
        return
    if not db.execute('SELECT 1 FROM tg_links WHERE chat=? AND joined<=?', (cid, m['date'])).fetchone():
        return
    changed = m.get('edit_date', m['date'])
    if changed < now - TTL:
        return
    kind = classify(body)
    mid = m['message_id']
    if not kind or m.get('has_protected_content') or chat.get('has_protected_content'):
        if 'edited_message' in update:
            db.execute('DELETE FROM tg_news WHERE chat=? AND msg=?', (cid, mid))
        return
    old = db.execute('SELECT body,changed FROM tg_news WHERE chat=? AND msg=?', (cid, mid)).fetchone()
    if old and (old['changed'] > changed or old['body'] == body):
        return
    db.execute('INSERT OR REPLACE INTO tg_news(chat,msg,kind,body,published,changed) VALUES (?,?,?,?,?,?)',
               (cid, mid, kind, body, m['date'], changed))


def run():
    call = telegram(token())
    db = sqlite3.connect(DB, timeout=8)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    me = call('getMe')
    if call('getWebhookInfo').get('url'):
        raise SystemExit('У бота уже настроен webhook. Для «Хвостов» нужен отдельный бот.')
    old = db.execute('SELECT * FROM tg_worker').fetchone()
    if old and old['bot'] != me['id']:
        raise SystemExit('К этой базе уже подключён другой бот.')
    cursor = old['cursor'] if old else 0
    with db:
        db.execute('INSERT OR REPLACE INTO tg_worker VALUES(1,?,?,0,?)', (me['id'], me['username'], cursor))
    print(f"Читаю обновления @{me['username']}", flush=True)
    threading.Thread(target=monitor,args=(DB,),daemon=True).start()
    first = True
    while True:
        try:
            batch = call('getUpdates', offset=cursor, timeout=0 if first else 20, allowed_updates=UPDATES)
            first = False
            now = int(time.time())
            for update in batch:
                next_cursor = update['update_id'] + 1
                with db:
                    handle(db, update, me, call, now)
                    db.execute('UPDATE tg_worker SET cursor=?', (next_cursor,))
                cursor = next_cursor
            with db:
                db.execute('UPDATE tg_worker SET heartbeat=?', (now,))
                db.execute('DELETE FROM tg_links WHERE chat IS NULL AND expires<=?', (now,))
                db.execute('DELETE FROM tg_news WHERE changed<? OR NOT EXISTS '
                           '(SELECT 1 FROM tg_links WHERE chat=tg_news.chat)', (now - TTL,))
        except Offline as exc:
            print(exc, file=sys.stderr, flush=True)
            time.sleep(8)


if __name__ == '__main__':
    try:
        run()
    except Offline as error:
        raise SystemExit(str(error)) from None
