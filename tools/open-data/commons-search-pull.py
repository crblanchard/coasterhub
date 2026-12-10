#!/usr/bin/env python3
"""Photos for coasters that still have none, found by SEARCHING Wikimedia
Commons (Carter, 2026-12-10). gallery-pull.py only reaches a ride whose
Wikidata item names a Commons category; many photos sit in folders like
"Category:Roller coasters in X Park" or in no ride folder at all, and are
never linked. This finds them by name.

Reads tools/open-data/commons-wanted.json, written by the images job from D1:
{coasters: [{id, name, park}]} — coasters, open or closed, with no photo from
any source but Openverse and this one.

Per coaster: one full-text search of Commons' File namespace for
"<ride>" <park>, then one call for the hits' size, licence, author and
categories. A file counts only when
  - the ride's name is in its title or in one of its categories, and
  - the park is named in its title, categories or description
    (a short ride name, under 8 letters, needs the park in the title or in
    the same category as the ride),
  - its licence allows commercial use (never NC, never fair use), and
  - it is a photo at least 640px wide, not a logo, map, sign or plan.
Up to 8 per coaster, best first (wide, large, a wide-shot file name).

Writes tools/open-data/commons-search.json:
  {retrieved, searched: {"<id>": date}, photos: [{coaster_id, file, url, thumb,
   width, height, author, license, license_url, page, taken, score}]}
A coaster is searched again after 28 days. Time-boxed (--minutes, default 40)
and resumable. One request a second, a descriptive User-Agent with no
personal details. build-commons-search-sql.py makes the rows. Never RCDB."""
import html, json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
API = 'https://commons.wikimedia.org/w/api.php'
IN = 'tools/open-data/commons-wanted.json'
OUT = 'tools/open-data/commons-search.json'
PER = 8
MINUTES = next((float(a.split('=')[1]) for a in sys.argv if a.startswith('--minutes=')), 40)
GENERIC = {'park', 'parks', 'amusement', 'theme', 'the', 'and', 'of', 'de', 'la', 'le', 'resort', 'fun', 'parc', 'parque',
           'freizeitpark', 'attractiepark', 'pleasure', 'family', 'land', 'world', 'adventure', 'city', 'water', 'beach',
           'kingdom', 'amusements', 'pier', 'gardens', 'garden', 'center', 'centre', 'zoo', 'shows', 'show', 'inc'}
# Ride names that say nothing on their own: these need the park in the title.
VAGUE = re.compile(r'^(roller ?coaster|coaster|kiddie coaster|family coaster|wild mouse|mini coaster|spinning coaster|junior coaster|dragon|unknown.*|'
                   r'achterbahn|montana rusa|montagne russe|wacky worm|big apple|boomerang|jet star|wildcat|galaxi)$', re.I)
BAD = re.compile(r'\blogo\b|\bmap\b|karte|\bplan\b|diagram|\bsign\b|schild|ticket|poster|brochure|screenshot|plaque|layout|\.svg$|\.pdf$|\.tiff?$', re.I)
OK_LIC = re.compile(r'^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|attribution|gfdl|fal\b|free art)', re.I)
WIDE = re.compile(r'overview|aerial|panoram|skyline|from (the )?(ferris|wheel|tower|sky|air|above)|drone|helix|lift ?hill|loop|drop', re.I)
CLOSE = re.compile(r'\btrain|\bcar\b|seat|restraint|pov|on-?ride|station|queue|sign\b|logo|night', re.I)


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower().replace('&', ' and ')
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def text(v):
    v = re.sub(r'<[^>]+>', ' ', v or '')
    return re.sub(r'\s+', ' ', html.unescape(v)).strip() or None


def ride_name(n):
    return norm(re.sub(r'\s*\((old|new|left|right|\d+|\d{4}[^)]*)\)\s*$', '', n or '', flags=re.I)).strip()


def park_name(p):
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', p or '')).strip()


def park_words(p):
    return [w for w in park_name(p).split() if len(w) >= 3 and w not in GENERIC]


