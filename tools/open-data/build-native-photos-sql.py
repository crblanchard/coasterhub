#!/usr/bin/env python3
"""native-photos.json (native-photos-pull.py) -> open_images rows (source 'commons',
ref = the coaster's id, as commons-search's) and open_park_gallery rows (q 'native').
Loaded after 240d and 240, whose DELETEs empty those tables. A file named in
native-photos-skip.json (looked at and wrong) is left out.
Usage: python3 -I tools/open-data/build-native-photos-sql.py > migrations/240g-open-data-native-photos.sql"""
import json

d = json.load(open('tools/open-data/native-photos.json'))
try:
    skip = {tuple(x) for x in json.load(open('tools/open-data/native-photos-skip.json'))}   # [coaster id or park, file]
except FileNotFoundError:
    skip = set()
q = lambda v: 'NULL' if v is None or v == '' else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
ps = [p for p in d['photos'] if (p.get('coaster_id') or p.get('park'), p['file']) not in skip]
cs, gs = [p for p in ps if 'coaster_id' in p], [p for p in ps if 'park' in p]
F = ['url', 'thumb', 'width', 'height', 'author', 'license', 'license_url']
print('-- Commons photos found by Chinese, Japanese and Korean names (' + d['retrieved'] + '): ' + str(len(cs)) + ' coaster, ' + str(len(gs)) + ' park.')
print("DELETE FROM open_park_gallery WHERE q = 'native';")
for i in range(0, len(cs), 40):
    print('INSERT OR REPLACE INTO open_images (source, ref, kind, file, ' + ', '.join(F) + ', nonfree, page, retrieved, taken) VALUES '
          + ', '.join("('commons', " + q(str(p['coaster_id'])) + ", 'image', " + ', '.join(q(p.get(c)) for c in ['file'] + F)
                      + ', 0, ' + q(p['page']) + ', ' + q(d['retrieved']) + ', ' + q(p.get('taken')) + ')' for p in cs[i:i + 40]) + ';')
for i in range(0, len(gs), 40):
    print('INSERT OR REPLACE INTO open_park_gallery (park, file, q, ' + ', '.join(F) + ', nonfree, page, score, retrieved, taken) VALUES '
          + ', '.join('(' + q(p['park']) + ', ' + q(p['file']) + ", 'native', " + ', '.join(q(p.get(c)) for c in F)
                      + ', 0, ' + q(p['page']) + ', ' + q(p['score']) + ', ' + q(d['retrieved']) + ', ' + q(p.get('taken')) + ')' for p in gs[i:i + 40]) + ';')
