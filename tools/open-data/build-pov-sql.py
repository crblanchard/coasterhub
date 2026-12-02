#!/usr/bin/env python3
"""pov.json (pov-pull.py) -> SQL for open_povs: every POV video Coasterpedia
names, with its channel, keyed like open_links (source 'coasterpedia', ref =
the page title). The site picks which channels to show (worker.js
POV_CHANNELS; Carter, 2026-12-02: CoasterForce only). Replaces the table's
rows each run. Only CREATE/DELETE/INSERT OR REPLACE on open_*, as the loader
requires.
Usage: python3 -I tools/open-data/build-pov-sql.py > migrations/241b-open-data-povs.sql"""
import json

d = json.load(open('tools/open-data/pov.json'))
q = lambda v: 'NULL' if v is None or v == '' else "'" + str(v).replace("'", "''") + "'"
rows = []
for vid, v in sorted(d['videos'].items()):
    if not v.get('channel'):
        continue
    for ref in v.get('refs') or []:
        rows.append((ref, vid, v.get('title'), v.get('channel'), v.get('channel_url')))
print('-- POV videos named by Coasterpedia, with their channel (pov-pull.py, ' + d.get('retrieved', '') + '): ' + str(len(rows)) + ' rows.')
print('CREATE TABLE IF NOT EXISTS open_povs (source TEXT NOT NULL, ref TEXT NOT NULL, video TEXT NOT NULL, title TEXT, channel TEXT, channel_url TEXT, retrieved TEXT, PRIMARY KEY (source, ref, video));')
print('DELETE FROM open_povs;')
# CoasterForce's own channel, matched to coasters by title (yt-pov-pull.py):
# source 'youtube', ref = the coaster id, with the publish date.
yt_rows = []
try:
    y = json.load(open('tools/open-data/yt-povs.json'))
    for cid, v in sorted(y.get('matches', {}).items()):
        ch = v.get('channel') or y.get('channel')
        yt_rows.append((cid, v['video'], v.get('title'), ch, 'https://www.youtube.com/@' + (ch or ''), v.get('published')))
except FileNotFoundError:
    pass
print('-- ... and ' + str(len(yt_rows)) + ' matched from the channel itself (yt-pov-pull.py).')
print('CREATE TABLE IF NOT EXISTS open_povs_yt (coaster_id TEXT NOT NULL PRIMARY KEY, video TEXT NOT NULL, title TEXT, channel TEXT, channel_url TEXT, published TEXT);')
print('DELETE FROM open_povs_yt;')
for i in range(0, len(yt_rows), 50):
    print('INSERT OR REPLACE INTO open_povs_yt (coaster_id, video, title, channel, channel_url, published) VALUES '
          + ', '.join('(' + ', '.join(q(x) for x in r) + ')' for r in yt_rows[i:i + 50]) + ';')
for i in range(0, len(rows), 50):
    print('INSERT OR REPLACE INTO open_povs (source, ref, video, title, channel, channel_url, retrieved) VALUES '
          + ', '.join("('coasterpedia', " + ', '.join(q(x) for x in r) + ', ' + q(d.get('retrieved')) + ')' for r in rows[i:i + 50]) + ';')
