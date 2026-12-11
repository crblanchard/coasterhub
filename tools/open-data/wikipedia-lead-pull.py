#!/usr/bin/env python3
"""Photos for coasters that still have none, from the lead image of their
English or German Wikipedia article (Carter, 2026-12-11: "4"). Many rides
have an article with a photo but no Wikidata link, so images-pull.py never
reaches them; the German Wikipedia covers many European rides the English
one does not.

Reads tools/open-data/commons-wanted.json (the same list the Commons search
uses: {coasters: [{id, name, park}]}, coasters with no photo from a linked
source or a pick).

Per coaster, per wiki (en, then de if en found nothing): one search for
"<ride>" <park> in articles, then one call for the top hits' intro, lead
image and whether that image is free. An article counts only when
  - its title, minus a bracketed qualifier, IS the ride's name
    ("Raptor (roller coaster)" for Raptor),
  - its intro names the park and says it is a roller coaster
    (roller coaster / coaster / Achterbahn), and
  - it has a FREE lead image (pageprops page_image_free: never a local
    fair-use file).
The image's licence, author and size come from Commons; kept only when the
licence allows commercial use (never NC), at least 640px wide, not a logo,
map or plan. One photo per coaster.

Writes tools/open-data/wikipedia-lead.json:
  {retrieved, searched: {"<id>": date}, photos: [{coaster_id, file, url, thumb,
   width, height, author, license, license_url, page, article, taken}]}
A coaster is searched again after 28 days. Time-boxed (--minutes, default 25)
and resumable. One request a second, a descriptive User-Agent with no
personal details. build-wikipedia-lead-sql.py makes the rows. Never RCDB."""
import html, json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
WIKIS = {'en': 'https://en.wikipedia.org/w/api.php', 'de': 'https://de.wikipedia.org/w/api.php'}
COMMONS = 'https://commons.wikimedia.org/w/api.php'
IN = 'tools/open-data/commons-wanted.json'
OUT = 'tools/open-data/wikipedia-lead.json'
MINUTES = next((float(a.split('=')[1]) for a in sys.argv if a.startswith('--minutes=')), 25)
COASTER = re.compile(r'roller ?coaster|\bcoaster\b|achterbahn|bobbahn|looping', re.I)
BAD = re.compile(r'\blogo\b|\bmap\b|karte|\bplan\b|diagram|layout|\bsign\b|schild|entrance|\.svg$|\.pdf$|\.tiff?$', re.I)
OK_LIC = re.compile(r'^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|attribution|gfdl|fal\b|free art)', re.I)
GENERIC = {'park', 'parks', 'amusement', 'theme', 'the', 'and', 'of', 'de', 'la', 'le', 'resort', 'fun', 'parc', 'parque',
           'freizeitpark', 'attractiepark', 'pleasure', 'family', 'land', 'world', 'adventure', 'city', 'water', 'beach',
           'kingdom', 'amusements', 'pier', 'gardens', 'garden', 'center', 'centre', 'zoo', 'inc'}


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower().replace('&', ' and ')
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def text(v):
    v = re.sub(r'<[^>]+>', ' ', v or '')
    return re.sub(r'\s+', ' ', html.unescape(v)).strip() or None


def bare(n):
    """A name without its bracketed qualifier, normalised."""
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', n or '')).strip()


