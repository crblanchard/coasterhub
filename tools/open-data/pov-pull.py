#!/usr/bin/env python3
"""Which YouTube channel posted each POV video Coasterpedia names (Carter,
2026-12-02: "I want POVs but want them to be consistent maybe something like
use Coasterforce videos only").

Coasterpedia's infobox `video` / `video2` is a bare YouTube id. YouTube's
oEmbed endpoint (no key) gives each video's title and channel. Writes
tools/open-data/pov.json: {retrieved, videos: {id: {title, channel,
channel_url, refs: [coasterpedia page]}}}. Resumable: a video already looked
up is not asked again; a missing/private one is kept with channel null.
Polite: one request a second, a descriptive User-Agent, no personal details.
Run on GitHub (YouTube is not reachable from the sandbox). Never RCDB."""
import json, re, sys, time, urllib.parse, urllib.request, urllib.error

UA = 'CoasterHubBot/1.0 (https://coasterhub.org)'
SRC = 'tools/open-data/coasterpedia/infoboxes.jsonl'
OUT = 'tools/open-data/pov.json'
ID = re.compile(r'^[A-Za-z0-9_-]{11}$')

try:
    st = json.load(open(OUT))
except Exception:
    st = {'videos': {}}
vids = st.get('videos', {})
want = {}
for line in open(SRC):
    r = json.loads(line)
    for k in ('video', 'video2'):
        v = (r['params'].get(k) or '').strip()
        m = re.search(r'(?:v=|youtu\.be/|embed/)([A-Za-z0-9_-]{11})', v)
        v = m.group(1) if m else v
        if ID.match(v):
            want.setdefault(v, set()).add(r['title'])
todo = [v for v in want if v not in vids]
print(len(want), 'videos,', len(todo), 'to look up', file=sys.stderr, flush=True)
for i, v in enumerate(todo):
    url = 'https://www.youtube.com/oembed?' + urllib.parse.urlencode({'url': 'https://www.youtube.com/watch?v=' + v, 'format': 'json'})
    rec = {'title': None, 'channel': None, 'channel_url': None}
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as r:
            d = json.load(r)
            rec = {'title': d.get('title'), 'channel': d.get('author_name'), 'channel_url': d.get('author_url')}
    except urllib.error.HTTPError as e:
        if e.code == 429:
            print('YouTube refused (429); stopping, the next run carries on', file=sys.stderr)
            break
    except Exception as e:
        print('error', v, e, file=sys.stderr)
        continue
    vids[v] = rec
    time.sleep(1)
    if i % 200 == 0:
        print(i, '/', len(todo), file=sys.stderr, flush=True)
for v, refs in want.items():
    if v in vids:
        vids[v]['refs'] = sorted(refs)
json.dump({'retrieved': time.strftime('%Y-%m-%d'), 'videos': vids}, open(OUT, 'w'), indent=0, ensure_ascii=False)
from collections import Counter
print(Counter(x.get('channel') for x in vids.values()).most_common(25), file=sys.stderr)
