#!/usr/bin/env python3
"""Every roller-coaster category on Wikimedia Commons (Carter, 2026-12-10:
"where else can we get new roller coasters from ... south america and european
fairs"). Commons photographers file a ride under its own category
("Category:Olympia Looping", "Category:Vertigorama (Parque de la Costa)") even
when no Wikipedia has an article, so the tree below the roots is a list of
rides, parks and fairs, with the parents saying where and what each one is.

Walks down from ROOTS, breadth first, to DEPTH levels, through subcategories
only. For each category: its parents (all of them, not only the one we came
from), its Wikidata item when it has one, how many files it holds, and the
coordinates it carries (Commons puts a park's or ride's on many).

Writes tools/open-data/commons-cats.json:
  {retrieved, cats: {"<title without Category:>": {parents: [...], qid, files,
   lat, lon, depth}}}
Time-boxed (--minutes, default 40). One request at a time, a descriptive
User-Agent with no personal details, and it stops at the first 403/429. Never
RCDB."""
import json, sys, time, urllib.error, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
API = 'https://commons.wikimedia.org/w/api.php'
OUT = 'tools/open-data/commons-cats.json'
ROOTS = ['Roller coasters by country', 'Portable roller coasters', 'Former roller coasters',
         'Roller coasters by manufacturer', 'Roller coasters by type', 'Alpine coasters by country']
DEPTH = 5
MINUTES = next((float(a.split('=')[1]) for a in sys.argv if a.startswith('--minutes=')), 40)
# Branches that are about pictures of coasters, not coasters.
SKIP = ('Videos of', 'Postcards of', 'Logos of', 'Signs of', 'Silhouettes of', 'in art', 'Drawings of',
        'Maps of', 'Interior of', 'People on', 'Construction of', 'Deconstruction of', 'Night photographs',
        'Black and white photographs')


def get(params):
    url = API + '?' + urllib.parse.urlencode(dict(params, format='json', formatversion='2', maxlag='5'))
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                j = json.load(r)
            if (j.get('error') or {}).get('code') == 'maxlag':
                raise RuntimeError('maxlag')
            return j
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                print('refused', e.code, file=sys.stderr, flush=True)
                return 'stop'
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
        except Exception as e:
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
        time.sleep(5 * (attempt + 1))
    return None


def subcats(title):
    out, cont = [], {}
    while True:
        j = get(dict(action='query', list='categorymembers', cmtitle='Category:' + title, cmtype='subcat',
                     cmlimit='500', **cont))
        if j in (None, 'stop'):
            return j
        out += [m['title'][9:] for m in j.get('query', {}).get('categorymembers', [])]
        if 'continue' not in j:
            return out
        cont = {'cmcontinue': j['continue']['cmcontinue']}
        time.sleep(1)


def details(titles):
    """Parents, Wikidata item, file count and coordinates for up to 50 categories."""
    res = {}
    cont = {}
    while True:
        j = get(dict(action='query', titles='|'.join('Category:' + t for t in titles),
                     prop='categories|pageprops|categoryinfo|coordinates', cllimit='max', clshow='!hidden',
                     ppprop='wikibase_item', **cont))
        if j in (None, 'stop'):
            return j
        for p in j.get('query', {}).get('pages', []):
            t = p['title'][9:]
            r = res.setdefault(t, {'parents': [], 'qid': None, 'files': 0, 'lat': None, 'lon': None})
            r['parents'] += [c['title'][9:] for c in p.get('categories', [])]
            r['qid'] = r['qid'] or (p.get('pageprops') or {}).get('wikibase_item')
            r['files'] = max(r['files'], (p.get('categoryinfo') or {}).get('files', 0))
            if p.get('coordinates'):
                r['lat'], r['lon'] = p['coordinates'][0]['lat'], p['coordinates'][0]['lon']
        if 'continue' not in j:
            return res
        cont = {k: v for k, v in j['continue'].items()}
        time.sleep(1)


t0 = time.time()
cats, queue, seen = {}, [(r, 0) for r in ROOTS], set(ROOTS)
stopped = False
while queue and not stopped:
    if time.time() - t0 > MINUTES * 60:
        print('time box reached', file=sys.stderr)
        break
    title, d = queue.pop(0)
    cats.setdefault(title, {'depth': d})
    if d >= DEPTH:
        continue
    subs = subcats(title)
    if subs == 'stop':
        stopped = True
        break
    for s in subs or []:
        if s in seen or any(x in s for x in SKIP):
            continue
        seen.add(s)
        queue.append((s, d + 1))
    time.sleep(1)
print(len(cats), 'categories walked', file=sys.stderr, flush=True)

names = list(cats)
for i in range(0, len(names), 50):
    if stopped or time.time() - t0 > (MINUTES + 15) * 60:
        break
    got = details(names[i:i + 50])
    if got == 'stop':
        break
    for t, r in (got or {}).items():
        if t in cats:
            cats[t].update(r)
    time.sleep(1)

json.dump({'retrieved': time.strftime('%Y-%m-%d'), 'cats': cats}, open(OUT, 'w'), ensure_ascii=False, indent=0,
          sort_keys=True)
print('wrote', len(cats), 'categories;', sum(1 for c in cats.values() if c.get('qid')), 'with a Wikidata item',
      file=sys.stderr)