def names_park(t, park):
    whole = bare(park)
    if len(whole) >= 6 and (' ' + whole + ' ') in t:
        return True
    ws = [w for w in whole.split() if len(w) >= 3 and w not in GENERIC]
    return bool(ws) and sum(1 for w in ws if ' ' + w + ' ' in t) >= max(1, (len(ws) + 1) // 2)


def taken(v):
    t = text(v) or ''
    m = re.search(r'(1[89]\d\d|20\d\d)[-:./](\d{1,2})(?:[-:./](\d{1,2}))?', t)
    if m and 1 <= int(m.group(2)) <= 12:
        return m.group(1) + '-' + m.group(2).zfill(2) + ('-' + m.group(3).zfill(2) if m.group(3) and 1 <= int(m.group(3)) <= 31 else '')
    m = re.search(r'\b(1[89]\d\d|20\d\d)\b', t)
    return m.group(1) if m else None


def get(api, params):
    url = api + '?' + urllib.parse.urlencode(dict(params, format='json', formatversion='2', maxlag='5'))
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


def article_image(wiki, c):
    """The free lead image's file name and the article URL, or None; 'stop' if refused."""
    rn = bare(re.sub(r'\s*\((old|new|left|right|\d+)\)\s*$', '', c['name'], flags=re.I))
    if len(rn) < 3 or rn.startswith('unknown') or rn.startswith('unnamed'):
        return None
    q = '"%s" %s' % (re.sub(r'\s*\([^)]*\)\s*$', '', c['name']).replace('"', ''), re.sub(r'\s*\([^)]*\)\s*$', '', c['park']))
    s = get(WIKIS[wiki], {'action': 'query', 'list': 'search', 'srnamespace': 0, 'srlimit': 8, 'srsearch': q})
    time.sleep(1)
    if s in ('stop', None):
        return s
    titles = [h['title'] for h in (s.get('query') or {}).get('search', []) if bare(h['title']) == rn]
    if not titles:
        return None
    d = get(WIKIS[wiki], {'action': 'query', 'titles': '|'.join(titles[:5]), 'prop': 'extracts|pageprops|info',
                          'exintro': 1, 'explaintext': 1, 'exlimit': 'max', 'ppprop': 'page_image_free', 'inprop': 'url', 'redirects': 1})
    time.sleep(1)
    if d in ('stop', None):
        return d
    for p in (d.get('query') or {}).get('pages', []):
        f = (p.get('pageprops') or {}).get('page_image_free')
        intro = p.get('extract') or ''
        # A file saying where it was taken must say THIS park: an article on
        # a ride at several parks leads with one of them ("Flight of the
        # Hippogriff at Islands of Adventure" for the Japan one, 2026-12-11).
        at = re.search(r'\b(?:at|in|im|auf)\s+(.+?)\.\w+$', (f or '').replace('_', ' '), re.I)
        if at and not names_park(norm(at.group(1)), c['park']):
            continue
        if f and not BAD.search(f) and COASTER.search(intro) and names_park(norm(intro), c['park']):
            return {'file': f.replace('_', ' '), 'article': p.get('fullurl')}
    return None


try:
    st = json.load(open(OUT))
except Exception:
    st = {'searched': {}, 'photos': []}
searched, photos = st.get('searched', {}), st.get('photos', [])
want = {str(c['id']): c for c in json.load(open(IN)).get('coasters', [])}
photos = [p for p in photos if str(p['coaster_id']) in want]
if st.get('rules') != '2':  # stricter file rules (2026-12-11): look again at the ones kept
    for p in photos:
        searched.pop(str(p['coaster_id']), None)
    photos = []
today = time.strftime('%Y-%m-%d')
stale = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 28 * 86400))
jobs = [k for k in want if searched.get(k, '') < stale]
print(len(want), 'coasters with no photo,', len(jobs), 'to look up on Wikipedia', file=sys.stderr, flush=True)


def save():
    json.dump({'retrieved': today, 'rules': '2', 'searched': searched, 'photos': photos}, open(OUT, 'w'), indent=0, ensure_ascii=False)


t0, n, stop = time.time(), 0, False
for k in jobs:
    if time.time() - t0 > MINUTES * 60:
        print('time box reached; the next run carries on', file=sys.stderr)
        break
    c, hit = want[k], None
    for wiki in ('en', 'de'):
        hit = article_image(wiki, c)
        if hit == 'stop':
            stop = True
            break
        if hit:
            break
    if stop:
        print('Wikipedia refused; stopping, the next run carries on', file=sys.stderr)
        break
    got = None
    if hit:
        d = get(COMMONS, {'action': 'query', 'titles': 'File:' + hit['file'], 'prop': 'imageinfo',
                          'iiprop': 'url|size|extmetadata|mime', 'iiurlwidth': 1200})
        time.sleep(1)
        if d == 'stop':
            print('Commons refused; stopping, the next run carries on', file=sys.stderr)
            break
        for p in ((d or {}).get('query') or {}).get('pages', []) if isinstance(d, dict) else []:
            ii = (p.get('imageinfo') or [None])[0]
            if not ii or ii.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'):
                continue
            m = ii.get('extmetadata') or {}
            mv = lambda key: (m.get(key) or {}).get('value')
            lic = text(mv('LicenseShortName')) or ''
            if not OK_LIC.match(lic) or re.search(r'\bnc\b|non-?commercial|fair use|non-free', lic, re.I):
                continue
            w, h = ii.get('width') or 0, ii.get('height') or 0
            if w < 640:
                continue
            got = {'coaster_id': c['id'], 'file': hit['file'], 'url': ii.get('url'), 'thumb': ii.get('thumburl') or ii.get('url'),
                   'width': ii.get('thumbwidth') or w, 'height': ii.get('thumbheight') or h,
                   'author': text(mv('Artist')), 'license': lic, 'license_url': text(mv('LicenseUrl')),
                   'page': ii.get('descriptionurl'), 'article': hit['article'], 'taken': taken(mv('DateTimeOriginal'))}
    photos = [p for p in photos if str(p['coaster_id']) != k] + ([got] if got else [])
    searched[k] = today
    n += 1
    if n % 25 == 0:
        save()
        print(n, '/', len(jobs), len(photos), 'photos so far', file=sys.stderr, flush=True)
save()
print(n, 'looked up this run;', len(photos), 'coasters have a Wikipedia lead photo', file=sys.stderr)
