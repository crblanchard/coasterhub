#!/usr/bin/env python3
"""geograph.json (geograph-pull.py) -> rows for the tables the site already
reads: a coaster's into open_images (source 'geograph', ref = the coaster's
id; worker.js coasterPhotos reads them by id after the Commons-search finds),
a park's into open_park_gallery (q 'geograph', score 1: after Commons and
Coasterpedia park photos, before Openverse's). Loaded after 233 and 240;
DELETEs of its own first, so a photo no longer kept goes. Only the
statements the loader allows.
Usage: python3 -I tools/open-data/build-geograph-sql.py > migrations/240f-open-data-geograph.sql"""
import json

d = json.load(open('tools/open-data/geograph.json'))
q = lambda v: 'NULL' if v is None or v == '' else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
cs = [p for p in d['photos'] if p['kind'] == 'coaster']
ps = [p for p in d['photos'] if p['kind'] == 'park']
print('-- Geograph photos for UK and Irish parks and their coasters with none (geograph-pull.py, '
      + d.get('retrieved', '') + '): ' + str(len(cs)) + ' coaster, ' + str(len(ps)) + ' park.')
print("DELETE FROM open_images WHERE source = 'geograph';")
print("DELETE FROM open_park_gallery WHERE q = 'geograph';")
for i in range(0, len(cs), 40):
    print('INSERT OR REPLACE INTO open_images (source, ref, kind, file, url, thumb, width, height, author, license, license_url, nonfree, page, retrieved, taken) VALUES '
          + ', '.join("('geograph', " + q(str(p['coaster_id'])) + ", 'image', " + ', '.join(q(p.get(c)) for c in ['file', 'url', 'thumb', 'width', 'height', 'author', 'license', 'license_url'])
                      + ', 0, ' + q(p.get('page')) + ', ' + q(d.get('retrieved')) + ', ' + q(p.get('taken')) + ')' for p in cs[i:i + 40]) + ';')
for i in range(0, len(ps), 40):
    print('INSERT OR REPLACE INTO open_park_gallery (park, file, q, url, thumb, width, height, author, license, license_url, nonfree, page, score, retrieved) VALUES '
          + ', '.join('(' + q(p['park']) + ', ' + q(p['file']) + ", 'geograph', " + ', '.join(q(p.get(c)) for c in ['url', 'thumb', 'width', 'height', 'author', 'license', 'license_url'])
                      + ', 0, ' + q(p.get('page')) + ', 1, ' + q(d.get('retrieved')) + ')' for p in ps[i:i + 40]) + ';')
