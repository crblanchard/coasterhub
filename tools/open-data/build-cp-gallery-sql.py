#!/usr/bin/env python3
"""coasterpedia-gallery.json (coasterpedia-gallery-pull.py) -> rows of
open_images (source 'coasterpedia', kind 'image'), next to the infobox photos
images-pull.py puts there. Loaded straight AFTER 233-open-data-images.sql,
whose DELETE empties the table each run, so a photo taken off Coasterpedia
goes from the site at the next refresh.

Non-commercial (NC) licences are marked nonfree and never shown; no-
derivatives (ND) ones are shown (Carter, 2026-12-02: "Use the ND photos skip
the rest" — shown whole with credit, never altered). Worked out here from the
licence name alone, so a change of rule needs no new pull.
Usage: python3 -I tools/open-data/build-cp-gallery-sql.py > migrations/233b-open-data-cp-gallery.sql
       python3 -I tools/open-data/build-cp-gallery-sql.py --parks > migrations/240c-open-data-cp-park-gallery.sql
--parks: the park pages' photos (coasterpedia-park-gallery.json) into
open_park_gallery, q 'coasterpedia', loaded after 240 empties it. The park
infobox's own picture scores 6, the rest 2, so a park's best Commons photos
(scored by park-photos-pull.py) can still lead."""
import json, re

import sys
PARKS = '--parks' in sys.argv
d = json.load(open('tools/open-data/coasterpedia-park-gallery.json' if PARKS else 'tools/open-data/coasterpedia-gallery.json'))
q = lambda v: 'NULL' if v is None or v == '' else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
cols = ['source', 'ref', 'kind', 'file', 'url', 'thumb', 'width', 'height', 'author', 'license', 'license_url', 'nonfree', 'page', 'taken']
BAD_LIC = re.compile(r'fair use|non-free|copyright|\bnc\b|-nc', re.I)
rows = []
for r in d['photos']:
    r = dict(r)
    r['nonfree'] = 1 if not r.get('license') or BAD_LIC.search(r['license']) else 0
    rows.append(r)
if PARKS:
    main = {}
    for line in open('tools/open-data/coasterpedia/parks.jsonl'):
        r = json.loads(line)
        f = re.sub(r'^\s*(File|Image):', '', r['params'].get('image') or '', flags=re.I).strip().replace('_', ' ')
        if f:
            main[r['title']] = f
    rows = [r for r in rows if r.get('park')]
    print('-- Coasterpedia park page photos (coasterpedia-gallery-pull.py --parks, ' + d['retrieved'] + '): ' + str(len(rows)) + ' rows.')
    pc = ['park', 'file', 'url', 'thumb', 'width', 'height', 'author', 'license', 'license_url', 'nonfree', 'page', 'taken']
    for i in range(0, len(rows), 40):
        print('INSERT OR REPLACE INTO open_park_gallery (' + ', '.join(pc) + ", q, score, retrieved) VALUES "
              + ', '.join('(' + ', '.join(q(r.get(c)) for c in pc) + ", 'coasterpedia', " + ('6' if main.get(r['ref']) == r['file'].replace('_', ' ') else '2') + ', ' + q(d['retrieved']) + ')' for r in rows[i:i + 40]) + ';')
    sys.exit(0)
print('-- Coasterpedia gallery photos (coasterpedia-gallery-pull.py, ' + d['retrieved'] + '): ' + str(len(rows)) + ' rows.')
for i in range(0, len(rows), 40):
    print('INSERT OR REPLACE INTO open_images (' + ', '.join(cols) + ', retrieved) VALUES '
          + ', '.join('(' + ', '.join(q(r.get(c)) for c in cols) + ', ' + q(d['retrieved']) + ')' for r in rows[i:i + 40]) + ';')
