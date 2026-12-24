#!/usr/bin/env python3
"""Compare two D1 exports row by row: compare-dumps.py a.sql b.sql [--site]
Loads each into SQLite and checks the schema and every row of every table.
Prints table names and counts only, never a value (the Action's log is public).
Exit 1 on any difference. --site leaves out what merely reading the site can
write (accounts.seen, trip_links.hits) and db_marker, the moved database's tag."""
import sqlite3, sys, hashlib

SITE = '--site' in sys.argv
SKIP = {b'accounts': {b'seen'}, b'trip_links': {b'hits'}} if SITE else {}

def load(path):
    db = sqlite3.connect(':memory:')
    db.text_factory = bytes
    db.executescript(open(path, encoding='utf-8').read())
    return db

def schema(db):
    return {(t, n): b' '.join((s or b'').split()) for t, n, s in
            db.execute("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")
            if not (SITE and n == b'db_marker')}

def rows(db, table):
    q = '"' + table.decode().replace('"', '""') + '"'
    cur = db.execute('SELECT * FROM ' + q)
    keep = [i for i, d in enumerate(cur.description) if d[0].encode() not in SKIP.get(table, ())]
    return sorted(hashlib.sha256(repr([r[i] for i in keep]).encode()).digest() for r in cur)

a, b = load(sys.argv[1]), load(sys.argv[2])
sa, sb, bad, total = schema(a), schema(b), 0, 0
for k in sorted(set(sa) | set(sb)):
    if sa.get(k) != sb.get(k):
        bad += 1
        print('SCHEMA DIFFERS', k[0].decode(), k[1].decode(), 'missing' if k not in sb else 'extra' if k not in sa else 'changed')
tables = sorted(n for t, n in sa if t == b'table')
if not tables:
    print('NO TABLES'); sys.exit(1)
for n in tables:
    if (b'table', n) not in sb: continue
    x, y = rows(a, n), rows(b, n)
    total += len(x)
    same = x == y
    bad += not same
    print(('same   ' if same else 'DIFFERS'), n.decode(), len(x), len(y))
has = lambda d: d.execute("SELECT 1 FROM sqlite_master WHERE name='sqlite_sequence'").fetchone()
if has(a) and has(b):
    x, y = (sorted(d.execute('SELECT name, seq FROM sqlite_sequence')) for d in (a, b))
    if x != y: print('note: AUTOINCREMENT counters differ')
print(('ALL THE SAME' if not bad else str(bad) + ' DIFFERENCES') + ': %d tables, %d rows, %d indexes and triggers' % (len(tables), total, len(sa) - len(tables)))
sys.exit(1 if bad else 0)
