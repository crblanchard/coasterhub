#!/usr/bin/env python3
"""Wikipedia's ride-model articles, for their tables of installations
(Carter, 2026-12-10: "promote through more sources as much as possible").
An article like Boomerang, SLC, Jet Star or Zyklon often lists every unit
built, with park, years and, for travelling ones, the showman: the small-park
and fair rides the infobox pulls never reach.

Finds list and model articles by search in each of LANGS (SEARCH) and saves the wikitext of every article in them that
holds a table. Parsing is done later, locally, so a change of mind costs no
re-pull.

Writes tools/open-data/wikipedia/model-tables.jsonl: {lang, title, qid, text}.
One request at a time, a descriptive User-Agent with no personal details;
stops at the first 403/429. Never RCDB."""
import json, sys, time, urllib.error, urllib.parse, urllib.request

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
OUT = 'tools/open-data/wikipedia/model-tables.jsonl'
LANGS = sys.argv[1:] or ['en', 'de', 'fr', 'nl', 'es', 'it', 'pt', 'pl', 'sv', 'cs', 'da', 'fi', 'no', 'hu', 'tr', 'ca', 'id']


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


# English has no single models category; the tables live in list articles
# ("List of Vekoma roller coasters") and model articles. Found by search.
SEARCH = {
    'en': ['intitle:"list of" intitle:"roller coasters"', 'intitle:"list of" intitle:rides insource:wikitable',
           '"roller coaster model" insource:wikitable', 'intitle:"roller coaster" "installations" insource:wikitable'],
    'de': ['intitle:Liste intitle:Achterbahnen', 'Achterbahnmodell insource:wikitable', 'Achterbahn Modell Standorte insource:wikitable'],
    'fr': ['intitle:Liste intitle:"montagnes russes"', '"modèle de montagnes russes" insource:wikitable'],
    'nl': ['intitle:Lijst intitle:achtbanen', 'achtbaanmodel insource:wikitable'],
    # Spanish, Italian and Polish searched wider (Carter, 2026-12-20: "line up
    # three more"): their first queries found one article each.
    'es': ['intitle:"montañas rusas" intitle:Anexo', '"modelo de montaña rusa" insource:wikitable',
           '"montaña rusa" insource:wikitable parque apertura', 'intitle:"montaña rusa" insource:wikitable',
           'Vekoma "montaña rusa" insource:wikitable', 'intitle:"parque de atracciones" "montaña rusa" insource:wikitable'],
    'it': ['intitle:"montagne russe" intitle:Lista', '"modello di montagne russe" insource:wikitable',
           '"montagne russe" insource:wikitable parco apertura', 'intitle:"montagne russe" insource:wikitable',
           'Vekoma "montagne russe" insource:wikitable', 'intitle:"parco divertimenti" "montagne russe" insource:wikitable'],
    'pt': ['intitle:"montanhas-russas" intitle:Lista'],
    'pl': ['intitle:"kolejek górskich" intitle:Lista', '"kolejka górska" insource:wikitable park otwarcie',
           'intitle:"kolejka górska" insource:wikitable', 'Vekoma "kolejka górska" insource:wikitable',
           'intitle:"park rozrywki" "kolejka górska" insource:wikitable', 'rollercoaster insource:wikitable park'],
    'sv': ['intitle:Lista intitle:berg-och-dalbanor'],
}
# Ten more (Carter, 2026-12-20: "do the next 10 best wikipedias"): the
# Latin-script ones with the most coaster coverage. Each searched for its word
# for a coaster in a table, in a title, and beside Vekoma.
MORE_WORDS = {'sv': 'berg-och-dalbana', 'pt': 'montanha-russa', 'cs': 'horská dráha', 'da': 'rutsjebane', 'fi': 'vuoristorata',
              'no': 'berg-og-dal-bane', 'hu': 'hullámvasút', 'tr': 'hız treni', 'ca': 'muntanya russa', 'id': 'roller coaster'}
for _l, _w in MORE_WORDS.items():
    SEARCH.setdefault(_l, [])
    SEARCH[_l] += ['intitle:"%s" insource:wikitable' % _w, '"%s" Vekoma insource:wikitable' % _w,
                   '"%s" insource:wikitable park' % _w, '"%s" insource:wikitable' % _w]


def search(lang, q):
    j = get(lang, dict(action='query', list='search', srsearch=q, srnamespace='0', srlimit='100'))
    return [m['title'] for m in (j or {}).get('query', {}).get('search', [])]


n = 0
with open(OUT, 'w') as f:
    for lang in LANGS:
        pages = []
        for q in SEARCH.get(lang, []):
            pages += [t for t in search(lang, q) if t not in pages]
            time.sleep(1)
        print(lang, len(pages), 'articles', file=sys.stderr, flush=True)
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
