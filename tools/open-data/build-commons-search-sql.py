#!/usr/bin/env python3
"""commons-search.json (commons-search-pull.py) -> open_images rows, source
'commons', ref = the coaster's id: worker.js coasterPhotos reads them by id
beside Openverse's, after every linked source. Loaded after 233 (whose DELETE
empties open_images each run); a DELETE of its own first, so a photo the
search no longer keeps goes. Only the statements the loader allows.
Usage: python3 -I tools/open-data/build-commons-search-sql.py > migrations/240d-open-data-commons-search.sql"""
import json

d = json.load(open('tools/open-data/commons-search.json'))
q = lambda v: 'NULL' if v is None or v == '' else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
ps = d['photos']
print('-- Commons search photos for coasters with none (commons-search-pull.py, ' + d.get('retrieved', '') + '): '
      + str(len(ps)) + ' photos, ' + str(len({p['coaster_id'] for p in ps})) + ' coasters.')
print("DELETE FROM open_images WHERE source = 'commons';")
for i in range(0, len(ps), 40):
    print('INSERT OR REPLACE INTO open_images (source, ref, kind, file, url, thumb, width, height, author, license, license_url, nonfree, page, retrieved, taken) VALUES '
          + ', '.join("('commons', " + q(str(p['coaster_id'])) + ", 'image', " + ', '.join(q(p.get(c)) for c in ['file', 'url', 'thumb', 'width', 'height', 'author', 'license', 'license_url'])
                      + ', 0, ' + q(p.get('page')) + ', ' + q(d.get('retrieved')) + ', ' + q(p.get('taken')) + ')' for p in ps[i:i + 40]) + ';')
