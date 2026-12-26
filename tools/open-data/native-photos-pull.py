#!/usr/bin/env python3
"""Asian coasters and parks with no photo, searched on Wikimedia Commons by their
Chinese, Japanese or Korean names (Carter, 2026-12-26: "Search native names").
commons-search-pull.py asks in English only and misses files titled in them.

Reads native-names.json (native-names-pull.py) and native-wanted.json, written by
native-photos.yml from D1: {coasters: [{id, name, park, cp}], parks: [{park}]},
those with no photo from another source (cp = the Coasterpedia page).

One search per park name (up to 200 files), one more per ride with a native name.
  - A coaster's photo: the ride's name (native, or a plain English one) in the title
    or a category, and the park named in the title, a category or the description.
    An everyday name ("Roller Coaster") or one of 2 letters needs both in the title.
    A longer ride name at the same park wins over a shorter one inside it.
  - A park's photo: the park's name in the title or a category.
  - A name several places share (Happy Valley) also needs its city.
  - A licence allowing commercial use, 640px or wider, not a logo, map or sign.
Writes native-photos.json {retrieved, photos: [{coaster_id | park, file, ...}]};
build-native-photos-sql.py makes the rows. One request a second. Never RCDB."""
import collections, html, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
try:
    from zhconv import convert           # 樂園 and 乐园 are the same word
except ImportError:
    sys.exit('pip install zhconv first')

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
API = 'https://commons.wikimedia.org/w/api.php'
D = 'tools/open-data/'
MINUTES = next((float(a.split('=')[1]) for a in sys.argv if a.startswith('--minutes=')), 40)
OK_LIC = re.compile(r'^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|attribution|gfdl|fal\b|free art|kogl type 1)', re.I)
BAD = re.compile(r'\blogo\b|\bmap\b|\bplan\b|\bsign\b|ticket|poster|brochure|screenshot|plaque|\.svg$|\.pdf$|\.tiff?$|\.djvu$|\.gif$|地图|地圖|路线图|標誌|标志|看板|門票|门票|車站|车站|駅|station|metro|subway|地铁|地鐵|hotel|酒店', re.I)
WIDE = re.compile(r'overview|aerial|panoram|skyline|coaster|过山车|過山車|コースター|롤러코스터|entrance|gate|大门|大門|全景', re.I)
# What a coaster is called rather than a name of its own.
VAGUE = re.compile(r'^(迷你|家庭|水上|ミニ|キッズ|ファミリー|ジュニア)?(过山车|滑车|飞车|大飞车|滑行龙|コースター|ジェットコースター|ローラーコースター|ループコースター|ループ|스피닝코스터|롤러코스터|열차|청룡열차)$')
VAGUE_EN = re.compile(r'coaster$|mouse$|^(dragon|unknown.*|comet|tornado|thunder.*|boomerang|corkscrew|python|cobra|viper|loop.*|mine train|bobsleigh|jet star|galaxi|big apple|wacky worm|jungle.*|space.*|crazy.*|free fall|jupiter|atomic|titan|phoenix|hurricane|cyclone|bandit|mega.*)$', re.I)
SKIP_PARK = {'ジョイポリス', 'ファクトリー', 'ヨコハマ', '快乐专', '乐高', '大阪'}
# A park whose name others share needs its city as well.
CITY = {'Beijing': '北京', 'Chengdu': '成都', 'Chongqing': '重庆', 'Nanjing': '南京', 'Shanghai': '上海', 'Shenzhen': '深圳',
        'Tianjin': '天津', 'Wuhan': '武汉', "Xi'an": '西安', 'Ningbo': '宁波', 'Taizhou': '台州'}
SHARED = {'欢乐谷', '方特乐园', '海洋公园', '方特欢乐世界', '方特梦幻王国', '欢乐世界', '儿童公园', '人民公园', '中山公园', '动物园'}
ANIMALS = re.compile(r'\bzoo|safari|zoological|animal|aquarium', re.I)


def fold(s):
    s = unicodedata.normalize('NFKC', s or '').lower()
    return re.sub(r'[\s_・·,.!！、。「」()（）\-–—:：&]+', '', convert(s, 'zh-cn'))


def text(v):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', v or ''))).strip() or None


def taken(v):
    m = re.search(r'\b((?:19|20)\d\d)(?:-(\d\d)(?:-(\d\d))?)?', text(v) or '')
    return '-'.join(x for x in m.groups() if x) if m else None


def get(params):
    url = API + '?' + urllib.parse.urlencode(dict(params, format='json', formatversion='2', maxlag='5'))
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                j = json.load(r)
            if not j.get('error'):
                return j
        except urllib.error.HTTPError as e:
            if e.code == 403:
                sys.exit('Commons refused')
        except Exception as e:
            print('retry', attempt + 1, type(e).__name__, file=sys.stderr, flush=True)
        time.sleep(10 * (attempt + 1))
    return {}


def search(q, most):
    out, cont = [], {}
    while len(out) < most:
        j = get({'action': 'query', 'generator': 'search', 'gsrnamespace': 6, 'gsrlimit': 50, 'gsrsearch': q,
                 'prop': 'imageinfo|categories', 'cllimit': 'max', 'clshow': '!hidden', 'iiprop': 'url|size|extmetadata|mime', 'iiurlwidth': 1200, **cont})
        time.sleep(1)
        ps = (j.get('query') or {}).get('pages', [])
        out += ps
        if not ps or 'gsroffset' not in (j.get('continue') or {}):
            break
        cont = {'gsroffset': j['continue']['gsroffset']}
    return out


