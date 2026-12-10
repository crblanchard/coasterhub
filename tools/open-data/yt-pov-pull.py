#!/usr/bin/env python3
"""Every POV on CoasterForce's YouTube channel, matched to coasters here
(Carter, 2026-12-02: "search youtube on a coaster-by-coaster basis ... if
there are multiple use the most recent", and every Monday, so rides approved
during the week get theirs).

Reads the channel's whole upload list through the YouTube Data API (one call
per 50 videos: a few dozen calls, far under the free daily allowance), then
matches each title to a coaster in coasters.json: the ride's whole name and
its park (or a former name of either) must be in the title, which must say it
is a POV (POV / on-ride / front seat). Where several videos match one ride,
the most recently published wins.

Needs YOUTUBE_API_KEY (a GitHub Actions secret). Writes
tools/open-data/yt-povs.json: {retrieved, channel, videos: [{id, title,
published}], matches: {coaster_id: {video, title, published}}}.
build-pov-sql.py turns the matches into open_povs rows (source 'youtube',
ref = the coaster id). Never RCDB."""
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request

KEY = os.environ.get('YOUTUBE_API_KEY')
# In order of preference: a coaster gets CoasterForce's POV when there is one,
# else MasaneMiyaPA's (Carter, 2026-12-02: China has none from CoasterForce).
HANDLES = ['CoasterForce', 'MasaneMiyaPA']
OUT = 'tools/open-data/yt-povs.json'
API = 'https://www.googleapis.com/youtube/v3/'
# Not a single-coaster POV (Carter, 2026-12-02: "some videos that are all
# off-ride or compilations of everything at a park"). Horizon-levelled POVs
# too (2026-12-04: "Horizon locked POVs are weird"): the next video wins. Rider
# reaction videos too (2026-12-10).
NOTPOV = re.compile(r'off-?ride|compilation|all (the )?(roller ?)?coasters|every (roller ?)?coaster|coasters? at|'
                    r'ridercam|rider cam|park tour|tour of|walkthrough|walk-?through|review|top \d+|vlog|trip report|highlights|'
                    r'\bmontage\b|horizon|reaction|\breacts?\b|\b(and|&)\b.*\bpov\b.*\b(and|&)\b', re.I)
POVWORD = re.compile(r'\b(pov|on-?ride|onride|front seat|back seat|front row)\b', re.I)
GENERIC = {'park', 'parks', 'amusement', 'theme', 'the', 'and', 'of', 'de', 'la', 'le', 'resort', 'fun', 'parc', 'parque',
           'freizeitpark', 'attractiepark', 'pleasure', 'family', 'land', 'world', 'adventure', 'city', 'kingdom',
           'gardens', 'garden', 'six', 'flags', 'busch', 'disney', 'disneys', 'universal', 'studios', 'island', 'islands'}


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower().replace('&', ' and ')
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def get(path, params):
    url = API + path + '?' + urllib.parse.urlencode(dict(params, key=KEY))
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print('retry', attempt + 1, str(e)[:120], file=sys.stderr, flush=True)
            time.sleep(5 * (attempt + 1))
    raise SystemExit('YouTube did not answer')


def uploads(handle):
    ch = get('channels', {'part': 'contentDetails', 'forHandle': handle})
    pl = ch['items'][0]['contentDetails']['relatedPlaylists']['uploads']
    vids, tok = [], None
    while True:
        q = {'part': 'snippet', 'playlistId': pl, 'maxResults': 50}
        if tok:
            q['pageToken'] = tok
        d = get('playlistItems', q)
        for it in d.get('items', []):
            sn = it['snippet']
            vid = (sn.get('resourceId') or {}).get('videoId')
            if vid and sn.get('title') not in ('Private video', 'Deleted video'):
                vids.append({'id': vid, 'title': sn['title'], 'published': (sn.get('publishedAt') or '')[:10], 'channel': handle})
        tok = d.get('nextPageToken')
        if not tok:
            return vids


def pname(p):
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', p)).strip()


