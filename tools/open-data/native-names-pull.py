#!/usr/bin/env python3
"""Chinese, Japanese and Korean names of coasters and parks (Carter, 2026-12-26:
"Search native names"), so commons-search-pull.py can find photos titled in them.

Coasterpedia (CC BY-SA 4.0) gives the native name in the first line of a page:
"'''Takabisha''' (Japanese: '''...''')". Parks also take Wikidata's (CC0) zh, ja
and ko labels, matched by coasterpedia-park-map.json and park-qids*.json.

Writes tools/open-data/native-names.json:
  {rides: {<Coasterpedia title>: [names]}, parks: {<our park name>: [names]}}
Names are for searching only: nothing here is shown on the site (English names
only). 50 pages a request, one a second; under two minutes. Never RCDB."""
import json, re, sys, time, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
CP = 'https://coasterpedia.net/w/api.php'
WD = 'https://www.wikidata.org/w/api.php'
D = 'tools/open-data/'
ASIA = {'China', 'Japan', 'South Korea', 'Korea', 'Taiwan', 'Hong Kong', 'Macau', 'Macao'}
CJK = r'\u3005-\u3007\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af'
RUN = re.compile('[' + CJK + r'](?:[' + CJK + r'A-Za-z0-9\uff10-\uff5a ・·&!！\-]*[' + CJK + r'0-9])?')


def get(api, params):
    url = api + '?' + urllib.parse.urlencode(dict(params, format='json', formatversion='2'))
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
            time.sleep(5 * (attempt + 1))
    return {}


def names(wikitext):
    """The native names in the lead sentence's first bracket, and nothing later."""
    t = re.sub(r'<ref[^>]*/>|<ref.*?</ref>|<!--.*?-->', '', wikitext, flags=re.S)
    i = re.search(r"^\s*'''", t, re.M)
    if not i:
        return []
    lead = t[i.start():i.start() + 260]
    b = lead.find('(')
    if b < 0 or b > 120:
        return []
    inner = re.sub(r"'{2,}|\[\[|\]\]|\{\{|\}\}", '', re.split(r'\)', lead[b + 1:], maxsplit=1)[0])
    out = []
    for m in RUN.finditer(inner):
        n = re.sub(r'\s+', ' ', m.group(0)).strip()
        if len(n) >= 2 and n not in out:
            out.append(n)
    return out[:3]


def leads(titles):
    out = {}
    for i in range(0, len(titles), 50):
        j = get(CP, {'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'titles': '|'.join(titles[i:i + 50])})
        for p in (j.get('query') or {}).get('pages', []):
            n = names((((p.get('revisions') or [{}])[0].get('slots') or {}).get('main') or {}).get('content') or '')
            if n:
                out[p['title']] = n
        time.sleep(1)
    return out


rows = lambda f: [json.loads(l) for l in open(D + 'coasterpedia/' + f)]
asia = lambda r: (r.get('params') or {}).get('country', '').strip() in ASIA
rides = sorted({r['title'] for r in rows('infoboxes.jsonl') if asia(r)})
cp_parks = {r['title'] for r in rows('parks.jsonl') if asia(r)}
ours = json.load(open(D + 'coasterpedia-park-map.json'))        # which way round is checked below
pairs = [(a, b) for a, b in ours.items() if isinstance(b, str)]
site = json.load(open('parks.json'))
site = site.get('parks', site)
region = {p['name']: p.get('region') for p in site} if isinstance(site, list) else {k: v.get('region') for k, v in site.items()}
got_r = leads(rides)
got_p = leads(sorted(cp_parks))
parks = {}


def add(park, ns):
    if region.get(park) in ASIA:
        have = parks.setdefault(park, [])
        have += [n for n in ns if n not in have]


for a, b in pairs:
    for cp, us in ((a, b), (b, a)):
        if us in region and cp in got_p:
            add(us, got_p[cp])
for cp, ns in got_p.items():
    add(cp, ns)
qs = {}
for f in ('park-qids.json', 'park-qids-extra.json'):
    for r in json.load(open(D + f)):
        if region.get(r['park']) in ASIA:
            qs[r['q']] = r['park']
ids = sorted(qs)
for i in range(0, len(ids), 50):
    j = get(WD, {'action': 'wbgetentities', 'ids': '|'.join(ids[i:i + 50]), 'props': 'labels', 'languages': 'zh|zh-hans|zh-hant|zh-cn|zh-tw|zh-hk|ja|ko'})
    want = {'Japan': ('ja',), 'South Korea': ('ko',)}
    for q, e in (j.get('entities') or {}).items():
        langs = want.get(region.get(qs[q]), ('zh', 'zh-hans', 'zh-hant', 'zh-cn', 'zh-tw', 'zh-hk'))
        ls = [v['value'] for k, v in (e.get('labels') or {}).items() if k in langs and re.search('[' + CJK + ']', v['value'])]
        add(qs[q], [re.sub(r'\s*[(（].*$', '', x) for x in dict.fromkeys(ls)])
    time.sleep(1)
if len(got_r) < 100:
    sys.exit('too few names came back; the old file stays')
json.dump({'retrieved': time.strftime('%Y-%m-%d'), 'rides': got_r, 'parks': {k: v for k, v in sorted(parks.items()) if v}},
          open(D + 'native-names.json', 'w'), indent=0, ensure_ascii=False)
print(len(rides), 'ride pages,', len(got_r), 'with a native name;', len(cp_parks), 'park pages,', sum(1 for v in parks.values() if v), 'of our parks named', file=sys.stderr)
