#!/usr/bin/env python3
"""Pull the roller coaster tables from every Coasterpedia park page
(coasterpedia.net, CC BY-SA 4.0) into tools/open-data/coasterpedia/parks.jsonl:
one line per park page, {"title", "pageid", "revid", "params": {the park
infobox}, "rows": [{"section", "link", <column>: <value>, ...}]}.

Why (Carter, 2026-11-30: "trying to get this list as complete as possible"):
coasterpedia-pull.py reads only pages that ARE a coaster. Many rides, kiddie
and family coasters most of all, have no page of their own and appear only in
their park's "Roller coasters" table — Tobu Zoo's Diggy & Daggy's Tram Coaster
was one, and nothing caught it. match-sources.py turns each row that points at
no coaster page into a Coasterpedia record, so it reaches the weekly review.

The section is "Roller coasters" with "Present"/"Past" (or similar) tables;
columns are read by their headers (Class, Name, Manufacturer, Type, Opened,
Closed, Status, Fate). Values are cleaned like coasterpedia-pull.py's, and
{{td|20140321}} dates become 2014-03-21. Nothing RCDB is kept. Polite: the
MediaWiki API, 50 pages a request, one request a second. Run from the repo root."""
import json, os, re, sys, time

OUT = 'tools/open-data/coasterpedia/parks.jsonl'

# The pull module runs its whole pull at import, so the three helpers it has
# are copied here rather than imported.
import urllib.parse, urllib.request
API = 'https://coasterpedia.net/w/api.php'
UA = 'coaster-open-dataset/0.1 (open data build)'

def get(params):
    params = dict(params, format='json', formatversion='2')
    url = API + '?' + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print('retry', attempt + 1, e, file=sys.stderr); time.sleep(10 * (attempt + 1))
    raise SystemExit('Coasterpedia did not answer')

def td(v):
    """{{td|20140321}} -> 2014-03-21, {{td|200803}} -> 2008-03, {{td|1998}} -> 1998."""
    def one(m):
        d = re.sub(r'\D', '', m.group(1))
        if len(d) >= 8: return '%s-%s-%s' % (d[:4], d[4:6], d[6:8])
        if len(d) >= 6: return '%s-%s' % (d[:4], d[4:6])
        return d[:4]
    return re.sub(r'\{\{\s*td\s*\|\s*([^}|]*)[^}]*\}\}', one, v, flags=re.I)

def clean(v):
    v = td(v)
    v = re.sub(r'<!--.*?-->', '', v, flags=re.S)
    v = re.sub(r'<ref[^>]*/>', '', v)
    v = re.sub(r'<ref[^>]*>.*?</ref>', '', v, flags=re.S)
    v = re.sub(r'<br\s*/?>', '; ', v)
    v = re.sub(r'<[^>]+>', '', v)
    v = re.sub(r'\{\{\s*unknown\s*\}\}', '', v, flags=re.I)
    v = re.sub(r'\{\{[^{}]*\}\}', '', v)
    v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', v)     # [[A|b]] -> b
    v = re.sub(r'\[https?://\S+\s+([^\]]*)\]', r'\1', v)          # [url text] -> text
    v = re.sub(r"'{2,}", '', v)
    return re.sub(r'\s+', ' ', v).strip()

def infobox(text):
    m = re.search(r'\{\{\s*Infobox amusement park', text, re.I)
    if not m: return {}
    i, depth, j = m.start(), 0, m.start()
    while j < len(text):
        if text.startswith('{{', j): depth += 1; j += 2; continue
        if text.startswith('}}', j):
            depth -= 1; j += 2
            if depth == 0: break
            continue
        j += 1
    body = text[m.end():j - 2]
    parts, cur, d, k = [], '', 0, 0
    while k < len(body):
        two = body[k:k + 2]
        if two in ('[[', '{{'): d += 1; cur += two; k += 2; continue
        if two in (']]', '}}'): d -= 1; cur += two; k += 2; continue
        if body[k] == '|' and d == 0: parts.append(cur); cur = ''; k += 1; continue
        cur += body[k]; k += 1
    parts.append(cur)
    out = {}
    for p in parts:
        if '=' not in p: continue
        key, val = p.split('=', 1)
        key = key.strip().lower()
        if not key or 'rcdb' in key: continue
        val = clean(val)
        if val: out[key] = val
    return out

