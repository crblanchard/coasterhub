#!/usr/bin/env python3
"""Pull each linked Coasterpedia page's wikitext and its redirects (old names usually
redirect to the current page). Read the results by eye. Usage: coasterpedia-names-pull.py titles.txt out.jsonl
Same manners as coasterpedia-pull.py: 50 pages a request, one a second."""
import json, sys, time, urllib.parse, urllib.request
API, UA = 'https://coasterpedia.net/w/api.php', 'coaster-open-dataset/0.1 (open data build)'
def get(p):
    data = urllib.parse.urlencode(dict(p, format='json', formatversion='2')).encode()
    for n in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API, data=data, headers={'User-Agent': UA}), timeout=60) as r: return json.load(r)
        except Exception as e: print('retry', e, file=sys.stderr); time.sleep(8 * (n + 1))
    raise SystemExit('Coasterpedia did not answer')
T = [l.rstrip('\n') for l in open(sys.argv[1]) if l.strip()]
out = open(sys.argv[2], 'w')
for i in range(0, len(T), 50):
    pages, cont, asked = {}, {}, {}
    while True:
        j = get(dict(action='query', prop='revisions|redirects', rvprop='content', rvslots='main', rdlimit='max', redirects='1', titles='|'.join(T[i:i + 50]), **cont))
        for k in ('normalized', 'redirects'):
            for x in j['query'].get(k, []): asked[x['from']] = x['to']
        for p in j['query']['pages']:
            q = pages.setdefault(p['title'], {'title': p['title'], 'text': '', 'redirects': []})
            if 'revisions' in p: q['text'] = p['revisions'][0]['slots']['main'].get('content', '')
            q['redirects'] += [r['title'] for r in p.get('redirects', [])]
        time.sleep(1)
        if 'continue' not in j: break
        cont = j['continue']
    for t in T[i:i + 50]:
        to = asked.get(t, t); to = asked.get(to, to)
        if to in pages: out.write(json.dumps(dict(pages[to], ref=t), ensure_ascii=False) + '\n')
    out.flush()
