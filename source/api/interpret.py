"""Parse each new announcement once, independently of Telegram long polling."""
import json
import sqlite3
import sys
import time

from giga import GigaChat, GigaError
from news import TTL


def analyze_one(db, model, now):
    row = db.execute("""SELECT n.id,n.body,n.published,n.kind FROM tg_news n
        WHERE n.kind!='due' AND n.changed>=?
        AND NOT EXISTS (SELECT 1 FROM tg_analysis a WHERE a.news=n.id)
        AND EXISTS (SELECT 1 FROM tg_links l WHERE l.chat=n.chat AND l.joined<=n.published)
        ORDER BY n.id DESC LIMIT 1""",(now-TTL,)).fetchone()
    if not row:
        return False
    try:
        facts = model.parse(row['body'],row['published'])
        if facts['action'] not in (row['kind'],'review','none') and row['kind'] != 'class':
            facts = {'action':'review'}
    except GigaError as exc:
        print('GigaChat:', exc, file=sys.stderr, flush=True)
        facts = {'action':'error'}
    with db:
        # The source may have been edited or removed while the request was in flight.
        db.execute("""INSERT OR IGNORE INTO tg_analysis(news,facts)
            SELECT id,? FROM tg_news WHERE id=?""",(json.dumps(facts,ensure_ascii=False),row['id']))
    return True


def monitor(path):
    model = GigaChat()
    if not model.key:
        print('GigaChat не настроен. Лента работает без автоматических переносов.', flush=True)
        return
    db = sqlite3.connect(path,timeout=8)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    while True:
        try:
            more = analyze_one(db, model, int(time.time()))
        except sqlite3.Error as error:
            print('Ошибка записи разбора',type(error).__name__,file=sys.stderr,flush=True)
            more = False
        time.sleep(1 if more else 3)