def tables(text):
    """[(heading path, header list, [row cell lists])] for each {| ... |} table
    whose nearest heading mentions coasters. Park pages lay this out several
    ways: ==Roller coasters== / ===Present===, ==Present== / ===Coasters===,
    ==Present roller coasters==, ===Defunct roller coasters===; the path of
    headings above the table ("Past › Coasters") says which list it is."""
    out, stack = [], []          # stack: [(level, heading)]
    for m in re.finditer(r'^(={2,4})\s*(.*?)\s*=+\s*$|^\{\|.*?^\|\}', text, re.M | re.S):
        if m.group(1) is not None:
            lv = len(m.group(1))
            stack = [s for s in stack if s[0] < lv] + [(lv, clean(m.group(2)))]
            continue
        # A coaster table: some heading above it says coasters ("Roller
        # coasters" over "Present" — Greenland's layout, missed until
        # 2026-11-30), and the nearest one is not another list (Attractions).
        if not stack or not any(re.search(r'coaster', s[1], re.I) for s in stack): continue
        if re.search(r'attraction|water ?slide|\brides?\b(?! ?coaster)|restaurant|shop|hotel', stack[-1][1], re.I) and not re.search(r'coaster', stack[-1][1], re.I): continue
        head = ' › '.join(s[1] for s in stack)
        t = m.group(0)
        hdr, rows, cur = [], [], None
        for line in t.split('\n')[1:]:
            s = line.strip()
            if s.startswith('|}'): break
            if s.startswith('|-'):
                if cur: rows.append(cur)
                cur = []; continue
            if s.startswith('!'):
                for h in re.split(r'!!', s[1:]):
                    h = h.split('|')[-1] if '|' in h and '[[' not in h else h
                    hdr.append(clean(h).lower())
                continue
            if s.startswith('|') and not s.startswith('|+'):
                if cur is None: cur = []
                for c in re.split(r'\|\|', s[1:]):
                    # A cell may carry attributes: style="..." | value.
                    if re.match(r'\s*[a-z-]+\s*=\s*"[^"]*"\s*\|', c): c = c.split('|', 1)[1]
                    cur.append(c)
        if cur: rows.append(cur)
        out.append((head, hdr, rows))
    return out

def link_of(cell):
    m = re.search(r'\[\[([^|\]#]+)', cell)
    return m.group(1).strip() if m else None

titles, cont = [], {}
while True:
    j = get(dict(action='query', list='embeddedin', eititle='Template:Infobox amusement park',
                 einamespace=0, eilimit='max', **cont))
    titles += [p['title'] for p in j['query']['embeddedin']]
    if 'continue' not in j: break
    cont = {'eicontinue': j['continue']['eicontinue']}
    time.sleep(1)
print(len(titles), 'park pages', file=sys.stderr)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
out, nrows = [], 0
for i in range(0, len(titles), 50):
    j = get(dict(action='query', prop='revisions', rvprop='content|ids', rvslots='main', titles='|'.join(titles[i:i + 50])))
    for p in j['query']['pages']:
        if 'revisions' not in p: continue
        r = p['revisions'][0]
        text = r['slots']['main'].get('content', '')
        rows = []
        for head, hdr, cells in tables(text):
            hdr = ['name' if h in ('coaster', 'roller coaster', 'ride') else h for h in hdr]
            if 'name' not in hdr: continue
            for c in cells:
                if len(c) < len(hdr): c = c + [''] * (len(hdr) - len(c))
                row = {'section': clean(head)}
                for h, v in zip(hdr, c):
                    if not h or 'rcdb' in h: continue
                    if h == 'name': row['link'] = link_of(v)
                    # A stray cell separator ("||Name" split one short) left a
                    # leading "|" on three names (2026-11-30, migration 285).
                    val = clean(v).lstrip('| ').strip()
                    if val and 'rcdb' not in val.lower(): row[h] = val
                if row.get('name'): rows.append(row)
        if rows:
            out.append({'title': p['title'], 'pageid': p['pageid'], 'revid': r['revid'], 'params': infobox(text), 'rows': rows})
            nrows += len(rows)
    time.sleep(1)
out.sort(key=lambda r: r['pageid'])
with open(OUT, 'w') as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False, sort_keys=True) + '\n')
print(len(out), 'parks with a coaster table,', nrows, 'rows ->', OUT, file=sys.stderr)
