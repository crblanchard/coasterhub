exec(open('shots.py').read().split("for i,(k,a,b,bot) in enumerate")[0])
OUT2='/workspace/coasterhub/app/store-screenshots/alt/'
import os; os.makedirs(OUT2,exist_ok=True)
ALTS=[('b0643753','Know every park','before you go','park'),
      ('905c69ac','Every model,','every installation','model'),
      ('bfb5c7a3','Your profile,','your top ten','profile')]
for k,a,b,name in ALTS:
    for W,H in ((1206,2622),(1320,2868)):
        make(W,H,0,k,a,b)
        os.replace(OUT+'%dx%d-0.png'%(W,H), OUT2+'%dx%d-%s.png'%(W,H,name))
print('ok')
