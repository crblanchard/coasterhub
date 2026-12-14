import json,re,unicodedata,sys,collections,difflib
D=json.load(open('/workspace/coasterhub/coasters.json'))
P=json.load(open('/workspace/coasterhub/parks.json'))
R=json.load(open(sys.argv[1]))
def norm(s):
    s=unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower()
    s=s.replace('&',' and ').replace("'",'').replace('’','')
    s=re.sub(r'\[[^\]]*\]','',s); s=re.sub(r'\([^)]*\)','',s)
    s=re.sub(r'[^a-z0-9]+',' ',s)
    s=re.sub(r'\b(the|a|an|de|der|die|das|la|le|el|il|at)\b',' ',s)
    return ' '.join(s.split())
sq=lambda s: norm(s).replace(' ','')
STOP=set('park parks amusement amusements theme world land fun family resort centre center adventure adventures kingdom city pier beach pleasure gardens garden fair fairs the of and at in zoo freizeitpark parque parc attractiepark mall playland fairground entertainment studios studio disney universal six flags new grand great'.split())
def ptoks(s): return set(t for t in norm(s).split() if t not in STOP and len(t)>2)
cs=D['coasters']; idmap={c['id']:c for c in cs}
names=collections.defaultdict(set)
for c in cs: names[c['id']].add(sq(c['name']))
for a in D.get('aliases',[]):
    if a.get('c') in idmap: names[a['c']].add(sq(a['n']))
bypark=collections.defaultdict(list)
for c in cs: bypark[c['park']].append(c)
pal=collections.defaultdict(set)
for a in D.get('parkAliases',[]): pal[a['p']].add(a['n'])
allparks=set(bypark)|set(P)
ptk={p:set().union(*[ptoks(n) for n in [p]+list(pal[p])]) for p in allparks}
psq={p:set(sq(n) for n in [p]+list(pal[p])) for p in allparks}
def findparks(rp):
    a=ptoks(rp); s=sq(rp); out=[]
    for p in allparks:
        if s in psq[p] or any(s and (s in x or x in s) and min(len(s),len(x))>5 for x in psq[p]): out.append((3,p)); continue
        if a:
            k=len(a&ptk[p])
            if k and k>=min(len(a),2) or (k and len(a)==1): out.append((k/len(a|ptk[p])+ (1 if k==len(a) else 0),p))
    out.sort(reverse=True); return [p for _,p in out[:6]]
def namehit(rn,c):
    r=sq(rn)
    for n in names[c['id']]:
        if not n or not r: continue
        if r==n or (len(r)>4 and (r in n or n in r)): return True
        if difflib.SequenceMatcher(None,r,n).ratio()>=0.85: return True
    return False
gname=collections.defaultdict(list)
for c in cs:
    for n in names[c['id']]: gname[n].append(c)
res=[]
for r in R:
    parks=findparks(r['park'])
    hit=[c for p in parks for c in bypark.get(p,[]) if namehit(r['name'],c)]
    if hit: r['st']='have'; r['ours']=hit[0]['name']+' @ '+hit[0]['park']
    else:
        r['st']='missing' if any(p in bypark for p in parks) else 'missing_park'
        r['parks']=parks[:3]; r['elsewhere']=[c['park'] for c in gname.get(sq(r['name']),[])][:3]
    res.append(r)
json.dump(res,open(sys.argv[2],'w'),indent=0,ensure_ascii=False)
print(collections.Counter(r['st'] for r in res))
