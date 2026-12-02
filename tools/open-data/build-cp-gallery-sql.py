#!/usr/bin/env python3
"""coasterpedia-gallery.json (coasterpedia-gallery-pull.py) -> rows of
open_images (source 'coasterpedia', kind 'image'), next to the infobox photos
images-pull.py puts there. Loaded straight AFTER 233-open-data-images.sql,
whose DELETE empties the table each run, so a photo taken off Coasterpedia
goes from the site at the next refresh.

Non-commercial (NC) and no-derivatives (ND) licences are marked nonfree and
never shown (Carter, 2026-12-01: commercial-use licences only); worked out
here from the licence name, so a stricter rule needs no new pull.
Usage: python3 -I tools/open-data/build-cp-gallery-sql.py > migrations/241-open-data-cp-gallery.sql"""
import json, re

d = json.load(open('tools/open-data/coasterpedia-gallery.json'))
q = lambda v: 'NULL' if v is None or v == '' else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
cols = ['source', 'ref', 'kind', 'file', 'url', 'thumb', 'width', 'height', 'author', 'license', 'license_url', 'nonfree', 'page', 'taken']
BAD_LIC = re.compile(r'fair use|non-free|copyright|\bnc\b|\bnd\b|-nc|-nd', re.I)
rows = []
for r in d['photos']:
    r = dict(r)
    r['nonfree'] = 1 if r.get('nonfree') or not r.get('license') or BAD_LIC.search(r['license']) else 0
    rows.append(r)
print('-- Coasterpedia gallery photos (coasterpedia-gallery-pull.py, ' + d['retrieved'] + '): ' + str(len(rows)) + ' rows.')
for i in range(0, len(rows), 40):
    print('INSERT OR REPLACE INTO open_images (' + ', '.join(cols) + ', retrieved) VALUES '
          + ', '.join('(' + ', '.join(q(r.get(c)) for c in cols) + ', ' + q(d['retrieved']) + ')' for r in rows[i:i + 40]) + ';')
