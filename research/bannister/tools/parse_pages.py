import re,html,json,os,sys
D=sys.argv[1]; out={}
for f in os.listdir(D):
    t=open(os.path.join(D,f),encoding='utf-8',errors='replace').read()
    m=re.search(r'<div id="content">(.*?)<div id="sidebar">',t,re.S)
    if not m: continue
    c=m.group(1)
    h=re.search(r'<h2[^>]*>(.*?)</h2>\s*<p>(.*?)</p>',c,re.S)
    loc=html.unescape(re.sub(r'<[^>]+>','',h.group(1)+' | '+h.group(2))).split() if h else []
    rides=[]
    for b in re.finditer(r'<a id="([^"]*)"></a><b>(.*?)</b>(.*?)<br\s*/?>\s*(.*?)<br',c,re.S):
        aid,name,num,info=b.groups()
        n=re.search(r'#all(\d+)',num); p=re.search(r'#pwr(\d+)|#(\w+?)(\d+)"',num)
        info=html.unescape(re.sub(r'<[^>]+>','',info)).strip()
        parts=[x.strip() for x in info.split(',')]
        yr=next((x for x in parts if re.fullmatch(r'\d{4}',x)),None)
        rides.append(dict(id=aid,name=html.unescape(re.sub(r'<[^>]+>','',name)).strip(),num=num.strip(),
            manu=parts[0] if parts and not re.fullmatch(r'\d{4}',parts[0]) else None,yr=yr,info=info,defunct='Defunct' in info))
    out[f]=dict(loc=' '.join(loc),rides=rides)
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=0)
print(len(out),sum(len(v['rides']) for v in out.values()))
