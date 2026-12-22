#!/usr/bin/env python3
"""Match Coasterpedia (CC BY-SA 4.0) and OpenStreetMap (ODbL) coasters to ours,
the way match-wikidata.py does for Wikidata, and write
tools/open-data/sources-matches.json:

  items    every record from each source (matched or not): source, ref, name,
           park, lat, lon, and ALL its raw fields (infobox parameters / OSM tags)
  matches  [{source, ref, coaster_id, method, status}]  status 'linked' or
           'ambiguous' (kept for review, not linked)
  facts    [{coaster_id, source, ref, field, value, prec}]  in our units
           (ft, mph, seconds, YYYY[-MM[-DD]]), from linked records only

Matching: the names agree (squashed, racing sides share a record, "(Old)" and
a year stay distinct) AND the park agrees (its name or a former name, either
way contained) or the record's coordinates are within 3 km of our park.
Nothing is dropped for looking wrong (Carter, 2026-11-18). No RCDB identifier
is read or stored. Run from the repo root after the pulls."""
import collections, datetime, json, math, os, re, sys, unicodedata

def sq(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'^the\s+', '', s).replace('&', 'and')
    return re.sub(r'[^a-z0-9]', '', s)

def base(n):
    m = re.match(r'^(.*?)\s*\(([^)]*)\)\s*$', n or '')
    if not m or re.match(r'^(old|new|\d{4})$', m.group(2).strip(), re.I): return n or ''
    return m.group(1)

def km(a, b, c, d):
    r = math.pi / 180
    return 6371 * math.acos(max(-1, min(1, math.sin(a*r)*math.sin(c*r) + math.cos(a*r)*math.cos(c*r)*math.cos((b-d)*r))))

def num(v):
    m = re.search(r'-?\d[\d,]*(?:\.\d+)?', str(v or ''))
    return float(m.group(0).replace(',', '')) if m else None

MONTHS = {m: i + 1 for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july',
          'august', 'september', 'october', 'november', 'december'])}
# German Wikipedia writes "18. Juni 2001".
MONTHS.update({m: i + 1 for i, m in enumerate(['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli',
               'august', 'september', 'oktober', 'november', 'dezember'])})
MONTHS['jänner'] = 1
def date(v):
    """'March 26, 1994' / '19 March 2005' / 'May 1998' / '2017' / '2017-05-03' -> (value, prec)."""
    v = (v or '').strip()
    # An ISO date, with a real month: "1948-1949" is a span, not month 19.
    m = re.match(r'^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?(?!\d)', v)
    if m: return (m.group(0), 'day' if m.group(3) else 'month')
    if re.match(r'^\d{4}\s*[-–]\s*\d{2,4}$', v): return (v[:4], 'year')
    t = re.sub(r'[,.]', ' ', v.lower()).split()
    mon = next((MONTHS[w] for w in t if w in MONTHS), None)
    yr = next((w for w in t if re.fullmatch(r'(18|19|20)\d\d', w)), None)
    if not yr: return None
    day = next((w for w in t if re.fullmatch(r'\d{1,2}', w) and 1 <= int(w) <= 31), None)
    if mon and day: return ('%s-%02d-%02d' % (yr, mon, int(day)), 'day')
    if mon: return ('%s-%02d' % (yr, mon), 'month')
    return (yr, 'year')

def secs(v):
    v = (v or '').strip().lower()
    m = re.match(r'^(\d+):(\d\d)', v)
    if m: return int(m.group(1)) * 60 + int(m.group(2))
    mm = re.search(r'(\d+(?:\.\d+)?)\s*(?:min|minutes?)', v); ss = re.search(r'(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)\b', v)
    if mm or ss: return int(round((float(mm.group(1)) * 60 if mm else 0) + (float(ss.group(1)) if ss else 0)))
    n = num(v)
    return int(round(n)) if n is not None else None

data = json.load(open('coasters.json')); coasters = data['coasters']
parks = json.load(open('parks.json'))
alias_by_c = collections.defaultdict(list)
for a in data.get('aliases', []): alias_by_c[a['c']].append(a['n'])
palias = collections.defaultdict(list)
for a in data.get('parkAliases', []): palias[a['p']].append(a['n'])
freq = collections.Counter(c['manu'] for c in coasters if c.get('manu'))
ours = sorted(freq, key=lambda m: (-len(sq(m)), -freq[m]))
def maker(v):
    # "Unknown" is no maker (Carter, 2026-12-10): offer nothing.
    # Nor is "?", "unbekannt" or "Eigenbau" (2026-12-22: nine rides showed "?").
    if re.match(r'\s*((unknown|unbekannt|inconnu|onbekend|nieznan\w*|eigenbau|n/?a)\b|[?–-]+\s*$)', str(v or ''), re.I): return None
    s = sq(v)
    for m in ours:
        if sq(m) and (sq(m) in s or (len(s) > 4 and s in sq(m))): return m
    return v

# ---- the records ---------------------------------------------------------
items = []   # {source, ref, name, names, park, parks, lat, lon, raw, facts}

def cp_items():
    p = 'tools/open-data/coasterpedia/infoboxes.jsonl'
    if not os.path.exists(p): return
    for line in open(p):
        r = json.loads(line)
        # A broken infobox (an unclosed [[) can leave a whole block in one key.
        b = {k: re.sub(r'\s+', ' ', v) for k, v in r['params'].items() if re.fullmatch(r'[a-z0-9_/ .-]+', k) and 'rcdb' not in k and 'rcdb' not in v.lower()}
        title = r['title']
        name = b.get('name') or re.sub(r'\s*\([^)]*\)$', '', title)
        metric = (b.get('units') or 'metric').lower() != 'imperial'
        f = {}
        ft = lambda v: None if v is None else round(v * 3.28084, 1) if metric else v
        mph = lambda v: None if v is None else round(v * 0.621371, 1) if metric else v
        if num(b.get('height')) is not None: f['h'] = ft(num(b['height']))
        if num(b.get('length')) is not None: f['l'] = ft(num(b['length']))
        if num(b.get('speed')) is not None: f['s'] = mph(num(b['speed']))
        if b.get('inversions') and num(b['inversions']) is not None: f['inv'] = int(num(b['inversions']))
        if b.get('duration') and secs(b['duration']): f['dur'] = secs(b['duration'])
        for k in ('opened', 'closed'):
            d = date(b.get(k))
            if d: f[k] = d
        if b.get('manufacturer') and maker(b['manufacturer']): f['manu'] = maker(b['manufacturer'])
        prod = ' '.join(x for x in (b.get('product'), b.get('product_variant')) if x)
        if prod: f['model'] = prod
        mat = (b.get('track_material') or '').lower()
        if 'wood' in mat and 'steel' not in mat: f['type'] = 'Wood'
        elif 'steel' in mat or 'hybrid' in mat: f['type'] = 'Steel'
        names = [name, title, re.sub(r'\s*\([^)]*\)$', '', title)] + [b[k] for k in b if re.fullmatch(r'name\d', k)]
        items.append(dict(source='coasterpedia', ref=title, name=name, park=b.get('park'),
                          names={sq(n) for n in names if n}, parks={sq(b.get('park') or '')} - {''},
                          lat=num(b.get('coord_lat')), lon=num(b.get('coord_long')), raw=b, facts=f))