nn = json.load(open(D + 'native-names.json'))
want = json.load(open(D + 'native-wanted.json'))
names = json.load(open('coasters.json'))['coasters']
at_park = collections.defaultdict(set)          # every ride's names at a park, for "a longer name wins"
cp_of = {c['id']: c.get('cp') for c in want['all']}
for c in names:
    for n in nn['rides'].get(cp_of.get(c['id']) or '', []):
        at_park[c['park']].add(fold(n))
rides = collections.defaultdict(list)
for c in want['coasters']:
    rides[c['park']].append(c)
no_photo = {p['park'] for p in want['parks']}


def park_ok(park, pn, hay):
    f = fold(pn)
    if f not in hay:
        return False
    if f in {fold(x) for x in SHARED}:
        m = re.search(r'\(([^)]*)\)', park)
        city = m and m.group(1)
        return bool(city) and (fold(city) in hay or (city in CITY and fold(CITY[city]) in hay))
    return True


def ride_ok(c, pns, title, cats, desc):
    pf = [fold(p) for p in pns]
    strip = lambda s: [s := s.replace(p, '|') for p in pf][-1]
    t, cs = fold(title), [fold(x) for x in cats]
    hay = '|'.join([t] + cs + [fold(desc)])
    if not any(park_ok(c['park'], p, hay) for p in pns):
        return False
    for n in nn['rides'].get(c.get('cp') or '', []):
        f = fold(n)
        longer = [x for x in at_park[c['park']] if f in x and x != f]
        places = [strip(t)] if VAGUE.match(n) or len(f) <= 2 else [strip(t)] + [strip(x) for x in cs]
        if (VAGUE.match(n) or len(f) <= 2) and not any(p in t for p in pf):
            continue
        for s in places:
            for x in longer:
                s = s.replace(x, '|')
            if f in s:
                return True
    en = re.sub(r'\s*\([^)]*\)\s*$', '', c['name']).strip()
    if len(en) >= 5 and not VAGUE_EN.search(en) and re.search(r'(?<![a-z])' + re.escape(en.lower()) + r'(?![a-z])', title.lower().replace('_', ' ')):
        return True
    return False


t0, photos, seen = time.time(), [], set()
parks = [p for p in nn['parks'] if p in rides or p in no_photo]
print(len(parks), 'parks with a native name to search;', len(want['coasters']), 'coasters and', len(no_photo), 'parks with no photo', file=sys.stderr, flush=True)
for i, park in enumerate(parks):
    if time.time() - t0 > MINUTES * 60:
        print('time box reached at', i, 'of', len(parks), file=sys.stderr)
        break
    pns = [n for n in nn['parks'][park] if n not in SKIP_PARK and len(fold(n)) >= 3]
    if not pns:
        continue
    files = {}
    for pn in pns[:3]:
        m = re.search(r'\(([^)]*)\)', park)
        near = ' ' + CITY[m.group(1)] if fold(pn) in {fold(x) for x in SHARED} and m and m.group(1) in CITY else ''
        for p in search('"%s"%s' % (pn, near), 200):
            files[p['title']] = p
    for c in rides.get(park, []):
        for n in nn['rides'].get(c.get('cp') or '', [])[:2]:
            if not VAGUE.match(n):
                for p in search('"%s" %s' % (n, pns[0]), 50):
                    files[p['title']] = p
    good = []
    for p in files.values():
        ii = (p.get('imageinfo') or [{}])[0]
        f = p['title'].split(':', 1)[1]
        m = ii.get('extmetadata') or {}
        mv = lambda k: (m.get(k) or {}).get('value')
        lic = text(mv('LicenseShortName')) or ''
        if ii.get('mime') not in ('image/jpeg', 'image/png', 'image/webp') or BAD.search(f) or (ii.get('width') or 0) < 640:
            continue
        if not OK_LIC.match(lic) or re.search(r'\bnc\b|non-?commercial|fair use|non-free', lic, re.I):
            continue
        cats = [x['title'].split(':', 1)[1] for x in p.get('categories', [])]
        w, h = ii['width'], ii['height']
        good.append((f, cats, text(mv('ImageDescription')) or '', {
            'file': f, 'url': ii.get('url'), 'thumb': ii.get('thumburl') or ii.get('url'), 'width': ii.get('thumbwidth') or w,
            'height': ii.get('thumbheight') or h, 'author': text(mv('Artist')), 'license': lic, 'license_url': text(mv('LicenseUrl')),
            'page': ii.get('descriptionurl'), 'taken': taken(mv('DateTimeOriginal')),
            'score': (3 if w > h else 0) + (2 if w >= 1600 else 0) + (4 if WIDE.search(f) else 0)}))
    good.sort(key=lambda g: -g[3]['score'])
    for c in rides.get(park, []):
        photos += [dict(g[3], coaster_id=c['id'], ride=c['name'], at=park) for g in good if ride_ok(c, pns, g[0], g[1], g[2])][:8]
    if park in no_photo and not ANIMALS.search(park):
        hay = lambda g: '|'.join([fold(g[0])] + [fold(x) for x in g[1]])
        photos += [dict(g[3], park=park) for g in good if any(park_ok(park, pn, hay(g)) for pn in pns)][:20]
    if i % 20 == 19:
        print(i + 1, '/', len(parks), len(photos), 'photos', file=sys.stderr, flush=True)
json.dump({'retrieved': time.strftime('%Y-%m-%d'), 'photos': photos}, open(D + 'native-photos.json', 'w'), indent=0, ensure_ascii=False)
print(len({p['coaster_id'] for p in photos if 'coaster_id' in p}), 'coasters and', len({p['park'] for p in photos if 'park' in p}), 'parks have', len(photos), 'photos', file=sys.stderr)
