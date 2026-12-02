#!/usr/bin/env python3
"""Every photo on each coaster's Coasterpedia page, not only its infobox
picture (Carter, 2026-12-01: "Coasterpedia galleries ... then Openverse",
and every Monday after). images-pull.py takes the infobox `image`; most
pages also carry a gallery of the ride over the years.

For each page title in tools/open-data/coasterpedia/infoboxes.jsonl, the
MediaWiki API lists the files the page uses (prop=images, 50 pages a
request); the photos among them (no flags, logos, maps, icons, signs) are
asked for their address, size, author and licence (imageinfo, 25 a request, only the five metadata fields used),
exactly as images-pull.py does.

Writes tools/open-data/coasterpedia-gallery.json:
  {retrieved, pages_done: [title], photos: [{source:'coasterpedia', ref, kind:'image', file,
   url, thumb, width, height, author, license, license_url, nonfree, page, taken}]}
build-cp-gallery-sql.py turns it into rows of open_images (source
'coasterpedia', the same table the infobox photos are in), which the coaster
page's carousel already reads through open_links.

Resumable (pages already listed are not asked again unless --fresh), polite
(a second between requests, a descriptive User-Agent with no personal
details). Run from the repo root. Never RCDB."""
import json, re, sys, time, urllib.parse, urllib.request, html

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
API = 'https://coasterpedia.net/w/api.php'
SRC = 'tools/open-data/coasterpedia/infoboxes.jsonl'
OUT = 'tools/open-data/coasterpedia-gallery.json'
# --parks: the same for PARK pages (Carter, 2026-12-02: "park photos"), the
# ones matched to a park here in coasterpedia-park-map.json (page -> park),
# into coasterpedia-park-gallery.json; build-cp-gallery-sql.py --parks makes
# open_park_gallery rows of them.
PARKS = '--parks' in sys.argv
PARKMAP = json.load(open('tools/open-data/coasterpedia-park-map.json')) if PARKS else {}
if PARKS:
    OUT = 'tools/open-data/coasterpedia-park-gallery.json'
PHOTO = re.compile(r'\.(jpe?g|png|webp)$', re.I)
# Not a photo of the ride: flags, wiki icons, logos, maps, plans, signs, tickets.
BAD = re.compile(r'logo|\bmap\b|karte|plan\b|diagram|\bsign\b|schild|ticket|poster|brochure|icon|flag|banner|'
                 r'rcdb|wikimedia|commons-|disambig|stub|placeholder|no[ _-]?image|blank', re.I)
MINW = 600   # thumbnails and screenshots out


def get(params, tries=3, wait=60):
    url = API + '?' + urllib.parse.urlencode(dict(params, format='json', formatversion=2))
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=wait) as r:
                return json.load(r)
        except Exception as e:
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
            time.sleep(5 * (attempt + 1))
    return None


def cpthumb(url, w, h):
    """Coasterpedia's 1200px copy of a file, at the address MediaWiki gives it
    (images.coasterpedia.net/thumb/a/ab/F.jpg/1200px-F.jpg.webp, made on the first
    visit); a file no wider than that is used as it is. -> (thumb, width, height)"""
    m = re.match(r'^(https://images\.coasterpedia\.net)/([0-9a-f])/([0-9a-f]{2})/([^/]+)$', url or '')
    if not m or not w or w <= 1200:
        return url, w, h
    f = m.group(4)
    return m.group(1) + '/thumb/' + m.group(2) + '/' + m.group(3) + '/' + f + '/1200px-' + f + '.webp', 1200, round(h * 1200 / w) if h else None


def text(v):
    v = re.sub(r'<[^>]+>', '', v or '')
    return re.sub(r'\s+', ' ', html.unescape(v)).strip() or None


def taken(v):
    t = text(v) or ''
    m = re.search(r'(1[89]\d\d|20\d\d)[-:./](\d{1,2})(?:[-:./](\d{1,2}))?', t)
    if m and 1 <= int(m.group(2)) <= 12:
        return m.group(1) + '-' + m.group(2).zfill(2) + ('-' + m.group(3).zfill(2) if m.group(3) and 1 <= int(m.group(3)) <= 31 else '')
    m = re.search(r'\b(1[89]\d\d|20\d\d)\b', t)
    return m.group(1) if m else None


fresh = '--fresh' in sys.argv
limit = next((int(a.split('=')[1]) for a in sys.argv if a.startswith('--limit=')), None)
# Stops after this many minutes and saves, so the Monday job keeps its time
# limit; the next run carries on (the first full listing takes several runs).
minutes = next((float(a.split('=')[1]) for a in sys.argv if a.startswith('--minutes=')), None)
t0 = time.time()
try:
    prev = {} if fresh else json.load(open(OUT))
