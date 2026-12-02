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
HANDLE = 'CoasterForce'
OUT = 'tools/open-data/yt-povs.json'
API = 'https://www.googleapis.com/youtube/v3/'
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


def uploads():
    ch = get('channels', {'part': 'contentDetails', 'forHandle': HANDLE})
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
                vids.append({'id': vid, 'title': sn['title'], 'published': (sn.get('publishedAt') or '')[:10]})
        tok = d.get('nextPageToken')
        if not tok:
            return vids


def names_park(t, park, aliases):
    for p in [park] + aliases:
        n = norm(re.sub(r'\s*\([^)]*\)\s*$', '', p)).strip()
        if len(n) >= 4 and (' ' + n + ' ') in t:
            return True
        ws = [w for w in n.split() if len(w) >= 3 and w not in GENERIC]
        if ws and all((' ' + w + ' ') in t for w in ws):
            return True
    return False


def match(vids, coasters, park_aliases, coaster_aliases):
    best = {}
    pov = [(v, norm(v['title'])) for v in vids if POVWORD.search(v['title'])]
    for c in coasters:
        names = [c['name']] + coaster_aliases.get(str(c['id']), [])
        rn = [norm(re.sub(r'\s*\((old|left|right|\d+)\)\s*$', '', n, flags=re.I)).strip() for n in names]
        rn = [n for n in rn if len(n) >= 3]
        if not rn:
            continue
        pa = park_aliases.get(c['park'], [])
        for v, t in pov:
            if any((' ' + n + ' ') in t for n in rn) and names_park(t, c['park'], pa):
                cur = best.get(c['id'])
                if not cur or v['published'] > cur['published']:
                    best[c['id']] = {'video': v['id'], 'title': v['title'], 'published': v['published']}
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
    vids = uploads()
    m = match(vids, coasters, park_aliases, coaster_aliases)
    json.dump({'retrieved': time.strftime('%Y-%m-%d'), 'channel': HANDLE, 'videos': vids,
               'matches': {str(k): v for k, v in sorted(m.items())}}, open(OUT, 'w'), indent=0, ensure_ascii=False)
    print(len(vids), 'videos on the channel,', sum(1 for v in vids if POVWORD.search(v['title'])), 'POVs,', len(m), 'coasters matched', file=sys.stderr)
