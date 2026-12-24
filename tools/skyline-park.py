# Draws skyline-park-day/night.webp from the cutout of the Cedar Point photo (skyline-park.png beside this).
import numpy as np
from PIL import Image, ImageFilter; import os; D=os.path.dirname(os.path.abspath(__file__))+'/'
o=Image.open(D+'skyline-park.png'); W,H=o.size
# the big spike (Top Thrill 2's), brought down to just over the top hat: one bay of
# its frame comes out (the bays repeat every 176 rows), and what is left of the top is squeezed a little
A=np.asarray(o).copy(); S=176
bx=[950]+[960+z/3 for z in(100,250,362,415,430,700,780,880,1065)]; by=[1213]+[860+z/3 for z in(1060,985,895,900,935,790,750,655,610)]
x0,x1=940,1318; B=A.copy()
for x in range(x0,x1):
    c=int(np.interp(x,bx,by)); B[:c,x]=0; B[S:c,x]=A[:c-S,x]
o=Image.fromarray(B); y0=1000; top=42+S; T=305; t=o.crop((x0,top,x1,y0)); k=y0-T
o.paste(0,(x0,0,x1,y0)); o.paste(t.resize((x1-x0,k),Image.LANCZOS),(x0,T))
# thinner lines: a pixel off each side, the finest ones fainter rather than gone
a=np.asarray(o).astype(float); e=sum(np.asarray(o.filter(ImageFilter.MinFilter(q))).astype(float) for q in(3,5))/2; f=np.maximum(e,.5*a)
o=Image.fromarray(f.astype('uint8'))
ct=T-14; o=o.crop((0,ct,W,H)); h=500; w=round(W*h/(H-ct)); o=o.resize((w,h),Image.LANCZOS); print(w,h,'spike top',T); 
o=Image.fromarray((np.clip(np.asarray(o)/255.,0,1)**.92*255).astype('uint8')); pass
for c,n in(('#1b5f73','day'),('#8a93c9','night')):
    im=Image.new('RGBA',(w,h),tuple(int(c[i:i+2],16) for i in(1,3,5))+(0,)); im.putalpha(o); im.save(D+f'../skyline-park-{n}.webp',quality=80,method=6,exact=True)