def names_park(t, park):
    whole = park_name(park)
    if len(whole) >= 6 and (' ' + whole + ' ') in t:
        return True
    ws = park_words(park)
    return bool(ws) and sum(1 for w in ws if ' ' + w + ' ' in t) >= max(1, (len(ws) + 1) // 2)


def taken(v):
    t = text(v) or ''
    m = re.search(r'(1[89]\d\d|20\d\d)[-:./](\d{1,2})(?:[-:./](\d{1,2}))?', t)
    if m and 1 <= int(m.group(2)) <= 12:
        return m.group(1) + '-' + m.group(2).zfill(2) + ('-' + m.group(3).zfill(2) if m.group(3) and 1 <= int(m.group(3)) <= 31 else '')
    m = re.search(r'\b(1[89]\d\d|20\d\d)\b', t)
    return m.group(1) if m else None


def get(params):
    url = API + '?' + urllib.parse.urlencode(dict(params, format='json', formatversion='2', maxlag='5'))
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                j = json.load(r)
            if (j.get('error') or {}).get('code') == 'maxlag':
                raise RuntimeError('maxlag')
            return j
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                return 'stop'
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
        except Exception as e:
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
        time.sleep(5 * (attempt + 1))
    return None


def keep(f, cats, desc, c):
    """f: file name without "File:"; cats: category names; desc: description."""
    rn = ride_name(c['name'])
    if len(rn) < 3 or rn.startswith('unknown') or rn.startswith('unnamed'):
        return False  # nothing to search for: any photo would be a guess
    t, cs = norm(f), [norm(x) for x in cats]
    ride_cats = [x for x in cs if (' ' + rn + ' ') in x]
    if (' ' + rn + ' ') not in t and not ride_cats:
        return False
    everything = t + ' '.join(cs) + norm(desc)
    if not names_park(everything, c['park']):
        return False
    if VAGUE.match(rn):
        # A generic name ("Boomerang", "Spinning Coaster") in a title beside the
        # park still catches other rides there ("Aquachutes Boomerang"); only
        # the ride's own category, naming the park, is trusted.
        return any(names_park(x, c['park']) for x in ride_cats)
    if len(rn) < 8:
        # A short or everyday name must sit with the park: in the title, or in
        # the very category that names the ride ("Category:Raptor (Cedar Point)").
        return names_park(t, c['park']) or any(names_park(x, c['park']) for x in ride_cats)
    return True


try:
    st = json.load(open(OUT))
except Exception:
    st = {'searched': {}, 'photos': []}
searched, photos = st.get('searched', {}), st.get('photos', [])
want = {str(c['id']): c for c in json.load(open(IN)).get('coasters', [])}
# Rides that have since found a photo elsewhere, or are gone, drop out.
photos = [p for p in photos if str(p['coaster_id']) in want]
# Rides kept under the looser first rule (2026-12-10) are searched again: an
# unnamed ride, or a generic name that a title beside the park was enough for.
for k, c in want.items():
    rn = ride_name(c['name'])
    if (rn.startswith('unknown') or rn.startswith('unnamed') or VAGUE.match(rn)) and searched.get(k, '') <= '2026-12-10':
        searched.pop(k, None)
        photos = [p for p in photos if str(p['coaster_id']) != k]
today = time.strftime('%Y-%m-%d')
stale = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 28 * 86400))
jobs = [k for k in want if searched.get(k, '') < stale]
print(len(want), 'coasters with no photo,', len(jobs), 'to search', file=sys.stderr, flush=True)


def save():
    json.dump({'retrieved': today, 'searched': searched, 'photos': photos}, open(OUT, 'w'), indent=0, ensure_ascii=False)


t0, n = time.time(), 0
for k in jobs:
    if time.time() - t0 > MINUTES * 60:
        print('time box reached; the next run carries on', file=sys.stderr)
        break
    c = want[k]
    rn = re.sub(r'\s*\((old|new|left|right|\d+)\)\s*$', '', c['name'], flags=re.I)
    s = get({'action': 'query', 'list': 'search', 'srnamespace': 6, 'srlimit': 25,
             'srsearch': '"%s" %s' % (rn.replace('"', ''), re.sub(r'\s*\([^)]*\)\s*$', '', c['park']))})
    time.sleep(1)
    if s == 'stop':
        print('Commons refused; stopping, the next run carries on', file=sys.stderr)
        break
    if s is None:
        continue
    titles = [h['title'] for h in (s.get('query') or {}).get('search', []) if not BAD.search(h['title'])]
    got = []
    if titles:
        d = get({'action': 'query', 'titles': '|'.join(titles[:25]), 'prop': 'imageinfo|categories', 'cllimit': 'max',
                 'clshow': '!hidden', 'iiprop': 'url|size|extmetadata|mime', 'iiurlwidth': 1200})
        time.sleep(1)
        if d == 'stop':
            print('Commons refused; stopping, the next run carries on', file=sys.stderr)
            break
        for p in ((d or {}).get('query') or {}).get('pages', []) if isinstance(d, dict) else []:
            ii = (p.get('imageinfo') or [None])[0]
            if not ii or ii.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'):
                continue
            f = p['title'].split(':', 1)[1]
            cats = [x['title'].split(':', 1)[1] for x in p.get('categories', [])]
            m = ii.get('extmetadata') or {}
            mv = lambda key: (m.get(key) or {}).get('value')
            lic = text(mv('LicenseShortName')) or ''
            if not OK_LIC.match(lic) or re.search(r'\bnc\b|non-?commercial|fair use|non-free', lic, re.I):
                continue
            w, h = ii.get('width') or 0, ii.get('height') or 0
            if w < 640 or not keep(f, cats, text(mv('ImageDescription')) or '', c):
                continue
            got.append({'coaster_id': c['id'], 'file': f, 'url': ii.get('url'), 'thumb': ii.get('thumburl') or ii.get('url'),
                        'width': ii.get('thumbwidth') or w, 'height': ii.get('thumbheight') or h,
                        'author': text(mv('Artist')), 'license': lic, 'license_url': text(mv('LicenseUrl')),
                        'page': ii.get('descriptionurl'), 'taken': taken(mv('DateTimeOriginal')),
                        'score': (3 if w > h else 0) + (2 if w >= 1600 else 0) + (4 if WIDE.search(f) else 0) - (3 if CLOSE.search(f) else 0)})
    got.sort(key=lambda x: -x['score'])
    photos = [p for p in photos if str(p['coaster_id']) != k] + got[:PER]
    searched[k] = today
    n += 1
    if n % 25 == 0:
        save()
        print(n, '/', len(jobs), len(photos), 'photos so far', file=sys.stderr, flush=True)
save()
print(n, 'searched this run;', len({p['coaster_id'] for p in photos}), 'coasters have', len(photos), 'Commons photos', file=sys.stderr)