def cp_park_rows():
    """Coasterpedia park pages' coaster tables (coasterpedia-parks-pull.py):
    each row that points at no coaster page becomes a record of its own, so a
    ride with no page — Tobu Zoo's Diggy & Daggy's Tram Coaster (Carter,
    2026-11-30) — still reaches matching and the review. ref is "<park page>#<name>".
    A row whose page was pulled already, or that repeats a page record's name
    at the same park, is skipped: the page carries more."""
    p = 'tools/open-data/coasterpedia/parks.jsonl'
    if not os.path.exists(p): return
    # A linked page counts only when it is about THIS park: a row whose page is
    # the ride at its next home (Chimelong Paradise's Half Pipe -> "Unknown
    # (Baghdad Island)", Carter 2026-11-30) is still this park's own record.
    pages = {}
    for i in items:
        if i['source'] == 'coasterpedia': pages[i['ref'].lower()] = i['parks']
    seen = {(n, pk) for i in items if i['source'] == 'coasterpedia' for n in i['names'] for pk in i['parks']}
    for line in open(p):
        r = json.loads(line)
        b = {k: v for k, v in r['params'].items() if 'rcdb' not in k and 'rcdb' not in v.lower()}
        park = b.get('name') or b.get('name1') or r['title']
        pnames = {sq(park), sq(r['title']), sq(re.sub(r'\s*\([^)]*\)$', '', r['title']))} - {''}
        lat, lon = num(b.get('coord_lat')), num(b.get('coord_long'))
        taken = set()
        for x in r['rows']:
            name = x.get('name')
            lk = (x.get('link') or '').lower()
            if not name: continue
            if lk in pages and (not pages[lk] or pages[lk] & pnames or any(p in q or q in p for p in pnames for q in pages[lk] if len(p) > 5 and len(q) > 5)): continue
            names = {sq(name), sq(re.sub(r'\s*\([^)]*\)$', '', x.get('link') or ''))} - {''}
            if any((n, pk) in seen for n in names for pk in pnames): continue
            ref = r['title'] + '#' + name
            while ref in taken: ref += '#'
            taken.add(ref)
            sec = (x.get('section') or '').lower()
            past = re.search(r'past|defunct|former|closed|removed|demolish', sec)
            soon = re.search(r'upcoming|future|construction|coming|planned', sec)
            status = x.get('status') or ('Closed' if past else 'Under construction' if soon else 'Operating')
            f = {}
            for k, fld in (('opened', 'opened'), ('opening', 'opened'), ('closed', 'closed')):
                d = date(x.get(k))
                if d and fld not in f: f[fld] = d
            mk = x.get('manufacturer') or x.get('manufacturers') or x.get('manufacturer/ builder')
            if mk and maker(mk): f['manu'] = maker(mk)
            if re.search(r'wood', x.get('type') or '', re.I): f['type'] = 'Wood'
            raw = dict(x, park=park, location=b.get('location'), country=b.get('country'), state=b.get('state'),
                       status=status, source_table=r['title'])
            raw.pop('link', None)
            # The ride's page at its other home, kept so a relocation can be
            # linked (open_raw k='page'; Carter, 2026-11-30: "check for relocations").
            if lk in pages: raw['page'] = x.get('link')
            items.append(dict(source='coasterpedia', ref=ref, name=name, park=park, names=names, parks=pnames,
                              lat=lat, lon=lon, raw=raw, facts=f))

def osm_items():
    p = 'tools/open-data/osm/coasters.json'
    if not os.path.exists(p): return
    mine = []
    for e in json.load(open(p))['elements']:
        t = {k: re.sub(r'\s+', ' ', v) for k, v in e.get('tags', {}).items() if 'rcdb' not in k.lower() and 'rcdb' not in v.lower()}
        name = t.get('name:en') or t.get('name')
        if not name: continue
        def length(v):
            n = num(v)
            if n is None: return None
            return round(n, 1) if re.search(r"ft|'", str(v)) else round(n * 3.28084, 1)
        f = {}
        for k, fld in (('height', 'h'), ('length', 'l')):
            if t.get(k) and length(t[k]) is not None: f[fld] = length(t[k])
        for k in ('maxspeed', 'speed', 'roller_coaster:max_speed'):
            if t.get(k) and num(t[k]) is not None:
                f['s'] = round(num(t[k]), 1) if 'mph' in t[k] else round(num(t[k]) * 0.621371, 1); break
        for k in ('inversions', 'roller_coaster:inversions'):
            if t.get(k) and num(t[k]) is not None: f['inv'] = int(num(t[k])); break
        if t.get('start_date') and date(t['start_date']): f['opened'] = date(t['start_date'])
        if t.get('end_date') and date(t['end_date']): f['closed'] = date(t['end_date'])
        if t.get('manufacturer') and maker(t['manufacturer']): f['manu'] = maker(t['manufacturer'])
        if t.get('model'): f['model'] = t['model']
        mat = (t.get('material') or t.get('roller_coaster:material') or '').lower()
        if 'wood' in mat: f['type'] = 'Wood'
        elif 'steel' in mat or 'metal' in mat: f['type'] = 'Steel'
        names = [name] + [t[k] for k in t if k.startswith(('name', 'old_name', 'alt_name')) and ':' not in k[4:] or k in ('name:en', 'old_name', 'alt_name')]
        mine.append(dict(source='osm', ref='%s/%d' % (e['type'], e['id']), name=name, park=None,
                         names={sq(n) for n in names if n}, parks=set(),
                         lat=e.get('lat'), lon=e.get('lon'), raw=t, facts=f))
    # One ride is often many OSM pieces (each stretch of track, bridge and
    # tunnel its own way, all carrying the ride's name), and only the first
    # piece found was linked, so a height or opening date tagged on another
    # piece was never read. Pieces with the same name within 1.5 km are one
    # record (2026-12-10, when the alpine coasters came in: one alpine coaster
    # is 5-20 ways). The record kept is the one with the most tags, and it
    # takes the others' tags and facts where it has none. A piece
    # already decided on /open-review stays a record of its own, so a decision
    # keeps meaning exactly what it meant (two were made on one piece of a
    # ride whose other pieces match another coaster: Demon, Wild Mouse).
    decided = {r['ref'] for r in (json.load(open('tools/open-data/reviews.json')) if os.path.exists('tools/open-data/reviews.json') else []) if r.get('source') == 'osm'}
    groups, alone = [], []
    for it in sorted(mine, key=lambda i: (-len(i['raw']), i['ref'])):
        if it['ref'] in decided: alone.append(it); continue
        g = next((g for g in groups if sq(g[0]['name']) == sq(it['name']) and sq(it['name'])
                  and None not in (g[0]['lat'], it['lat']) and km(g[0]['lat'], g[0]['lon'], it['lat'], it['lon']) <= 1.5), None)
        if g: g.append(it)
        else: groups.append([it])
    for g in groups:
        keep = g[0]
        for o in g[1:]:
            keep['names'] |= o['names']
            for k, v in o['raw'].items(): keep['raw'].setdefault(k, v)
            for k, v in o['facts'].items(): keep['facts'].setdefault(k, v)
        items.append(keep)
    # After the merged records: the matcher takes the first record it meets,
    # and a decided piece found first would steal a coaster from the merged
    # ride (and then lose it to the decision).
    items.extend(alone)

def wiki_items():
    """English and German Wikipedia infoboxes (2026-11-19): sources 'enwiki'
    and 'dewiki', ref = the article title."""
    def dnum(v):
        # German numbers (only German infoboxes come through here): the comma is
        # the decimal point and a point before three digits groups thousands
        # ("1.026,7" = 1026.7). The old rule skipped any value with a point in it,
        # so "je. 1026,7" (each side of Racer 75) read as 10267 m, ten times too
        # long; Lightning Racer the same (2026-11-21, fixed by hand in 209/214).
        v = str(v or '')
        v = re.sub(r'(?<=\d)\.(?=\d{3}(?!\d))', '', v)
        v = re.sub(r'(?<=\d),(?=\d)', '.', v)
        return num(v)
    for lang, src in (('en', 'enwiki'), ('de', 'dewiki')):
        p = 'tools/open-data/wikipedia/%s.jsonl' % lang
        if not os.path.exists(p): continue
        for line in open(p):
            r = json.loads(line)
            b = {k: re.sub(r'\s+', ' ', v) for k, v in r['params'].items() if 'rcdb' not in k and 'rcdb' not in v.lower()}
            title = r['title']
            f = {}
            if lang == 'en':
                name = b.get('name') or re.sub(r'\s*\([^)]*\)$', '', title)
                park = b.get('location')
                def metric(base, factor):
                    for k, conv in ((base + '_ft', 1), (base + '_mph', 1), (base + '_m', factor), (base + '_kmh', 0.621371), (base + '_km/h', 0.621371)):
                        if num(b.get(k)) is not None: return round(num(b[k]) * conv, 1)
                    return None
                for k, fld in (('height', 'h'), ('length', 'l')):
                    v = metric(k, 3.28084)
                    if v is not None: f[fld] = v
                v = metric('speed', 1)
                if v is not None: f['s'] = v
                if num(b.get('inversions')) is not None: f['inv'] = int(num(b['inversions']))
                if b.get('duration') and secs(b['duration']): f['dur'] = secs(b['duration'])
                for k, fld in (('opened', 'opened'), ('closed', 'closed'), ('closing_date', 'closed')):
                    d = date(b.get(k))
                    if d and fld not in f: f[fld] = d
                if b.get('manufacturer') and maker(b['manufacturer']): f['manu'] = maker(b['manufacturer'])
                if b.get('model'): f['model'] = b['model']
                t = (b.get('type') or '').lower()
            else:
                name = b.get('name') or re.sub(r'\s*\([^)]*\)$', '', title)
                park = b.get('freizeitpark') or b.get('park')
                for k, fld, conv in (('höhe', 'h', 3.28084), ('länge', 'l', 3.28084), ('geschwindigkeit', 's', 0.621371)):
                    if dnum(b.get(k)) is not None: f[fld] = round(dnum(b[k]) * conv, 1)
                if dnum(b.get('inversionen')) is not None: f['inv'] = int(dnum(b['inversionen']))
                if b.get('fahrzeit') and secs(b['fahrzeit']): f['dur'] = secs(b['fahrzeit'])
                for k, fld in (('eröffnung', 'opened'), ('schließung', 'closed'), ('schliessung', 'closed')):
                    d = date(b.get(k))
                    if d and fld not in f: f[fld] = d
                if b.get('hersteller') and maker(b['hersteller']): f['manu'] = maker(b['hersteller'])
                if b.get('modell'): f['model'] = b['modell']
                t = (b.get('typ') or '').lower().replace('stahl', 'steel').replace('holz', 'wood')
            if 'wood' in t and 'steel' not in t: f['type'] = 'Wood'
            elif 'steel' in t or 'hybrid' in t: f['type'] = 'Steel'
            names = [name, title, re.sub(r'\s*\([^)]*\)$', '', title)] + [x.strip() for x in re.split(r'[;,]', b.get('previousnames', '')) if x.strip()]
            names = [re.sub(r'\s*\(\d{4}.*\)$', '', n) for n in names]
            items.append(dict(source=src, ref=title, name=name, park=park,
                              names={sq(n) for n in names if n}, parks={sq(park or '')} - {''},
                              lat=None, lon=None, raw=b, facts=f))

