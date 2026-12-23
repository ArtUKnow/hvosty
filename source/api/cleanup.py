import os
import sqlite3

with sqlite3.connect(os.environ['HV_DB'], timeout=10) as db:
    db.execute('PRAGMA foreign_keys=ON')
    db.execute("DELETE FROM sessions WHERE expires<=strftime('%s','now')")
    db.execute("DELETE FROM users WHERE expires<=strftime('%s','now')")
