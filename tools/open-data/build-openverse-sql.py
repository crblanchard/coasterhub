#!/usr/bin/env python3
"""openverse.json (openverse-pull.py) -> rows for the tables the site already
reads: a coaster's into open_images (source 'openverse', ref = the coaster's
id; worker.js coasterPhotos reads them by id, after every other source), a
park's into open_park_gallery (q 'openverse', score 0, so a park's Commons
photos still lead). Loaded AFTER 233 and 240, whose DELETEs empty those
tables each run. Only INSERT OR REPLACE, as the loader requires.
Usage: python3 -I tools/open-data/build-openverse-sql.py > migrations/240b-open-data-openverse.sql"""
import json

d = json.load(open('tools/open-data/openverse.json'))
q = lambda v: 'NULL' if v is None or v == '' else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
cs = [p for p in d['photos'] if p['kind'] == 'coaster']
ps = [p for p in d['photos'] if p['kind'] == 'park']
print('-- Openverse photos for rides and parks no other source has one of (openverse-pull.py, '
      + d.get('retrieved', '') + '): ' + str(len(cs)) + ' coaster, ' + str(len(ps)) + ' park.')
for i in range(0, len(cs), 40):
    print('INSERT OR REPLACE INTO open_images (source, ref, kind, file, url, thumb, width, height, author, license, license_url, nonfree, page, retrieved) VALUES '
          + ', '.join("('openverse', " + q(str(p['coaster_id'])) + ", 'image', " + ', '.join(q(p.get(c)) for c in ['file', 'url', 'thumb', 'width', 'height', 'author', 'license', 'license_url'])
                      + ', 0, ' + q(p.get('page')) + ', ' + q(d.get('retrieved')) + ')' for p in cs[i:i + 40]) + ';')
for i in range(0, len(ps), 40):
    print('INSERT OR REPLACE INTO open_park_gallery (park, file, q, url, thumb, width, height, author, license, license_url, nonfree, page, score, retrieved) VALUES '
          + ', '.join('(' + q(p['park']) + ', ' + q(p['file']) + ", 'openverse', " + ', '.join(q(p.get(c)) for c in ['url', 'thumb', 'width', 'height', 'author', 'license', 'license_url'])
                      + ', 0, ' + q(p.get('page')) + ', 0, ' + q(d.get('retrieved')) + ')' for p in ps[i:i + 40]) + ';')
