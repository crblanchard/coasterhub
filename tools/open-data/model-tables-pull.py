#!/usr/bin/env python3
"""Wikipedia's ride-model articles, for their tables of installations
(Carter, 2026-12-10: "promote through more sources as much as possible").
An article like Boomerang, SLC, Jet Star or Zyklon often lists every unit
built, with park, years and, for travelling ones, the showman: the small-park
and fair rides the infobox pulls never reach.

Starts from English Wikipedia's "Category:Roller coaster models" (and its
subcategories, one level), follows that category's interlanguage links to the
same category in LANGS, and saves the wikitext of every article in them that
holds a table. Parsing is done later, locally, so a change of mind costs no
re-pull.

Writes tools/open-data/wikipedia/model-tables.jsonl: {lang, title, qid, text}.
One request at a time, a descriptive User-Agent with no personal details;
stops at the first 403/429. Never RCDB."""
import json, sys, time, urllib.error, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
OUT = 'tools/open-data/wikipedia/model-tables.jsonl'
ROOT = 'Category:Roller coaster models'
LANGS = sys.argv[1:] or ['en', 'de', 'fr', 'nl', 'es', 'it', 'pt', 'pl', 'sv']


def get(lang, params):
    url = 'https://%s.wikipedia.org/w/api.php?' % lang + urllib.parse.urlencode(
        dict(params, format='json', formatversion='2', maxlag='5'))
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                j = json.load(r)
            if (j.get('error') or {}).get('code') == 'maxlag':
                raise RuntimeError('maxlag')
            return j
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                print('refused', lang, e.code, file=sys.stderr, flush=True)
                return None
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
        except Exception as e:
            print('retry', attempt + 1, e, file=sys.stderr, flush=True)
        time.sleep(5 * (attempt + 1))
    return None


def members(lang, cat, ns):
    out, cont = [], {}
    while True:
        j = get(lang, dict(action='query', list='categorymembers', cmtitle=cat, cmtype=ns, cmlimit='500', **cont))
        if not j:
            return out
        out += [m['title'] for m in j.get('query', {}).get('categorymembers', [])]
        if 'continue' not in j:
            return out
        cont = {'cmcontinue': j['continue']['cmcontinue']}
        time.sleep(1)


# The root category's name in each language.
roots = {'en': ROOT}
j = get('en', dict(action='query', titles=ROOT, prop='langlinks', lllimit='max'))
for p in (j or {}).get('query', {}).get('pages', []):
    for l in p.get('langlinks', []):
        if l['lang'] in LANGS:
            roots[l['lang']] = l['title']
print('roots', roots, file=sys.stderr, flush=True)

n = 0
with open(OUT, 'w') as f:
    for lang in LANGS:
        if lang not in roots:
            continue
        cats = [roots[lang]] + members(lang, roots[lang], 'subcat')
        pages = []
        for c in cats:
            pages += [t for t in members(lang, c, 'page') if t not in pages]
            time.sleep(1)
        print(lang, len(cats), 'categories', len(pages), 'articles', file=sys.stderr, flush=True)
        for i in range(0, len(pages), 20):
            j = get(lang, dict(action='query', titles='|'.join(pages[i:i + 20]), prop='revisions|pageprops',
                               rvprop='content', rvslots='main', ppprop='wikibase_item'))
            for p in (j or {}).get('query', {}).get('pages', []):
                revs = p.get('revisions') or []
                text = revs[0]['slots']['main']['content'] if revs else ''
                if '{|' not in text:
                    continue
                f.write(json.dumps({'lang': lang, 'title': p['title'],
                                    'qid': (p.get('pageprops') or {}).get('wikibase_item'), 'text': text},
                                   ensure_ascii=False) + '\n')
                n += 1
            time.sleep(1)
print('wrote', n, 'articles with tables', file=sys.stderr)
