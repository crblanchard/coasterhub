#!/usr/bin/env python3
"""Photos for the coasters and parks that still have none, from Openverse
(api.openverse.org: a search over openly licensed photos, mostly Flickr;
Carter, 2026-12-01: "Coasterpedia galleries ... then Openverse", re-checked
every Monday).

Reads tools/open-data/openverse-wanted.json, written by the Monday job from
D1: {coasters: [{id, name, park}], parks: [{park}]} — operating coasters and
fixed parks with no photo from any other source.

For each, one search: "<ride> <park>" (a park: its name). A result counts only
when its title or tags name BOTH the ride and the park (a park: the park) —
"Boomerang" alone matches hundreds of rides — and only under a licence that
allows commercial use (CC0, public domain, BY, BY-SA, BY-ND; never NC). Up to 10 per coaster or park, wide and large first. Author, licence, its
link and the photo's own page are kept for the credit line.

Writes tools/open-data/openverse.json:
  {retrieved, searched: {"c:<id>"|"p:<park>": date}, photos: [{kind: coaster|park,
   key, coaster_id|park, file, url, thumb, width, height, author, license,
   license_url, page, provider}]}
A coaster or park is searched again after 28 days, so new uploads come in.
Anonymous Openverse allows 1,000 searches a day and 100 a minute: this asks
one a second and stops (saving) at --max (default 800) or on a refusal; the
next Monday carries on. build-openverse-sql.py makes the rows. Never RCDB."""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request, urllib.error

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
API = 'https://api.openverse.org/v1/images/'
IN = 'tools/open-data/openverse-wanted.json'
OUT = 'tools/open-data/openverse.json'
OK_LIC = {'cc0', 'pdm', 'by', 'by-sa', 'by-nd'}   # ND too (Carter, 2026-12-02); never NC
GENERIC = {'park', 'parks', 'amusement', 'theme', 'the', 'and', 'of', 'de', 'la', 'le', 'resort', 'fun', 'parc', 'parque',
           'freizeitpark', 'attractiepark', 'pleasure', 'family', 'land', 'world', 'adventure', 'city', 'water', 'beach',
           'kingdom', 'amusements', 'pier', 'gardens', 'garden', 'center', 'centre', 'zoo', 'shows', 'show', 'inc'}
BAD = re.compile(r'\blogo\b|\bmap\b|\bsign\b|ticket|poster|brochure|screenshot', re.I)
PER = 10   # up to 10 each, to choose from (Carter, 2026-12-02)
MAXQ = next((int(a.split('=')[1]) for a in sys.argv if a.startswith('--max=')), 800)


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def park_words(p):
    return [w for w in norm(p).split() if len(w) >= 3 and w not in GENERIC]


def names_park(text, park):
    ws = park_words(park)
    if not ws:
        return norm(park).strip() in text
    hit = sum(1 for w in ws if ' ' + w + ' ' in text)
    return hit >= max(1, (len(ws) + 1) // 2)


def names_ride(text, name):
    n = norm(re.sub(r'\s*\((old|left|right|\d+)\)\s*$', '', name, flags=re.I)).strip()
    return len(n) >= 3 and (' ' + n + ' ') in text


def thumb_of(url):
    """A Commons file's standard-width thumbnail (the site swaps the width);
    anything else (a Flickr static image is already web-sized) as it is."""
    m = re.match(r'^(https://upload\.wikimedia\.org/wikipedia/commons)/([0-9a-f])/([0-9a-f]{2})/([^/]+)$', url or '')
    if not m:
        return url
    return m.group(1) + '/thumb/' + m.group(2) + '/' + m.group(3) + '/' + m.group(4) + '/1280px-' + m.group(4)


# A park photo must also be about rides: the whole park name alone let in
# "Greenland" (a glacier), "Central Park" (Manhattan), "Lakewood Park" (a
# skyline) (2026-12-02). Unless the park's own name already says it is an
# attraction ("Branson Mountain Adventure Park").
RIDEWORDS = re.compile(r'\b(roller ?coasters?|coasters?|rides?|amusements?|theme park|amusement park|funfair|fun ?fair|'
                       r'carousels?|ferris|log flume|achterbahn|freizeitpark|montana rusa|attraction|midway|thrill)\b', re.I)
PARKWORDS = re.compile(r'\b(amusement|adventure|theme|fun|entertainment|coaster|kiddie|playland|funland|wonderland|'
                       r'freizeitpark|attractiepark|pretpark|parque de atracciones|luna park|pleasure beach)\b', re.I)


# Park names that are part of another park's name ("Magic Mountain" in "Six
# Flags Magic Mountain") or shared by several ("Fantawild Adventure (Zhengzhou)",
# "(Zhuzhou)", ...): such a photo must name the qualifier, or is not taken.
try:
    _ALL = [norm(re.sub(r'\s*\([^)]*\)\s*$', '', p)).strip() for p in json.load(open('parks.json'))]
except Exception:
    _ALL = []


def keep_park(title, text, park):
    n = norm(re.sub(r'\s*\([^)]*\)\s*$', '', park)).strip()   # "Happy Valley (Shanghai)" -> "happy valley"
    if len(n) < 6 or (' ' + n + ' ') not in norm(title):
        return False
    # A name made only of everyday park words ("Funland", "Luna Park", "Family
    # Fun", "Adventure City") belongs to many places: no Openverse photos.
    common = GENERIC | {'luna', 'playland', 'funland', 'kiddieland', 'kiddie', 'fun', 'family', 'adventure', 'adventures',
                        'land', 'city', 'park', 'gardens', 'island', 'village', 'center', 'centre', 'zone', 'mountain', 'valley'}
    if not [w for w in n.split() if len(w) >= 3 and w not in common]:
        return False
    q = re.search(r'\(([^)]*)\)\s*$', park)
    if q and norm(q.group(1)).strip() not in norm(text):
        return False
    shared = sum(1 for a in _ALL if a == n or (' ' + n + ' ') in (' ' + a + ' ')) > 1
    if shared and not q:
        return False
    return bool(RIDEWORDS.search(text) or PARKWORDS.search(park))


def keep(title, text, x):
    if 'id' not in x:
        return keep_park(title, text, x['park'])
    t = norm(title)
    if not names_ride(t, x['name']) or not names_park(text, x['park']):
        return False
    short = len(norm(re.sub(r'\s*\([^)]*\)\s*$', '', x['name'])).strip()) < 8
    return not short or names_park(t, x['park'])


def search(q):
    url = API + '?' + urllib.parse.urlencode({'q': q, 'license_type': 'commercial', 'page_size': 20,
                                                'mature': 'false'})
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code in (401, 403, 429):
            return 'stop'
        print('error', e, file=sys.stderr)
        return None
    except Exception as e:
        print('error', e, file=sys.stderr)
        return None


try:
    st = json.load(open(OUT))
except Exception:
    st = {'searched': {}, 'photos': []}
searched, photos = st.get('searched', {}), st.get('photos', [])
# Parks searched under the old one-word rule are searched again under this one.
if not st.get('park_rule_exact'):
    searched = {k: v for k, v in searched.items() if not k.startswith('p:')}
want = json.load(open(IN))
today = time.strftime('%Y-%m-%d')
stale = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 28 * 86400))
# Parks: the park's WHOLE name must be in the photo's title (Carter,
# 2026-12-02: "exact park name only"); matching one word of it let "Go
# Bananas" bring in photos of bananas.
jobs = [('c:' + str(c['id']), c) for c in want.get('coasters', [])] + [('p:' + p['park'], p) for p in want.get('parks', [])]
jobs = [(k, x) for k, x in jobs if searched.get(k, '') < stale]
print(len(jobs), 'to search', file=sys.stderr, flush=True)


