#!/usr/bin/env python3
"""Photos from Geograph (geograph.org.uk: Britain, Ireland and the Channel
Islands, every photo CC BY-SA 2.0, each placed on a map) for UK and Irish
parks and the coasters at them (Carter, 2026-12-11: picked from a list of
new photo sources; key made the same day, secret GEOGRAPH_KEY).

Per fixed park in the UK, Ireland, the Isle of Man or the Channel Islands
with a pin (parks.json): the photos within 1 km of the pin, nearest first,
up to 300 (syndicator.php, location=lat,lon, format=JSON). Then:
  - a coaster with no photo (commons-wanted.json) gets a photo whose title or
    tags name the ride (a name under 8 letters also needs a coaster word
    there; an everyday name like "Boomerang" or an unnamed ride is skipped);
  - the park gets a photo whose title or tags name a ride or fairground
    (roller coaster, big wheel, log flume ...) AND whose title has the park's
    whole name or that was taken within 600 m. A park's name alone was not
    enough: names hold towns ("Walton Pier" kept "Walton Promenade"), the
    first run's lesson (2026-12-11).
Up to 6 per coaster and 12 per park, the larger/landscape ones first. The
kept photos' sizes come from the photo API (api/photo/<id>/<key>).

Field names were read off a real answer (the geograph-probe workflow,
2026-12-11): items[] {title, link, author, guid, date, imageTaken, tags
('a?b?top:c'), lat, long, thumb (…_120x120.jpg), licence}; the 640px image
is the thumb's address without "_120x120".

Writes tools/open-data/geograph.json:
  {retrieved, fetched: {"<park>": date}, photos: [{kind: coaster|park,
   coaster_id?, park, file, url, thumb, width, height, author, license,
   license_url, page, taken}]}
Each park is fetched again after 28 days. Time-boxed (--minutes, default 15)
and resumable; one request a second; a descriptive User-Agent with no
personal details. The key comes from $GEOGRAPH_KEY and is never printed.
build-geograph-sql.py makes the rows. Never RCDB."""
import json, math, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
KEY = os.environ.get('GEOGRAPH_KEY', '')
OUT = 'tools/open-data/geograph.json'
MINUTES = next((float(a.split('=')[1]) for a in sys.argv if a.startswith('--minutes=')), 15)
REGIONS = {'United Kingdom', 'Ireland', 'Isle of Man', 'Jersey', 'Guernsey'}
PER_COASTER, PER_PARK, PAGES = 6, 12, 3
GENERIC = {'park', 'parks', 'amusement', 'theme', 'the', 'and', 'of', 'resort', 'fun', 'pleasure', 'family', 'land',
           'world', 'adventure', 'city', 'water', 'beach', 'kingdom', 'amusements', 'pier', 'gardens', 'garden',
           'center', 'centre', 'zoo', 'farm', 'leisure', 'holiday', 'inc'}
VAGUE = re.compile(r'^(roller ?coaster|coaster|kiddie coaster|family coaster|wild mouse|mini coaster|spinning coaster|junior coaster|'
                   r'dragon|big apple|boomerang|jet star|wildcat|galaxi|wacky worm|crazy mouse|runaway train|mine train|'
                   r'unknown.*|unnamed.*)$', re.I)
COASTER_WORD = re.compile(r'roller ?coaster|\bcoaster\b|\bride\b|\bloop', re.I)
RIDE_WORD = re.compile(r'roller ?coaster|\bcoaster\b|big wheel|ferris|observation wheel|log flume|water ?chute|\bflume\b|'
                       r'carousel|gallopers|waltzer|helter.?skelter|funfair|fairground|\bride\b|\brides\b|drop tower|'
                       r'theme park|amusement park|pleasure beach|pleasure park|rapids|river ride|dodgems?|'
                       r'teacups|go.?karts?|swing ride|chairoplane|amusements', re.I)
NOT_RIDE = re.compile(r'park (and|&) ride|donkey|car ?park|\bbus\b|caravan|golf', re.I)
RULES = '2'  # bump to re-judge every park on the next run


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower().replace('&', ' and ')
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def bare(n):
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', n or '')).strip()


def names_park(t, park):
    whole = bare(park)
    if len(whole) >= 6 and (' ' + whole + ' ') in t:
        return True
    ws = [w for w in whole.split() if len(w) >= 4 and w not in GENERIC]
    return bool(ws) and all(' ' + w + ' ' in t for w in ws)


def km(a, b, c, d):
    r = math.pi / 180
    x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def get(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 429):
                return 'stop'
            print('retry', attempt + 1, 'HTTP', e.code, file=sys.stderr, flush=True)
        except Exception as e:
            print('retry', attempt + 1, type(e).__name__, file=sys.stderr, flush=True)  # never the URL: it holds the key
        time.sleep(5 * (attempt + 1))
    return None


def size(pid):
    """(width, height) of the 640px image, or None."""
    j = get('https://api.geograph.org.uk/api/photo/%s/%s?output=json' % (pid, urllib.parse.quote(KEY)))
    time.sleep(1)
    if not isinstance(j, dict):
        return j if j == 'stop' else None
    nums = re.findall(r'\d+', str(j.get('sizeinfo') or ''))
    return (int(nums[0]), int(nums[1])) if len(nums) >= 2 and int(nums[0]) else None


def ride_ok(c, t):
    rn = bare(re.sub(r'\s*\((old|new|left|right|\d+)\)\s*$', '', c['name'], flags=re.I))
    if len(rn) < 4 or VAGUE.match(rn):
        return False
    if (' ' + rn + ' ') not in t:
        return False
    return len(rn) >= 8 or bool(COASTER_WORD.search(t))