MONTHS.update({m: i + 1 for i, m in enumerate(['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
               'août', 'septembre', 'octobre', 'novembre', 'décembre'])})
MONTHS.update({m: i + 1 for i, m in enumerate(['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
               'augustus', 'september', 'oktober', 'november', 'december'])})
MONTHS.update({m: i + 1 for i, m in enumerate(['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca',
               'sierpnia', 'września', 'października', 'listopada', 'grudnia'])})
MONTHS.update({m: i + 1 for i, m in enumerate(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
               'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])})
MONTHS.update({m: i + 1 for i, m in enumerate(['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio',
               'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'])})

# More Wikipedias (Carter, 2026-12-10): French, Dutch, Polish, Japanese (and
# Italian, Spanish, Swedish, Chinese when their pull finds an infobox). Each
# field under its name in that language. Values are metric unless they say ft
# or mph. A maker only when it is one the site already uses (a raw Japanese
# maker string is no use), and no model (each wiki names them its own way).
WIKI_MORE = {
    'fr': dict(name=['nom'], park=['lieu', 'parc'], h=['hauteur'], l=['longueur'], s=['vitesse'], inv=['inversion', 'inversions'],
               dur=['durée'], opened=['ouverture', 'date d\'ouverture'], closed=['fermeture', 'date de fermeture'],
               manu=['constructeur'], type=['structure', 'type'], prev=['ancien nom']),
    'nl': dict(name=['naam'], park=['locatie', 'park'], h=['hoogte'], l=['lengte'], s=['snelheid'], inv=['inversies'],
               dur=['duur', 'rittijd'], opened=['opening', 'opend'], closed=['sluiting'], manu=['bouwer', 'fabrikant'],
               type=['type'], prev=['vorigenaam']),
    'pl': dict(name=['nazwa kolejki', 'nazwa'], park=['nazwa parku', 'park'], h=['wysokość'], l=['długość'], s=['prędkość'],
               inv=['liczba inwersji', 'inwersje'], dur=['czas przejazdu'], opened=['data otwarcia'], closed=['data zamknięcia'],
               manu=['producent'], type=['typ'], prev=[]),
    'ja': dict(name=['name'], park=['location'], h=['height_m', 'height_ft'], l=['length_m', 'length_ft'], s=['speed_km/h', 'speed_mph'],
               inv=['inversions'], dur=['duration'], opened=['opened'], closed=['closed'], manu=['manufacturer'], type=['type'], prev=[]),
    'it': dict(name=['nome'], park=['parco', 'luogo'], h=['altezza'], l=['lunghezza'], s=['velocità max', 'velocità'], inv=['inversioni'],
               dur=['durata'], opened=['anno apertura', 'apertura'], closed=['anno chiusura', 'chiusura'], manu=['costruttore'],
               type=['tipo tracciato', 'tipo montagne russe'], prev=[]),
    'es': dict(name=['nombre'], park=['parque', 'ubicación'], h=['altura'], l=['longitud'], s=['velocidad'], inv=['inversiones'],
               dur=['duración'], opened=['fecha_apertura', 'año de apertura'], closed=['fecha_clausura'], manu=['fabricante'], type=['tipo'], prev=[]),
    'fi': dict(name=['nimi'], park=['sijainti'], h=['korkeus'], l=['pituus'], s=['nopeus'], inv=[],
               dur=['kesto'], opened=['käytössä'], closed=[], manu=['valmistaja'], type=['rakenne'], prev=['edeltäjä']),
    'pt': dict(name=['nome'], park=['local'], h=['altura'], l=['comprimento', 'extensão'], s=['velocidade'], inv=['inversões'],
               dur=['duração'], opened=['inauguração'], closed=[], manu=['fabricante'], type=['tipo'], prev=['nome_alternativo']),
    'ko': dict(name=['원어명칭', '명칭', '이름'], park=['위치'], h=['최고높이', '최고 높이', '높이'], l=['트랙길이', '트랙 길이'], s=['최고속력'],
               inv=[], dur=['탑승시간'], opened=['개업일', '개업', '개장'], closed=['철거'], manu=['건설사'], type=['재질'], prev=[]),
    'sv': dict(name=['namn'], park=['park', 'plats'], h=['höjd'], l=['längd'], s=['hastighet'], inv=['inversioner'],
               dur=['åktid', 'tid'], opened=['öppnad', 'invigd'], closed=['stängd'], manu=['tillverkare'], type=['typ'], prev=[]),
    'zh': dict(name=['name'], park=['location'], h=['height_m', 'height_ft'], l=['length_m', 'length_ft'], s=['speed_km/h', 'speed_mph'],
               inv=['inversions'], dur=['duration'], opened=['opened'], closed=['closed'], manu=['manufacturer'], type=['type'], prev=[]),
}
# Our coaster for each Wikidata item (match-wikidata.py), so a Japanese or
# Chinese article reaches its ride without its name being read.
try:
    QID2C = {v['qid']: int(k) for k, v in json.load(open('tools/open-data/wikidata-matches.json'))['matches'].items() if v.get('qid')}
except Exception:
    QID2C = {}

def wiki_more_items():
    def enum(v):
        # Comma decimals, point or space thousands ("1.026,7", "1 200", "45,1").
        v = str(v or '').replace('\xa0', ' ')
        # Two tracks or a list ("2 × 810 m", "1&2: ; 3: 852.8") is no one number.
        if re.search(r'[×&;]|\d\s*x\s*\d', v): return None
        if re.search(r'\d,\d{3}(?!\d)', v) and not re.search(r'\d,\d{1,2}(?!\d)', v):
            v = re.sub(r'(?<=\d),(?=\d{3}(?!\d))', '', v)   # "1,644 m", "13,943.6": English thousands
        v = re.sub(r'(?<=\d)[ .](?=\d{3}(?!\d))', '', v) if not re.search(r'\d\.\d{1,2}(?!\d)', v) else v
        v = re.sub(r'(?<=\d),(?=\d)', '.', v)
        return num(v)
    def edate(v):
        v = str(v or '')
        m = re.search(r'((?:18|19|20)\d\d)\s*[年년](?:\s*(\d{1,2})\s*[月월])?(?:\s*(\d{1,2})\s*[日일])?', v)
        if m:
            if m.group(3): return ('%s-%02d-%02d' % (m.group(1), int(m.group(2)), int(m.group(3))), 'day')
            if m.group(2): return ('%s-%02d' % (m.group(1), int(m.group(2))), 'month')
            return (m.group(1), 'year')
        v = re.sub(r'\s*[–-]\s*$', '', v)   # "2001–" (still running)
        return date(re.sub(r'\b1er\b', '1', v, flags=re.I))
    def esecs(v):
        v = str(v or '').lower()
        m = re.search(r'(?<![\d:])(\d{1,2}):(\d\d)(?![\d:])', v)   # "2:45 min" is 2 m 45 s
        if m: return int(m.group(1)) * 60 + int(m.group(2))
        mm = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:min|minuten|minutes?|minut|minuti|minutos|分)', v)
        ss = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:s|sec|seconden|secondes?|sekund\w*|secondi|segundos|秒)\b', v) or re.search(r'(\d+)\s*秒', v)
        if mm or ss:
            return int(round((float(mm.group(1).replace(',', '.')) * 60 if mm else 0) + (float(ss.group(1).replace(',', '.')) if ss else 0)))
        m = re.match(r'^\s*(\d+)\s*(?:m|′|\')\s*(\d{1,2})\s*(?:s|″|")?', v) or re.match(r'^\s*(\d+):(\d\d)', v)
        if m: return int(m.group(1)) * 60 + int(m.group(2))
        m = re.match(r'^\W*(\d{2,3})\s*$', v)   # a bare number is seconds ("∼140")
        return int(m.group(1)) if m and 10 <= int(m.group(1)) <= 600 else None
    def ours_maker(v):
        s = sq(v)
        for m in ours:
            if sq(m) and len(sq(m)) >= 3 and sq(m) in s: return m
        return None
    for lang, K in WIKI_MORE.items():
        p = 'tools/open-data/wikipedia/%s.jsonl' % lang
        if not os.path.exists(p): continue
        src = lang + 'wiki'
        for line in open(p):
            r = json.loads(line)
            b = {k: re.sub(r'\s+', ' ', v) for k, v in r['params'].items() if 'rcdb' not in k and 'rcdb' not in v.lower()}
            first = lambda keys: next((b[k] for k in keys if b.get(k)), None)
            title = r['title']
            name = first(K['name']) or re.sub(r'\s*\([^)]*\)$', '', title)
            park = first(K['park'])
            f = {}
            for fld, conv_m, imp in (('h', 3.28084, r'\bft\b|feet|foot'), ('l', 3.28084, r'\bft\b|feet|foot'), ('s', 0.621371, r'mph|mile')):
                for k in K[fld]:
                    v = b.get(k)
                    n = enum(v)
                    if n is None or n <= 0: continue
                    # a "_ft"/"_mph" key, or a value whose FIRST unit says so, is
                    # imperial already ("56 m (183.8 ft)" is metres)
                    u = re.search(r'\d\s*(km/h|kmh|m\b|meter|metre|mètre|metr|ft\b|feet|foot|mph|mile)', v, re.I)
                    imperial = k.endswith(('_ft', '_mph')) or bool(u and re.match(imp, u.group(1), re.I))
                    f[fld] = round(n if imperial else n * conv_m, 1)
                    break
            v = first(K['inv'])
            if enum(v) is not None and enum(v) < 20: f['inv'] = int(enum(v))
            v = first(K['dur'])
            if v and esecs(v): f['dur'] = esecs(v)
            for fld in ('opened', 'closed'):
                d = edate(first(K[fld]))
                if d: f[fld] = d
            mk = first(K['manu'])
            if mk and ours_maker(mk): f['manu'] = ours_maker(mk)
            t = (first(K['type']) or '').lower()
            STEEL = r'métal|acier|staal|stal|steel|acciaio|acero|aço|teräs|강철|철제|鋼|钢'
            if re.search(r'bois|hout|drewn|wood|legno|madera|madeira|trä|puu|목재|木', t) and not re.search(STEEL, t): f['type'] = 'Wood'
            elif re.search(STEEL, t): f['type'] = 'Steel'
            names = [name, title, re.sub(r'\s*\([^)]*\)$', '', title)] + [x.strip() for x in re.split(r'[;,]', first(K['prev']) or '') if x.strip()]
            names = [re.sub(r'\s*\(\d{4}.*\)$', '', n) for n in names]
            items.append(dict(source=src, ref=title, name=name, park=park, qid=r.get('qid'),
                              names={sq(n) for n in names if n} - {''}, parks={sq(park or '')} - {''},
                              lat=None, lon=None, raw=b, facts=f))

# German Wikipedia's model and maker articles (Carter, 2026-12-20: "1 please",
# the other-language Wikipedias as a source of new coasters). Their infoboxes
# came in on 2026-11-19; their "Standorte" / "Auslieferungen" tables, one row
# per unit built, were pulled on 2026-12-10 (model-tables-pull.py) and never
# read until now. They reach the small-park and fair rides the infobox pulls
# miss. Each row is a 'dewiki' record, ref "<article>#<ride>#<park>"
# (sources-review links the article), with no coordinates: it lands on
# /sources/review as a new coaster at a park we have, or under a new park,
# where Carter ticks what goes up. A row whose ride has its own German article
# is that article's record already and is skipped; rides listed in two
# articles (a model page and its maker's) are one record.
DE_COUNTRY = {
    'usa': 'United States', 'vereinigtestaaten': 'United States', 'deu': 'Germany', 'deutschland': 'Germany',
    'gbr': 'United Kingdom', 'uk': 'United Kingdom', 'vereinigtesknigreich': 'United Kingdom', 'grobritannien': 'United Kingdom',
    'england': 'United Kingdom', 'china': 'China', 'chn': 'China', 'volksrepublikchina': 'China', 'japan': 'Japan', 'jpn': 'Japan',
    'frankreich': 'France', 'fra': 'France', 'italien': 'Italy', 'ita': 'Italy', 'bra': 'Brazil', 'brasilien': 'Brazil',
    'dnemark': 'Denmark', 'dnk': 'Denmark', 'can': 'Canada', 'kanada': 'Canada', 'australien': 'Australia', 'aus': 'Australia',
    'niederlande': 'Netherlands', 'nld': 'Netherlands', 'trkei': 'Turkey', 'tur': 'Turkey', 'indonesien': 'Indonesia', 'idn': 'Indonesia',
    'polen': 'Poland', 'pol': 'Poland', 'vietnam': 'Vietnam', 'vnm': 'Vietnam', 'belgien': 'Belgium', 'bel': 'Belgium',
    'swe': 'Sweden', 'schweden': 'Sweden', 'spanien': 'Spain', 'esp': 'Spain', 'mex': 'Mexico', 'mexiko': 'Mexico',
    'sdkorea': 'South Korea', 'kor': 'South Korea', 'russland': 'Russia', 'rus': 'Russia', 'finnland': 'Finland', 'fin': 'Finland',
    'sterreich': 'Austria', 'aut': 'Austria', 'arg': 'Argentina', 'argentinien': 'Argentina', 'saudiarabien': 'Saudi Arabia', 'sau': 'Saudi Arabia',
    'phl': 'Philippines', 'philippinen': 'Philippines', 'taiwan': 'Taiwan', 'twn': 'Taiwan',
    'vereinigtearabischeemirate': 'United Arab Emirates', 'are': 'United Arab Emirates', 'uae': 'United Arab Emirates',
    'indien': 'India', 'ind': 'India', 'norwegen': 'Norway', 'malaysia': 'Malaysia', 'mys': 'Malaysia', 'isr': 'Israel', 'israel': 'Israel',
    'irak': 'Iraq', 'irq': 'Iraq', 'kuwait': 'Kuwait', 'kwt': 'Kuwait', 'sdafrika': 'South Africa', 'zaf': 'South Africa',
    'kasachstan': 'Kazakhstan', 'ungarn': 'Hungary', 'hun': 'Hungary', 'ven': 'Venezuela', 'chl': 'Chile', 'chile': 'Chile',
    'schweiz': 'Switzerland', 'che': 'Switzerland', 'kolumbien': 'Colombia', 'col': 'Colombia', 'armenien': 'Armenia',
    'portugal': 'Portugal', 'prt': 'Portugal', 'guatemala': 'Guatemala', 'cri': 'Costa Rica', 'egy': 'Egypt', 'gypten': 'Egypt',
    'grc': 'Greece', 'griechenland': 'Greece', 'hongkong': 'Hong Kong', 'irland': 'Ireland', 'georgien': 'Georgia', 'geo': 'Georgia',
    'ukraine': 'Ukraine', 'tha': 'Thailand', 'thailand': 'Thailand', 'qat': 'Qatar', 'katar': 'Qatar', 'marokko': 'Morocco',
    'weirussland': 'Belarus', 'blr': 'Belarus', 'rumnien': 'Romania', 'per': 'Peru', 'sgp': 'Singapore', 'turkmenistan': 'Turkmenistan',
    'bolivien': 'Bolivia', 'ecu': 'Ecuador', 'yem': 'Yemen', 'neuseeland': 'New Zealand', 'estland': 'Estonia', 'pakistan': 'Pakistan',
    'oman': 'Oman', 'ltu': 'Lithuania', 'bgr': 'Bulgaria'}
# The maker each model article is about; maker articles name themselves.
DE_MAKER = [(r'^(Junior Coaster|SLC|Boomerang|Family Boomerang|Giant Inverted Boomerang|Invertigo|Suspended Family Coaster|Suspended Looping Coaster|Roller Skater|Hurricane|Corkscrew|Double Loop Corkscrew|Tornado|Hornet)', 'Vekoma'),
            (r'^(Jet Star|Wildcat|Looping Star|Shuttle Loop|City Jet|Silberpfeil|Doppel-Looping|Jumbo V|Lightning Lift|Four Man Bob|Hell Diver|Katapult|Wildcat|Whirlwind|Super Train)', 'Schwarzkopf'),
            (r'^(Tivoli|Force|Force One|Flitzer|Hyper Space Warp|Space Warp)', 'Zierer'),
            (r'^(Z40|Z47|Z64|ZL42|ZL50|Volare|Zac Spin|Speed Racer|Cyclon|Double Coaster|Race Coaster|Atomic Coaster|Astral Coaster|Wild Wind)', 'Zamperla'),
            (r'^(Euro-Fighter|Bob Coaster)', 'Gerstlauer'), (r'^(Blauer Enzian|Wasserachterbahn|PowerSplash|BigDipper|YoungStar Coaster|Alpenblitz)', 'Mack'),
            (r'^(SkyLoop|Air Force|SC2000|RC40|RC50|RC70|Loop & Corkscrew|Corkscrew with Bayerncurve|TL59)', None),
            (r'^Pinfari', 'Pinfari'), (r'^Bolliger', 'Bolliger & Mabillard'), (r'^Intamin', 'Intamin'), (r'^Gerstlauer', 'Gerstlauer'),
            (r'^Premier Rides', 'Premier Rides'), (r'^S&S', 'S&S'), (r'^Chance Rides', 'Chance'), (r'^(Accelerator Coaster|Impulse Coaster|Halfpipe|Ultra Coaster)', 'Intamin'),
            (r'^(Dive Coaster|Floorless Coaster|Wing Coaster)', 'Bolliger & Mabillard'), (r'^(4D Free Spin|El Loco|Screaming Squirrel)', 'S&S'),
            (r'^(Inverted Powered Coaster|Xtreme Spinning Coaster|Elevated Seating Coaster)', None)]
# Articles whose tables are not coaster lists (a park's every attraction, a town).
DE_SKIP = {'Heide Park Resort', 'Movie Park Germany', 'Busch Gardens', 'Plopsaland Deutschland', 'Epcot', 'Legoland',
           'Legoland Deutschland Resort', 'Legoland Windsor Resort', 'Legoland Florida Resort', 'Walt Disney World Resort',
           'Super Nintendo World', 'Tivoli (Kopenhagen)', 'Six Flags AstroWorld', 'Bayreuth', 'Wuppertaler Schwebebahn', 'Duisburg',
           'Nürburgring', 'Lagos', 'Karussell', 'Volksfest', 'Expo 58', 'Achterbahnelemente', 'Freundeskreis Kirmes und Freizeitparks'}
# French, Dutch and English model tables too (Carter, 2026-12-20: "do french
# wikipedia and two others whichever you think are best"). Same reader, each
# language's own column names; English and Dutch were picked for the size of
# their tables (Vekoma Junior Coaster's 112 rows, Dutch Wikipedia's list of
# every Vekoma and of every coaster in the Netherlands, by park).
COUNTRY_MORE = {
    'etatsunis': 'United States', 'tatsunis': 'United States', 'allemagne': 'Germany', 'royaumeuni': 'United Kingdom', 'chine': 'China',
    'japon': 'Japan', 'italie': 'Italy', 'espagne': 'Spain', 'belgique': 'Belgium', 'paysbas': 'Netherlands', 'canada': 'Canada',
    'mexique': 'Mexico', 'bresil': 'Brazil', 'brsil': 'Brazil', 'suede': 'Sweden', 'sude': 'Sweden', 'danemark': 'Denmark',
    'coreedusud': 'South Korea', 'corredusud': 'South Korea', 'russie': 'Russia', 'turquie': 'Turkey', 'australie': 'Australia',
    'verenigdestaten': 'United States', 'duitsland': 'Germany', 'verenigdkoninkrijk': 'United Kingdom', 'japan': 'Japan',
    'itali': 'Italy', 'spanje': 'Spain', 'belgie': 'Belgium', 'belgi': 'Belgium', 'nederland': 'Netherlands', 'frankrijk': 'France',
    'zweden': 'Sweden', 'denemarken': 'Denmark', 'zuidkorea': 'South Korea', 'rusland': 'Russia', 'turkije': 'Turkey', 'australi': 'Australia',
    'unitedstates': 'United States', 'us': 'United States', 'germany': 'Germany', 'unitedkingdom': 'United Kingdom', 'france': 'France',
    'italy': 'Italy', 'spain': 'Spain', 'belgium': 'Belgium', 'netherlands': 'Netherlands', 'mexico': 'Mexico', 'brazil': 'Brazil',
    'sweden': 'Sweden', 'denmark': 'Denmark', 'southkorea': 'South Korea', 'russia': 'Russia', 'turkey': 'Turkey', 'australia': 'Australia',
    'can': 'Canada', 'gbr': 'United Kingdom', 'nld': 'Netherlands', 'kor': 'South Korea', 'chn': 'China', 'jpn': 'Japan',
    'estadosunidos': 'United States', 'alemania': 'Germany', 'reinounido': 'United Kingdom', 'francia': 'France', 'italia': 'Italy',
    'espana': 'Spain', 'espaa': 'Spain', 'belgica': 'Belgium', 'blgica': 'Belgium', 'paisesbajos': 'Netherlands', 'pasesbajos': 'Netherlands',
    'mexico': 'Mexico', 'mxico': 'Mexico', 'brasil': 'Brazil', 'japon': 'Japan', 'japn': 'Japan', 'corea': 'South Korea',
    'statiuniti': 'United States', 'germania': 'Germany', 'regnounito': 'United Kingdom', 'spagna': 'Spain', 'giappone': 'Japan',
    'paesibassi': 'Netherlands', 'belgio': 'Belgium', 'cina': 'China', 'stanyzjednoczone': 'United States', 'niemcy': 'Germany',
    'wielkabrytania': 'United Kingdom', 'francja': 'France', 'wochy': 'Italy', 'hiszpania': 'Spain', 'holandia': 'Netherlands',
    'belgia': 'Belgium', 'chiny': 'China', 'japonia': 'Japan', 'polska': 'Poland', 'czechy': 'Czechia', 'szwecja': 'Sweden'}
TABLE_COLS = {
    'de': dict(name=r'^(name|achterbahn|bahn)$|^(name|achterbahn)\b', park=r'park|betreiber', park2=r'^ort$',
               opened=r'eröffn|öffnungsjahr|geöffnet|baujahr|^jahr$|^seit$|betriebsjahre', closed=r'schlie|außer betrieb',
               country=r'^land$', status=r'^st(at)?us$|noch in betrieb', model=r'^model', maker=r'hersteller'),
    'en': dict(name=r'^(coaster name|name|coaster|roller coaster|ride)$', park=r'park|operator', park2=r'^location$',
               opened=r'^(opened|opening|opening date|opened date|year|years|year opened|date opened)$', closed=r'^(closed|closing|closing date|year closed)$',
               country=r'^country$', status=r'^status$', model=r'^model$', maker=r'^manufacturer$'),
    'fr': dict(name=r'^(nom|attraction|montagnes russes)$', park=r'parc', park2=r'^(lieu|localisation)$',
               opened=r'^(ouverture|année|date|date d.ouverture|inauguration|mise en service)$', closed=r'^(fermeture|date de fermeture)$',
               country=r'^pays$', status=r'^(statut|état|status)$', model=r'^mod[eè]le$', maker=r'^constructeur$'),
    'nl': dict(name=r'^(naam|achtbaan)$', park=r'^park$|pretpark', park2=r'^locatie$',
               opened=r'^(geopend|jaar|bouwjaar|openingsdatum|jaar geopend|opening)$', closed=r'^(gesloten|sluitingsjaar|jaar gesloten.*)$',
               country=r'^land$', status=r'^status$', model=r'^model$', maker=r'^(fabrikant|bouwer)$'),
    'es': dict(name=r'^(nombre|montaña rusa|atracción)$', park=r'parque', park2=r'^(ubicación|lugar|localización)$',
               opened=r'^(apertura|inauguración|año|fecha de apertura|abierta|año de apertura)$', closed=r'^(cierre|clausura|fecha de cierre|año de cierre)$',
               country=r'^país$', status=r'^(estado|estatus)$', model=r'^modelo$', maker=r'^(fabricante|constructor)$'),
    'it': dict(name=r'^(nome|montagne russe|attrazione)$', park=r'parco', park2=r'^(luogo|località|ubicazione)$',
               opened=r'^(apertura|anno|inaugurazione|anno di apertura|data di apertura)$', closed=r'^(chiusura|anno di chiusura|data di chiusura)$',
               country=r'^(paese|nazione|stato)$', status=r'^(stato|status)$', model=r'^modello$', maker=r'^(costruttore|produttore)$'),
    'pl': dict(name=r'^(nazwa|kolejka|nazwa kolejki)$', park=r'park', park2=r'^(lokalizacja|miejsce|miejscowość)$',
               opened=r'^(otwarcie|rok|rok otwarcia|data otwarcia|otwarta)$', closed=r'^(zamknięcie|rok zamknięcia|data zamknięcia)$',
               country=r'^(kraj|państwo)$', status=r'^status$', model=r'^model$', maker=r'^producent$'),
    # Ten more (Carter, 2026-12-20: "do the next 10 best wikipedias").
    'sv': dict(name=r'^(namn|berg-och-dalbana|attraktion)$', park=r'park', park2=r'^(plats|ort)$',
               opened=r'^(öppnad|öppnade|öppning|år|invigd)$', closed=r'^(stängd|stängdes)$',
               country=r'^land$', status=r'^status$', model=r'^modell$', maker=r'^tillverkare$'),
    'cs': dict(name=r'^(název|jméno|dráha)$', park=r'park', park2=r'^(místo|lokalita)$',
               opened=r'^(otevření|otevřeno|rok|rok otevření)$', closed=r'^(uzavření|uzavřeno|zavřeno)$',
               country=r'^(země|stát)$', status=r'^stav$', model=r'^model$', maker=r'^výrobce$'),
    'da': dict(name=r'^(navn|rutsjebane|forlystelse)$', park=r'park', park2=r'^(sted|by)$',
               opened=r'^(åbnet|åbning|år|åbnede)$', closed=r'^(lukket|lukkede)$',
               country=r'^land$', status=r'^status$', model=r'^model$', maker=r'^(producent|fabrikant)$'),
    'fi': dict(name=r'^(nimi|vuoristorata|laite)$', park=r'puisto', park2=r'^(sijainti|paikka)$',
               opened=r'^(avattu|avautui|vuosi|avausvuosi)$', closed=r'^(suljettu|sulkeutui)$',
               country=r'^maa$', status=r'^tila$', model=r'^malli$', maker=r'^valmistaja$'),
    'no': dict(name=r'^(navn|berg-og-dal-bane|attraksjon)$', park=r'park', park2=r'^(sted|by)$',
               opened=r'^(åpnet|åpning|år|åpnet år)$', closed=r'^(stengt|nedlagt)$',
               country=r'^land$', status=r'^status$', model=r'^modell$', maker=r'^(produsent|fabrikant)$'),
    'hu': dict(name=r'^(név|hullámvasút|neve)$', park=r'park', park2=r'^(helyszín|hely|település)$',
               opened=r'^(megnyitás|nyitás|év|átadás|megnyitva)$', closed=r'^(bezárás|bezárva)$',
               country=r'^ország$', status=r'^(állapot|státusz)$', model=r'^modell$', maker=r'^gyártó$'),
    'tr': dict(name=r'^(ad|adı|isim|hız treni)$', park=r'park', park2=r'^(konum|yer|şehir)$',
               opened=r'^(açılış|açılış yılı|yıl|açılış tarihi)$', closed=r'^(kapanış|kapanış yılı)$',
               country=r'^ülke$', status=r'^durum$', model=r'^model$', maker=r'^(üretici|imalatçı)$'),
    'ca': dict(name=r'^(nom|atracció|muntanya russa)$', park=r'parc', park2=r'^(lloc|localització|ubicació)$',
               opened=r'^(obertura|inauguració|any|any d.obertura)$', closed=r'^(tancament|any de tancament)$',
               country=r'^país$', status=r'^estat$', model=r'^model$', maker=r'^(fabricant|constructor)$'),
    'id': dict(name=r'^(nama|wahana)$', park=r'taman|park', park2=r'^(lokasi|tempat)$',
               opened=r'^(dibuka|tahun|tahun dibuka|pembukaan)$', closed=r'^(ditutup|tahun ditutup)$',
               country=r'^negara$', status=r'^status$', model=r'^model$', maker=r'^(produsen|pabrikan)$'),
    'pt': dict(name=r'^(nome|montanha-russa|atração)$', park=r'parque', park2=r'^(local|localização)$',
               opened=r'^(inauguração|abertura|ano|data de abertura|aberta)$', closed=r'^(encerramento|fechamento|ano de encerramento)$',
               country=r'^país$', status=r'^(estado|situação|status)$', model=r'^modelo$', maker=r'^fabricante$')}
COASTER_WORD = {'de': r'achterbahn', 'en': r'roller coaster', 'fr': r'montagnes? russes?', 'nl': r'achtba(a)?n',
                'es': r'montañas? rusas?', 'it': r'montagne russe|ottovolante', 'pl': r'kolej\w* górsk|rollercoaster',
                'sv': r'berg-? och dalban', 'pt': r'montanhas?-russas?', 'cs': r'horsk\w* dráh', 'da': r'rutsjeban',
                'fi': r'vuoristora', 'no': r'berg-? og dal-?ban', 'hu': r'hullámvasút', 'tr': r'hız tren|roller coaster',
                'ca': r'muntany\w* russ', 'id': r'roller ?coaster|kereta luncur'}
UNKNOWN_NAME = (r'(noch\s+)?unbekannt(er name)?|name unbekannt|unknown|unnamed|untitled|inconnu|sans nom|onbekend|naamloos'
                r'|desconocid[oa]|sin nombre|sconosciut[oa]|senza nome|nieznana|bez nazwy|okänd|ukendt|ukjent|tuntematon'
                r'|neznám\w*|ismeretlen|bilinmiyor|desconegut|tidak diketahui|desconhecid[oa]|sem nome|-|–|\?')
def de_table_rows():
    p = 'tools/open-data/wikipedia/model-tables.jsonl'
    if not os.path.exists(p): return
    try: import wikitextparser as wtp
    except ImportError:
        print('wikitextparser missing: Wikipedia model tables skipped', file=sys.stderr); return
    def plain(s):
        t = wtp.parse(s or '').plain_text()
        return re.sub(r'\s+', ' ', re.sub(r"''+", '', t)).strip()
    def parts(cell):
        cell = re.sub(r'</?small>', '', cell or '', flags=re.I)
        return [x.strip() for x in re.split(r'<br\s*/?>', cell, flags=re.I)]
    def land(cell):
        t = wtp.parse(cell or '').templates
        if t:
            nm = t[0].name.strip()
            # {{flagcountry|USA}}, {{drapeau|France}}, {{vlag|Nederland}}: the country is the first argument.
            if re.match(r'(flag|drapeau|vlag)', nm, re.I) and t[0].arguments: nm = t[0].arguments[0].value.strip()
            k = sq(nm)
        else: k = sq(plain(cell))
        return DE_COUNTRY.get(k) or COUNTRY_MORE.get(k)
    def maker_in(title):
        s = sq(title)
        return next((m for m in ours if len(sq(m)) >= 4 and sq(m) in s), None)
    # A model page's first sentence names its maker ("... des Herstellers [[Pinfari]]").
    # That wins over DE_MAKER, which had the Pinfari, Interpark, SBF and Fabbri models
    # down as Zamperla and put it on dozens of rides (Carter, 2026-12-22).
    def maker_on_page(text):
        lead = text[max(0, text.find("'''")):][:700]
        m = re.search(r"Hersteller[sn]?\s+\[\[(?:[^\]|]*\|)?([^\]]+)\]\]", lead)
        return m.group(1) if m else None
    seen, count = set(), collections.Counter()
    for line in open(p):
        r = json.loads(line)
        lang = r['lang']
        if lang not in TABLE_COLS or r['title'] in DE_SKIP: continue
        # Search found metro and railway lists too: only articles about coasters.
        if lang != 'de' and len(re.findall(COASTER_WORD[lang], r['text'], re.I)) < 5: continue
        # Pages that list every attraction, or coasters that are not rides of their own:
        # French Wikipedia's year pages ("1992 dans les parcs de loisirs"), VR overlays, awards.
        if re.search(r'dans les parcs de loisirs|in amusement parks|^Virtual reality|American Coaster Enthusiasts|Coaster Landmark', r['title']): continue
        src = lang + 'wiki'
        K = TABLE_COLS[lang]
        articles = {i['ref'] for i in items if i['source'] == src}
        if lang == 'de':
            maker0 = next((m for pat, m in DE_MAKER if re.match(pat, r['title'])), None)
            model0 = re.sub(r'\s*\((?:Achterbahn|Achterbahnmodell|transportable Achterbahn)\)$', '', r['title'])
            is_maker = bool(re.match(r'^(Pinfari|Bolliger|Intamin|Gerstlauer|Premier Rides|S&S|Chance Rides)', r['title']))
            # S&S pages say "S&S – Sansei Technologies"; the site calls that S&S Sansei.
            if not is_maker and maker0 != 'S&S': maker0 = maker_on_page(r['text']) or maker0
        else:
            # "Vekoma Junior Coaster", "Gerstlauer Euro-Fighter": the maker is in the title.
            maker0, model0, is_maker = maker_in(r['title']), None, False
        for sec in wtp.parse(r['text']).get_sections(include_subsections=False):
            # A list by park ("Lijst van achtbanen in Nederland"): the heading is the park.
            head_links = wtp.parse(sec.title or '').wikilinks
            # A maker's list of every ride it built ("List of Intamin rides"): only its
            # coaster sections, not the flumes, drop towers and carousels.
            if re.search(r'carousel|carrousel|train|car rides|flume|boat|other rides|disney property|drop tower|ferris|free ?fall|observation|gyro|rapids|chute|tower|wheel|grande roue|manège|bateau|bootje|reuzenrad|vrije val|wildwater|andere|weitere attraktionen|sonstige|torre|wieża|noria|ruota|karuzel|tiovivo|giostr|altre attrazioni|otras atracciones|inne atrakcje', plain(sec.title or ''), re.I): continue
            for tb in sec.get_tables():
                try: d = tb.data(span=True)
                except Exception: continue
                if len(d) < 2: continue
                hd = [plain(h).lower() for h in d[0]]
                def col(pat): return next((i for i, h in enumerate(hd) if re.search(pat, h)), None)
                ni = col(K['name'])
                pi = col(K['park']) if col(K['park']) is not None else col(K['park2'])
                if ni is None or (pi is None and not head_links): continue
                oi, ci = col(K['opened']), col(K['closed'])
                li, si, mi, hi = col(K['country']), col(K['status']), col(K['model']), col(K['maker'])
                for row in d[1:]:
                    if len(row) <= max(ni, pi if pi is not None else 0): continue
                    cell = lambda i, j: (parts(row[i])[j] if j < len(parts(row[i])) else '') if i is not None and i < len(row) else ''
                    pcells = parts(row[pi]) if pi is not None else ['[[%s]]' % head_links[0].title]
                    for j, praw in enumerate(pcells):
                        links = [l for l in wtp.parse(praw).wikilinks]
                        park = plain(praw)
                        if not park: continue
                        # A showman's ride, a fair, a list of towns: only rows naming a park
                        # with an article of its own, so every new park has a page behind it.
                        if not links or re.search(r'schausteller|kirmes|kermis|volksfest|jahrmarkt|messe|reisend|mobil|forain|travelling|traveling|fair\b', park + ' ' + links[0].title, re.I): continue
                        nraw = cell(ni, j) or cell(ni, 0)
                        nlinks = wtp.parse(nraw).wikilinks
                        if nlinks and nlinks[0].title.strip() in articles: continue
                        name = plain(nraw)
                        # "Formerly Cyclone" (Pinfari's English-language column), "X vorher Y"
                        name = re.sub(r'^(formerly|ehemal(ig|s)|anciennement|voorheen|anteriormente|antes|precedentemente|gi[àa]|dawniej|wcześniej)\s+', '', name, flags=re.I)
                        name = re.split(r'\s+(?:vorher|formerly|previously|anciennement|voorheen|anteriormente|precedentemente|dawniej)\s+', name, flags=re.I)[0].strip()
                        # A relocated ride's storage stop is left out (Carter, 2026-12-01).
                        if re.fullmatch(r'(in )?storage|stored|opgeslagen|eingelagert|entreposé|almacenad[ao]|in deposito|w magazynie', name, re.I): continue
                        name = re.sub(r'\s*\((?:unbestätigter Name|Name unbekannt|formerly [^)]*|anciennement [^)]*|voorheen [^)]*)\)$', '', name, flags=re.I)
                        name = re.sub(r'\[\d+\]|\s*[*†‡]+$', '', name).strip()
                        # "war X" / "früher X" is a former name on its own line, not a ride.
                        if re.match(r'^(war|früher|vormals)\b', name, re.I): continue
                        if not name or re.fullmatch(UNKNOWN_NAME, name, re.I): name = 'Unknown'
                        opened, closed = plain(cell(oi, j)), plain(cell(ci, j))
                        st = plain(cell(si, j)).lower() if si is not None else ''
                        if re.search(r'nie eröffnet|never opened|abgesagt|storniert|cancel|annul|geannuleerd|nooit geopend|jamais ouvert|nunca (?:abrió|inaugurada)|mai aperta|nigdy nie otwart', opened + ' ' + closed + ' ' + st, re.I): continue
                        f = {}
                        od = date(re.sub(r'\b(oder|bis|zw\.|zwischen|vermutlich|ca\.|to|or|ou|à|tot|of)\b.*$|\s*[–-]\s*(\d{4}|present|heden|aujourd).*$', '', opened)) if opened else None
                        if od: f['opened'] = od
                        # "1974 bis 1987" / "1990–2011" in one column: both ends.
                        m2 = re.search(r'(?:\bbis\b|\bto\b|\btot\b|–|-)\s*((?:18|19|20)\d\d)\b', opened)
                        cd = date(re.sub(r'\b(oder|zw\.|zwischen|vermutlich|ca\.|or|ou|of)\b.*$', '', closed)) if closed else ((m2.group(1), 'year') if m2 else None)
                        if cd and re.match(r'^(18|19|20)\d\d', cd[0]): f['closed'] = cd
                        yr = int(od[0][:4]) if od else None
                        if f.get('closed') or re.search(r'nein|geschlossen|closed|removed|demolish|relocat|defunct|abgebaut|entfernt|fermé|démonté|détruit|déplacé|gesloten|verwijderd|verhuisd|afgebroken|sbno|standing but not operating|cerrad|desmantelad|retirad|trasladad|chius|smantellat|rimoss|trasferit|zamknięt|rozebran|przeniesion|stängd|lukket|stengt|nedlagt|suljettu|purettu|uzavřen|zavřen|zbořen|bezár|lebont|kapal|yıkıl|tancad|ditutup|fechad|encerrad|desativad|demolid', st): status = 'Closed'
                        elif closed and re.search(r'unbekannt|unknown|inconnu|onbekend|\d', closed, re.I): status = 'Closed'
                        elif re.search(r'under construction|construction|in aanbouw|im bau|planned|prévu|gepland|construcción|in costruzione|w budowie', st) or (yr and yr > 2026): status = 'Under construction'
                        elif re.search(r'^ja$|in betrieb|operating|operational|open|geöffnet|en fonctionnement|en service|en activité|in gebruik|geopend|actief|operativ|en funcionamiento|operando|abierta|in funzione|aperta|działa|czynna|otwarta|i drift|öppen|åben|åpen|i bruk|toiminnassa|avoinna|v provozu|működ|aktif|açık|en funcionament|operacional|em funcionamento|em operação|beroperasi', st) or (yr and not closed and ci is not None): status = 'Operating'
                        else: status = None
                        mk = plain(cell(hi, j)) if hi is not None else ''
                        mk = maker(mk or maker0) if (mk or maker0) else None
                        if mk: f['manu'] = mk
                        model = plain(cell(mi, j)) if mi is not None else ('' if is_maker or not model0 else model0)
                        if model: f['model'] = model
                        key = (src, sq(park), sq(name), f.get('opened', ('',))[0][:4])
                        if key in seen: continue
                        seen.add(key)
                        ref = '%s#%s#%s' % (r['title'], name, park)
                        raw = dict(park=park, park_page=links[0].title.strip(), status=status, source_table=r['title'],
                                   section=plain(sec.title or ''), opened=opened, closed=closed)
                        c = land(cell(li, j) or cell(li, 0)) if li is not None else None
                        if c: raw['country'] = c
                        if model: raw['modell' if lang == 'de' else 'model'] = model
                        raw = {k: v for k, v in raw.items() if v}
                        pnames = {sq(park), sq(links[0].title), sq(re.sub(r'\s*\([^)]*\)$', '', links[0].title))} - {''}
                        items.append(dict(source=src, ref=ref, name=name, park=park, names={sq(name)} - {''} or {'unknown'},
                                          parks=pnames, lat=None, lon=None, raw=raw, facts=f))
                        count[src] += 1
    print('Wikipedia model-table rows:', dict(count), file=sys.stderr)

cp_items(); cp_park_rows(); osm_items(); wiki_items(); wiki_more_items(); de_table_rows()
MORE_SRCS = {l + 'wiki' for l in WIKI_MORE}

# ---- matching ------------------------------------------------------------
by = collections.defaultdict(lambda: collections.defaultdict(list))   # source -> squashed name -> items
for it in items:
    for n in it['names']: by[it['source']][n].append(it)

# A chain's parks share a name ("Peppa Pig Theme Park" is Florida and Texas,
# "Happy Valley" seven cities): a record is NOT at our park when its
# coordinates are 30+ km away, or when our park carries its town ("Happy
# Valley (Wuhan)") and the record's location names another (2026-11-19).
def town_in(park):
    m = re.search(r'\(([^)]+)\)\s*$', park or '')
    return sq(m.group(1)) if m else None
def elsewhere(it, park, pk):
    if it['lat'] is not None and pk.get('lat') is not None and km(it['lat'], it['lon'], pk['lat'], pk['lon']) > 30: return True
    raw = it.get('raw') or {}
    t, loc = town_in(park), sq(raw.get('location') or raw.get('ort') or raw.get('standort') or '')
    return bool(t and loc and t not in loc and sq(base(park)) in it['parks'])
found = collections.defaultdict(list)   # (source, ref) -> [(coaster, method)]
for c in coasters:
    names = {sq(c['name']), sq(base(c['name']))} | {sq(n) for n in alias_by_c.get(c['id'], [])}
    pk = parks.get(c['park']) or {}
    pnames = {sq(c['park'])} | {sq(n) for n in palias.get(c['park'], [])}
    for src in by:
        best = None
        for n in names:
            for it in by[src].get(n, []):
                if elsewhere(it, c['park'], pk): continue
                if it['parks'] & pnames or any(p in x or x in p for p in pnames for x in it['parks'] if len(x) > 5 and len(p) > 5):
                    best = (it, 'name+park'); break
                if it['lat'] is not None and pk.get('lat') is not None and km(it['lat'], it['lon'], pk['lat'], pk['lon']) <= 3:
                    best = (it, 'name+coords'); break
            if best: break
        if best: found[(src, best[0]['ref'])].append((c, best[1]))

# The other Wikipedias: an article whose Wikidata item is linked to one of our
# coasters goes to that coaster, whatever its name says (2026-12-10).
_cid = {c['id']: c for c in coasters}
for it in items:
    if it['source'] in MORE_SRCS and it.get('qid') in QID2C and QID2C[it['qid']] in _cid:
        found[(it['source'], it['ref'])] = [(_cid[QID2C[it['qid']]], 'wikidata')]

byid = {c['id']: c for c in coasters}
matches = []
for (src, ref), cs in found.items():
    rows = [c for c, _ in cs]
    pair = len({r['park'] for r in rows}) == 1 and len({sq(base(r['name'])) for r in rows}) == 1 and all(base(r['name']) != r['name'] for r in rows)
    if len(rows) == 1 or pair:
        for c, m in cs: matches.append(dict(source=src, ref=ref, coaster_id=c['id'], method=m, status='linked'))
    else:
        for c, m in cs: matches.append(dict(source=src, ref=ref, coaster_id=c['id'], method=m, status='ambiguous'))
# One of our coasters linked to several records of one source: keep them all
# for review, link none.
per = collections.defaultdict(list)
for m in matches:
    if m['status'] == 'linked': per[(m['source'], m['coaster_id'])].append(m)
for ms in per.values():
    if len(ms) > 1:
        for m in ms: m['status'] = 'ambiguous'

item_by = {(it['source'], it['ref']): it for it in items}

# Decisions made on /open-review win over the matcher, both ways
# (tools/open-data/reviews.json, exported from D1's open_reviews by the job).
reviews = json.load(open('tools/open-data/reviews.json')) if os.path.exists('tools/open-data/reviews.json') else []
for r in reviews:
    if r.get('kind') != 'match' or r.get('source') not in ({'coasterpedia', 'osm', 'enwiki', 'dewiki'} | MORE_SRCS): continue
    key, cid = (r['source'], r['ref']), int(r['coaster_id'])
    if key not in item_by or cid not in byid: continue
    # This coaster's other links in this source, and this record's other coasters, give way.
    matches = [m for m in matches if not (m['source'] == r['source'] and (m['coaster_id'] == cid or m['ref'] == r['ref']) and r['decision'] == 'approve')
               and not (m['source'] == r['source'] and m['ref'] == r['ref'] and m['coaster_id'] == cid)]
    if r['decision'] == 'approve':
        matches.append(dict(source=r['source'], ref=r['ref'], coaster_id=cid, method='approved', status='linked'))

facts = []
for m in matches:
    if m['status'] != 'linked': continue
    for fld, v in item_by[(m['source'], m['ref'])]['facts'].items():
        val, prec = (v if isinstance(v, tuple) else (v, None))
        facts.append(dict(coaster_id=m['coaster_id'], source=m['source'], ref=m['ref'], field=fld, value=val, prec=prec))

out = dict(retrieved=datetime.date.today().isoformat(),
           items=sorted([dict(source=i['source'], ref=i['ref'], name=i['name'], park=i['park'], lat=i['lat'], lon=i['lon'], raw=i['raw'])
                         for i in items], key=lambda i: (i['source'], i['ref'])),
           matches=sorted(matches, key=lambda m: (m['source'], m['ref'], m['coaster_id'])),
           facts=sorted(facts, key=lambda f: (f['source'], f['coaster_id'], f['field'])),
           # Every record's facts, matched or not, ready for a link approved by hand.
           records={i['source'] + '|' + i['ref']: {k: (list(v) if isinstance(v, tuple) else [v, None]) for k, v in i['facts'].items()}
                    for i in items})
json.dump(out, open('tools/open-data/sources-matches.json', 'w'), ensure_ascii=False, sort_keys=True, indent=0)
for src in sorted({i['source'] for i in items}):
    st = collections.Counter(m['status'] for m in matches if m['source'] == src)
    linked = {m['coaster_id'] for m in matches if m['source'] == src and m['status'] == 'linked'}
    fc = collections.Counter(f['field'] for f in facts if f['source'] == src)
    print(src, 'records', sum(1 for i in items if i['source'] == src), 'coasters linked', len(linked), dict(st), dict(sorted(fc.items())))
