import json,re,sys,collections,unicodedata,difflib
S='/tmp/claude-0/s/933666689495/scratchpad/'
D=json.load(open('/workspace/coasterhub/coasters.json')); P=json.load(open('/workspace/coasterhub/parks.json'))
PG=json.load(open(S+'bnp/pages.json'))
cs=D['coasters']; bypark=collections.defaultdict(list)
for c in cs: bypark[c['park']].append(c)
def norm(s):
    s=unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','',s)
SYN={'United Kingdom':['England','Scotland','Wales','Northern Ireland','UK','United Kingdom'],'US':['USA','United States'],
 'Czechia':['Czech'],'South Korea':['Korea'],'Netherlands':['Netherlands','Holland'],'Türkiye':['Turkey'],'Turkey':['Turkey']}
ST=dict(AL='Alabama',AK='Alaska',AZ='Arizona',AR='Arkansas',CA='California',CO='Colorado',CT='Connecticut',DE='Delaware',FL='Florida',GA='Georgia',ID='Idaho',IL='Illinois',IN='Indiana',IA='Iowa',KS='Kansas',KY='Kentucky',LA='Louisiana',ME='Maine',MD='Maryland',MA='Massachusetts',MI='Michigan',MN='Minnesota',MS='Mississippi',MO='Missouri',MT='Montana',NE='Nebraska',NV='Nevada',NH='New Hampshire',NJ='New Jersey',NM='New Mexico',NY='New York',NC='North Carolina',ND='North Dakota',OH='Ohio',OK='Oklahoma',OR='Oregon',PA='Pennsylvania',RI='Rhode Island',SC='South Carolina',SD='South Dakota',TN='Tennessee',TX='Texas',UT='Utah',VT='Vermont',VA='Virginia',WA='Washington',WV='West Virginia',WI='Wisconsin',WY='Wyoming')
def expand(place):
    return ', '.join(ST.get(x.strip(),x.strip()) for x in place.split(','))
def region_ok(park,place):
    place=expand(place)
    r0=(P.get(park) or {}).get('region') or ''
    if r0.endswith(', US'):
        return norm(r0.split(',')[0]) in norm(place)
    r=(P.get(park) or {}).get('region') or ''
    if not r: return None
    toks=[x.strip() for x in r.split(',')]
    cands=set(toks)
    for t in toks: cands.update(SYN.get(t,[]))
    pl=norm(place)
    return any(norm(t) and norm(t) in pl for t in cands)
MN={'zamperla':'zamperla','vekoma':'vekoma','pinfari':'pinfari','zierer':'zierer','schwarzkopf':'schwarzkopf','sbfvisa':'sbf','sbf':'sbf','visa':'sbf',
    'mack':'mack','maurer':'maurer','gerstlauer':'gerstlauer','intamin':'intamin','wisdom':'wisdom','interpark':'interpark','golden':'golden horse','goldenhorse':'golden horse'}
def mnorm(m):
    m=norm(m)
    for k,v in MN.items():
        if m.startswith(k): return v
    return m[:6]
def main(resf,outf):
    R=json.load(open(S+resf))
    byp=collections.defaultdict(list)
    for r in R: byp[r['href'].split('#')[0]].append(r)
    out=[]
    for r in R:
        if r['st']!='missing': continue
        page,anc=(r['href'].split('#')+[''])[:2]; pf=page.split('/')[-1]
        pg=PG.get(pf,{}); ride=next((x for x in pg.get('rides',[]) if x['id']==anc),{})
        place=pg.get('loc','').split('|')[-1].strip()
        votes=collections.Counter(x['ours'].split(' @ ',1)[1] for x in byp[page] if x['st']=='have')
        claimed=set(x['ours'] for x in byp[page] if x['st']=='have')
        if votes: park=votes.most_common(1)[0][0]; pconf='sibling'
        else:
            ok=[p for p in r.get('parks',[]) if p in bypark and region_ok(p,place)]
            if not ok:
                rs=norm(re.sub(r'(?i)amusement|park|theme|luna|fun|land','',r['park']))
                sc=[]
                for p in set(bypark):
                    if not region_ok(p,place): continue
                    ps=norm(re.sub(r'(?i)amusement|park|theme|luna|fun|land','',p))
                    rt=difflib.SequenceMatcher(None,norm(r['park']),norm(p)).ratio()
                    if (rs and ps and (rs in ps or ps in rs) and min(len(rs),len(ps))>=4) or rt>=0.8: sc.append((rt,p))
                sc.sort(reverse=True); ok=[p for _,p in sc]
                pconf='scan' if ok else 'none'
            else: pconf='region'
            park=ok[0] if ok else None
        if pconf in('region','scan'):
            a,b=norm(r['park']),norm(park)
            if a==b or difflib.SequenceMatcher(None,a,b).ratio()>=0.9 or (len(a)>=6 and len(b)>=6 and (a in b or b in a) and abs(len(a)-len(b))<=6): pconf='name'
            else: pconf='guess'
            if r['park'].strip() in ('Fun City','Marine World'): pconf='guess'
        e=dict(n=r.get('n'),name=r['name'],rpark=r['park'].strip(),place=place,gone=r.get('gone'),manu=ride.get('manu'),yr=ride.get('yr'),info=ride.get('info'),park=park,pconf=pconf)
        if park:
            ours=bypark[park]; free=[c for c in ours if c['name']+' @ '+park not in claimed]
            e['ours']=[dict(id=c['id'],name=c['name'],yr=c.get('yr'),manu=c.get('manu'),model=c.get('model'),closed=c.get('closed'),claimed=c not in free) for c in ours]
            cand=[c for c in free if ride.get('yr') and str(c.get('yr'))==ride['yr'] and (not c.get('manu') or not ride.get('manu') or mnorm(c['manu'])==mnorm(ride['manu']))]
            e['cand']=[c['id'] for c in cand]
        out.append(e)
    json.dump(out,open(S+outf,'w'),ensure_ascii=False,indent=0)
    c=collections.Counter(e['pconf'] for e in out); print(c, sum(1 for e in out if len(e.get('cand',[]))==1))
main('bn/res.json','bnp/m_sw.json'); main('bn/res_p.json','bnp/m_p.json')