def match(vids, coasters, park_aliases, coaster_aliases):
    """Each POV video goes to at most one coaster: first the park(s) the title
    names (a park's or former park's WHOLE name; the longest wins, so "Six
    Flags Great America" is never read as Great Adventure), else a park whose
    distinctive words are all there; then, of that park's coasters, the one
    whose name (or a former name) is in the title, the LONGEST such name (so
    "Dragon Slayer" never goes to "Dragon"), and for a racing side the side
    the title names. The newest video per coaster wins."""
    by_park = {}
    for c in coasters:
        by_park.setdefault(c['park'], []).append(c)
    pnames = []                               # (normalized name, park)
    for park in by_park:
        for n in [park] + park_aliases.get(park, []):
            for pn in {pname(n), norm(n).strip()}:   # "happy valley" and "happy valley tianjin"
                if len(pn) >= 4:
                    pnames.append((pn, park))
    best = {}
    for v in vids:
        if not POVWORD.search(v['title']) or NOTPOV.search(v['title']):
            continue
        t = norm(v['title'])
        hits = [(pn, park) for pn, park in pnames if (' ' + pn + ' ') in t]
        if hits:
            # a park name inside a longer one in the title is not a park of its own
            hits = [(pn, park) for pn, park in hits if not any(pn != pn2 and (' ' + pn + ' ') in (' ' + pn2 + ' ') for pn2, _ in hits)]
            parks = {park for _, park in hits}
        else:
            parks = set()
            for park in by_park:
                ws = [w for w in pname(park).split() if len(w) >= 3 and w not in GENERIC]
                if ws and all((' ' + w + ' ') in t for w in ws) and len(' '.join(ws)) >= 6:
                    parks.add(park)
            if len(parks) != 1:
                continue
        cands = []
        for park in parks:
            for c in by_park[park]:
                # a video from over a year before the ride opened is not its
                # POV (official pre-opening POVs, Steel Vengeance's, are fine)
                op = str(c.get('opened') or c.get('yr') or '')[:4]
                if v.get('published') and op.isdigit() and int(v['published'][:4]) < int(op) - 1:
                    continue
                names = [c['name']] + coaster_aliases.get(str(c['id']), [])
                for i, n in enumerate(names):
                    # A racing side is the ride's OWN trailing "(Left)" etc.; a
                    # former name's brackets are a note ("Mystery Mine (-2020)",
                    # "Racer (Lifthill right)") and "(Old)" is no side either.
                    side = re.search(r'\(([^)]+)\)\s*$', n) if i == 0 else None
                    if side and re.fullmatch(r'old|\d+', side.group(1), re.I):
                        side = None
                    base = pname(re.sub(r'\s*\((old|\d+)\)\s*$', '', n, flags=re.I)) if i == 0 else pname(n)
                    if len(base) >= 3 and (' ' + base + ' ') in t:
                        cands.append((len(base), c, side.group(1).lower() if side else None, t.replace(' ' + base + ' ', ' ', 1)))
        if not cands:
            continue
        # One coaster per video (Carter, 2026-12-02): two different rides named
        # (not one name inside the other) means a compilation, so skip it.
        found = {pname(re.sub(r'\s*\([^)]*\)\s*$', '', x[1]['name'])) for x in cands}
        if any(a != b and (' ' + a + ' ') not in (' ' + b + ' ') and (' ' + b + ' ') not in (' ' + a + ' ') for a in found for b in found):
            continue
        top = max(x[0] for x in cands)
        cands = [x for x in cands if x[0] == top]
        # "Big Thunder Mountain Railroad" and its "(Old)" row: the one that
        # was running when the video went up (a row closed before is out).
        if len({x[1]['id'] for x in cands}) > 1 and v.get('published'):
            live = [x for x in cands if not (x[1].get('closed') and x[1]['closed'] != '?' and x[1]['closed'][:10] < v['published'])]
            if live and len({x[1]['id'] for x in live}) == 1 and not live[0][2]:
                cands = live
        if len({x[1]['id'] for x in cands}) > 1 or any(x[2] for x in cands):
            # racing pair: keep the side the title names, else skip. Any side
            # word the ride's own name has, not a fixed list, so Space
            # Mountain (Alpha) / (Omega) match too (2026-12-02).
            cands = [x for x in cands if x[2] and (' ' + norm(x[2]).split()[0] + ' ') in x[3]]   # outside the ride's name ("Lightning Racer at night" is no side)
            if len({x[1]['id'] for x in cands}) != 1:
                continue
        c = cands[0][1]
        cur = best.get(c['id'])
        rank = HANDLES.index(v.get('channel')) if v.get('channel') in HANDLES else len(HANDLES)
        # Back seat only when there is no other (2026-12-04: "Prioritize front
        # seat but if there is no front seat backseat is okay"), from either channel.
        rank += len(HANDLES) * bool(re.search(r'\b(back|rear) ?(seat|row)\b', v['title'], re.I))
        # Night POVs last of all (Carter, 2026-12-10: "a nighttime pov ... is
        # fine if there's no others but would rather avoid"); rider-reaction
        # videos are not POVs at all (NOTPOV, same day).
        rank += 2 * len(HANDLES) * bool(re.search(r'\b(night|nighttime|night ?ride|after dark|in the dark)\b', v['title'], re.I))
        key = lambda r, pub: (r, -int(pub.replace('-', '')) if pub else 0)   # not back seat, preferred channel, then newest
        if not cur or key(rank, v['published']) < key(cur['rank'], cur['published']):
            best[c['id']] = {'video': v['id'], 'title': v['title'], 'published': v['published'], 'channel': v.get('channel'), 'rank': rank}
    return best


if __name__ == '__main__':
    if not KEY:
        raise SystemExit('YOUTUBE_API_KEY is not set')
    data = json.load(open('coasters.json'))
    coasters = data['coasters']
    # former names, both ways, from the static JSON's alias lists
    park_aliases, coaster_aliases = {}, {}
    for a in data.get('parkAliases') or []:          # [{p: park, n: former name}]
        if a.get('p') and a.get('n'):
            park_aliases.setdefault(a['p'], []).append(a['n'])
    for a in data.get('aliases') or []:              # [{c: coaster id, n: former name}]
        if a.get('c') and a.get('n'):
            coaster_aliases.setdefault(str(a['c']), []).append(a['n'])
    vids = []
    for h in HANDLES:
        vids += uploads(h)
    m = match(vids, coasters, park_aliases, coaster_aliases)
    for v in m.values():
        v.pop('rank', None)
    json.dump({'retrieved': time.strftime('%Y-%m-%d'), 'channels': HANDLES, 'videos': vids,
               'matches': {str(k): v for k, v in sorted(m.items())}}, open(OUT, 'w'), indent=0, ensure_ascii=False)
    print(len(vids), 'videos on the channel,', sum(1 for v in vids if POVWORD.search(v['title'])), 'POVs,', len(m), 'coasters matched', file=sys.stderr)