except Exception:
    prev = {}
# Each page's last listing date: a page is listed again once a week, so new
# gallery photos come in on the Monday run; files already known are not
# asked about again.
done = prev.get('pages_done') or {}
if isinstance(done, list):
    done = {t: '2000-01-01' for t in done}
today = time.strftime('%Y-%m-%d')
week_ago = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 6 * 86400))
photos = prev.get('photos', [])
have = {(p['ref'], p['file']) for p in photos}


def save():
    json.dump({'retrieved': today, 'pages_done': dict(sorted(done.items())), 'photos': photos},
              open(OUT, 'w'), indent=0, ensure_ascii=False)


titles = []
for line in ([json.dumps({'title': t}) for t in sorted(PARKMAP)] if PARKS else open(SRC)):
    t = json.loads(line).get('title')
    if t and done.get(t, '') < week_ago:
        titles.append(t)
if limit:
    titles = titles[:limit]
print(len(titles), 'pages to list', file=sys.stderr, flush=True)

for i in range(0, len(titles), 50):
    batch = titles[i:i + 50]
    files = {}   # file -> [page titles]
    cont = {}
    while True:
        d = get(dict({'action': 'query', 'prop': 'images', 'imlimit': 'max', 'titles': '|'.join(batch)}, **cont))
        if d is None:
            print('refused; stopping this run', file=sys.stderr)
            save(); sys.exit(0)
        norm = {n['to']: n['from'] for n in d.get('query', {}).get('normalized', [])}
        for p in d.get('query', {}).get('pages', []):
            ref = norm.get(p['title'], p['title'])
            for im in p.get('images', []):
                f = im['title'].split(':', 1)[1]
                if PHOTO.search(f) and not BAD.search(f) and (ref, f) not in have:
                    files.setdefault(f, []).append(ref)
        time.sleep(1)
        if 'continue' in d:
            cont = d['continue']
        else:
            break
    names = sorted(files)
    for j in range(0, len(names), 25):
        sub = names[j:j + 25]
        q = lambda fs, **kw: get({'action': 'query', 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata|mime',
                 # No iiurlwidth: making the 1200px copy while we wait is what timed
                 # out; its address follows a fixed pattern (cpthumb), so it is built here.
                 # Only the fields used: the full set is what made Coasterpedia time out.
                 'iiextmetadatafilter': 'Artist|LicenseShortName|LicenseUrl|DateTimeOriginal|NonFree',
                 'titles': '|'.join('File:' + f for f in fs)}, **kw)
        # One try for the batch; if it times out (a big original whose 1200px
        # copy is being made), each file on its own, once, so one slow photo
        # costs only itself (it is asked again next week).
        d = q(sub, tries=1, wait=40)
        answers = [d] if d is not None else [x for x in (q([f], tries=1, wait=40) for f in sub) if x is not None]
        time.sleep(1)
        for d in answers:
            norm = {n['to']: n['from'] for n in d.get('query', {}).get('normalized', [])}
            for p in d.get('query', {}).get('pages', []):
                ii = (p.get('imageinfo') or [None])[0]
                if not ii or (ii.get('width') or 0) < MINW:
                    continue
                f = norm.get(p['title'], p['title']).split(':', 1)[1]
                m = ii.get('extmetadata') or {}
                mv = lambda k: (m.get(k) or {}).get('value')
                lic = text(mv('LicenseShortName'))
                nonfree = 1 if str(mv('NonFree') or '').lower() == 'true' or not lic or re.search(r'fair use|non-free|copyright|\bnc\b|\bnd\b|-nc|-nd', lic, re.I) else 0
                th, tw, thh = cpthumb(ii.get('url'), ii.get('width'), ii.get('height'))
                for ref in files.get(f, files.get(f.replace('_', ' '), [])):
                    photos.append({'source': 'coasterpedia', 'ref': ref, 'kind': 'image', 'file': f, 'park': PARKMAP.get(ref),
                                   'url': ii.get('url'), 'thumb': th, 'width': tw, 'height': thh,
                                   'author': text(mv('Artist')), 'license': lic, 'license_url': text(mv('LicenseUrl')),
                                   'nonfree': nonfree, 'page': ii.get('descriptionurl'), 'taken': taken(mv('DateTimeOriginal'))})
                    have.add((ref, f))
    done.update({t: today for t in batch})
    save()
    if minutes and time.time() - t0 > minutes * 60:
        print('time is up; the next run carries on', file=sys.stderr)
        break
    if True:
        print(i + len(batch), '/', len(titles), 'pages,', len(photos), 'photos', file=sys.stderr, flush=True)

save()
print(len(photos), 'gallery photos', file=sys.stderr)