if not KEY:
    print('GEOGRAPH_KEY is not set; skipping', file=sys.stderr)
    sys.exit(0)
try:
    st = json.load(open(OUT))
except Exception:
    st = {'fetched': {}, 'photos': []}
if st.get('rules') != RULES:
    st = {'fetched': {}, 'photos': []}
fetched, photos = st.get('fetched', {}), st.get('photos', [])
parks = json.load(open('parks.json'))
here = {n: g for n, g in parks.items() if g.get('region') in REGIONS and not g.get('travel') and g.get('lat') is not None and g.get('lon') is not None}
wanted = {}
for c in json.load(open('tools/open-data/commons-wanted.json')).get('coasters', []):
    if c.get('park') in here:
        wanted.setdefault(c['park'], []).append(c)
want_ids = {c['id'] for cs in wanted.values() for c in cs}
# Coasters that found a photo elsewhere since, and parks gone, drop out.
photos = [p for p in photos if p['park'] in here and (p['kind'] == 'park' or p.get('coaster_id') in want_ids)]
today = time.strftime('%Y-%m-%d')
stale = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 28 * 86400))
jobs = sorted(n for n in here if fetched.get(n, '') < stale)
print(len(here), 'UK/Irish parks with a pin,', len(want_ids), 'coasters there with no photo,', len(jobs), 'parks to fetch', file=sys.stderr, flush=True)


def save():
    json.dump({'retrieved': today, 'rules': RULES, 'fetched': fetched, 'photos': photos}, open(OUT, 'w'), indent=0, ensure_ascii=False)


t0, n, stop = time.time(), 0, False
for park in jobs:
    if time.time() - t0 > MINUTES * 60:
        print('time box reached; the next run carries on', file=sys.stderr)
        break
    g = here[park]
    items = []
    for page in range(1, PAGES + 1):
        j = get('https://api.geograph.org.uk/syndicator.php?' + urllib.parse.urlencode(
            {'key': KEY, 'location': '%s,%s' % (g['lat'], g['lon']), 'distance': 1, 'perpage': 100, 'page': page, 'format': 'JSON'}))
        time.sleep(1)
        if j == 'stop':
            stop = True
            break
        got = (j or {}).get('items') or [] if isinstance(j, dict) else []
        items += got
        if len(got) < 100:
            break
    if stop:
        print('Geograph refused; stopping, the next run carries on', file=sys.stderr)
        break
    cands = []  # (kind, coaster or None, item)
    per, seen = {}, set()
    for it in items:
        if it.get('guid') in seen:
            continue  # pages can repeat a photo
        seen.add(it.get('guid'))
        if 'by-sa' not in str(it.get('licence') or '') and 'by/' not in str(it.get('licence') or ''):
            continue
        title = re.sub(r'^[A-Z]{1,2}\d{2,10}\s*:\s*', '', it.get('title') or '')  # "SD3033 : " grid reference
        t = norm(title + ' ' + (it.get('tags') or '').replace('?', ' '))
        try:
            d = km(g['lat'], g['lon'], float(it['lat']), float(it['long']))
        except Exception:
            continue
        for c in wanted.get(park, []):
            if per.get(c['id'], 0) < PER_COASTER and ride_ok(c, t):
                cands.append(('coaster', c, it, title)); per[c['id']] = per.get(c['id'], 0) + 1
        whole = bare(park)
        if per.get('park', 0) < PER_PARK and RIDE_WORD.search(t) and not NOT_RIDE.search(title) and ((len(whole) >= 6 and (' ' + whole + ' ') in norm(title)) or d <= 0.6):
            cands.append(('park', None, it, title)); per['park'] = per.get('park', 0) + 1
    keep = []
    for kind, c, it, title in cands:
        wh = size(it['guid'])
        if wh == 'stop':
            stop = True
            break
        thumb = it.get('thumb') or ''
        url = re.sub(r'_120x120(\.\w+)$', r'\1', thumb)
        if not url or url == thumb:
            continue
        keep.append({'kind': kind, 'coaster_id': c['id'] if c else None, 'park': park, 'file': 'Geograph ' + str(it['guid']) + ': ' + title,
                     'url': url, 'thumb': url, 'width': wh[0] if wh else None, 'height': wh[1] if wh else None,
                     'author': it.get('author'), 'license': 'CC BY-SA 2.0', 'license_url': 'https://creativecommons.org/licenses/by-sa/2.0/',
                     'page': it.get('link'), 'taken': it.get('imageTaken') or None})
    if stop:
        print('Geograph refused; stopping, the next run carries on', file=sys.stderr)
        break
    # Landscape first, then larger.
    keep.sort(key=lambda p: (-(1 if (p['width'] or 0) >= (p['height'] or 1) else 0), -(p['width'] or 0)))
    photos = [p for p in photos if p['park'] != park] + keep
    fetched[park] = today
    n += 1
    if n % 10 == 0:
        save()
        print(n, '/', len(jobs), 'parks,', len(photos), 'photos so far', file=sys.stderr, flush=True)
save()
print(n, 'parks fetched this run;', sum(1 for p in photos if p['kind'] == 'park'), 'park photos,',
      sum(1 for p in photos if p['kind'] == 'coaster'), 'coaster photos for',
      len({p['coaster_id'] for p in photos if p['kind'] == 'coaster'}), 'coasters', file=sys.stderr)