def save():
    json.dump({'retrieved': today, 'searched': searched, 'photos': photos, 'park_rule_exact': 1}, open(OUT, 'w'), indent=0, ensure_ascii=False)


# Old finds re-checked against the current rule (titles are kept; tags are
# not, so a find needs its park in the title or a long ride name).
WANT = {('c:' + str(c['id'])): c for c in want.get('coasters', [])}
WANT.update({('p:' + p['park']): p for p in want.get('parks', [])})
photos = [p for p in photos if p['key'] not in WANT or keep(p.get('title') or '', norm(p.get('title') or ''), WANT[p['key']])]
asked = 0
for key, x in jobs:
    if asked >= MAXQ:
        break
    is_c = key.startswith('c:')
    q = (x['name'] + ' ' + x['park']) if is_c else x['park']
    d = search(q)
    asked += 1
    time.sleep(1)
    if d == 'stop':
        print('Openverse refused (limit); stopping, the next run carries on', file=sys.stderr)
        break
    if d is None:
        continue
    photos = [p for p in photos if p['key'] != key]   # a re-search replaces what it found before
    got = []
    for r in d.get('results', []):
        if str(r.get('license') or '').lower() not in OK_LIC or not r.get('url'):
            continue
        title = r.get('title') or ''
        text = norm(title + ' ' + ' '.join(t.get('name', '') for t in (r.get('tags') or [])))
        # The ride's name must be in the TITLE (tags alone let a Ferris wheel
        # through), and the park in the title or tags; a short ride name
        # ("Race", "Snake") needs the park in the title too.
        if BAD.search(title) or not keep(title, text, x):
            continue
        w, h = r.get('width') or 0, r.get('height') or 0
        if w and w < 640:
            continue
        lic = str(r['license']).lower()
        got.append({'kind': 'coaster' if is_c else 'park', 'key': key,
                    'coaster_id': x['id'] if is_c else None, 'park': None if is_c else x['park'],
                    'file': 'openverse:' + r['id'], 'url': r['url'], 'thumb': thumb_of(r['url']),
                    'width': w or None, 'height': h or None, 'author': r.get('creator'),
                    'license': ('CC0' if lic == 'cc0' else 'Public domain' if lic == 'pdm' else 'CC ' + lic.upper() + ' ' + str(r.get('license_version') or '')).strip(),
                    'license_url': r.get('license_url'), 'page': r.get('foreign_landing_url'),
                    'provider': r.get('source') or r.get('provider'), 'title': title,
                    'score': (2 if w >= 1.3 * (h or 1) else 0) + (1 if w >= 1600 else 0)})
    got.sort(key=lambda p: -p['score'])
    photos.extend(got[:PER])
    searched[key] = today
    if asked % 50 == 0:
        save()
        print(asked, 'searched,', len(photos), 'photos', file=sys.stderr, flush=True)

save()
print(asked, 'searches;', len(photos), 'photos for', len({p['key'] for p in photos}), 'coasters/parks', file=sys.stderr)
