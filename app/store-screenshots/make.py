from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
# The phone screenshots with today's header and skyline (patch-brand.py, 2026-12-08).
U=HERE+'patched/'
OUT=HERE
SHOTS=[('07c48284','All your credits,','in one place',1.0),
       ('1b1158a2','Log a park day','in seconds',1.0),
       ('4dccc93a','Rank your favorites,','one pick at a time',0.925),
       ('eff9312f','See what everyone','ranks #1',1.0),
       ('bfb5c7a3','Follow your friends,','compare your counts',1.0),
       ('2298be65','Every coaster,','every stat',1.0),
       ('905c69ac','Every model,','every installation',1.0),
       ('da0484cb','Plan a trip around','new credits',1.0),
       ('9f97c8e6','Relive every','park day',1.0)]
def font(size, wght=850, wdth=112):
    f=ImageFont.truetype(HERE+'../../fonts/archivo-latin.woff2', size)
    try: f.set_variation_by_axes([wght, wdth])
    except Exception as e: print(e)
    return f
def card(bg,W,H,s,key,top,bot,sw,x,y):
    im=Image.open(U+key+'-image.png').convert('RGB')
    im=im.crop((0,int(im.height*top),im.width,int(im.height*bot)))
    sh=int(im.height*sw/im.width); im=im.resize((sw,sh),Image.LANCZOS); r=int(48*s)
    mask=Image.new('L',(sw,sh),0); ImageDraw.Draw(mask).rounded_rectangle([0,0,sw-1,sh-1],r,fill=255)
    sh_=Image.new('L',(W,H),0); ImageDraw.Draw(sh_).rounded_rectangle([x,y+int(18*s),x+sw,y+sh+int(18*s)],r,fill=120)
    sh_=sh_.filter(ImageFilter.GaussianBlur(int(36*s)))
    bg.paste(Image.new('RGB',(W,H),(20,40,70)),(0,0),sh_); bg.paste(im,(x,y),mask)
def make(W,H,idx,key,l1,l2,bot=1.0):
    # sky background, as the site's day band: blue overhead to peach low
    bg=Image.new('RGB',(W,H)); d=ImageDraw.Draw(bg)
    top=(134,198,242); mid=(196,228,250); low=(251,227,196)
    for y in range(H):
        t=y/H
        if t<.58: a=t/.58; c=tuple(int(top[i]+(mid[i]-top[i])*a) for i in range(3))
        else: a=(t-.58)/.42; c=tuple(int(mid[i]+(low[i]-mid[i])*a) for i in range(3))
        d.line([(0,y),(W,y)],fill=c)
    s=W/1206
    size=92; ink=(22,24,27)
    while max(d.textlength(t,font=font(int(size*s))) for t in (l1,l2)) > W*0.88: size-=2
    f=font(int(size*s))
    for i,line in enumerate((l1,l2)):
        w=d.textlength(line,font=f); d.text(((W-w)/2,int((150+i*108)*s)),line,font=f,fill=ink)
    if key=='2298be65':
        # one long screen: the coaster page's top (name, photo) with its stats
        # stitched straight under it, as if the page were scrolled in one shot
        A=Image.open(U+'4f201867-image.png').convert('RGB'); B=Image.open(U+'2298be65-image.png').convert('RGB')
        A=A.crop((0,int(A.height*0.066),A.width,int(A.height*0.684))); B=B.crop((0,int(B.height*0.143),B.width,int(B.height*0.66)))
        im=Image.new('RGB',(A.width,A.height+B.height),(245,245,243)); im.paste(A,(0,0)); im.paste(B,(0,A.height))
        room=H-int(420*s)-int(60*s); sw=min(int(W*0.84), int(im.width*room/im.height)); sh=int(im.height*sw/im.width)
        im=im.resize((sw,sh),Image.LANCZOS); x=(W-sw)//2; y=int(420*s); r=int(56*s)
        mask=Image.new('L',(sw,sh),0); ImageDraw.Draw(mask).rounded_rectangle([0,0,sw-1,sh-1],r,fill=255)
        sh_=Image.new('L',(W,H),0); ImageDraw.Draw(sh_).rounded_rectangle([x,y+int(18*s),x+sw,y+sh+int(18*s)],r,fill=110)
        sh_=sh_.filter(ImageFilter.GaussianBlur(int(36*s)))
        bg.paste(Image.new('RGB',(W,H),(20,40,70)),(0,0),sh_); bg.paste(im,(x,y),mask)
        bg.save(OUT+'%dx%d-%d.png'%(W,H,idx)); return
    # the screenshot: status bar cropped off, rounded, shadowed
    im=Image.open(U+key+'-image.png').convert('RGB')
    im=im.crop((0,int(im.height*0.066),im.width,int(im.height*bot)))
    sw=int(W*0.84); sh=int(im.height*sw/im.width); im=im.resize((sw,sh),Image.LANCZOS)
    x=(W-sw)//2; y=int(420*s); r=int(56*s)
    mask=Image.new('L',(sw,sh),0); ImageDraw.Draw(mask).rounded_rectangle([0,0,sw-1,sh-1],r,fill=255)
    sh_=Image.new('L',(W,H),0); ImageDraw.Draw(sh_).rounded_rectangle([x,y+int(18*s),x+sw,y+sh+int(18*s)],r,fill=110)
    sh_=sh_.filter(ImageFilter.GaussianBlur(int(36*s)))
    bg.paste(Image.new('RGB',(W,H),(20,40,70)),(0,0),sh_)
    bg.paste(im,(x,y),mask)
    bg.save(OUT+'%dx%d-%d.png'%(W,H,idx))
for i,(k,a,b,bot) in enumerate(SHOTS,1):
    make(1206,2622,i,k,a,b,bot); make(1320,2868,i,k,a,b,bot)
# Google Play: the long side may be at most twice the short one, and these are
# 2.17:1 — each is fitted into 1206x2412, the side strips filled from its own edge.
for i in range(1,10):
    im=Image.open(OUT+'1206x2622-%d.png'%i).convert('RGB'); nh=2412; nw=round(1206*nh/2622)
    s_=im.resize((nw,nh),Image.LANCZOS); c=Image.new('RGB',(1206,2412)); off=(1206-nw)//2
    c.paste(s_.crop((0,0,1,nh)).resize((off,nh)),(0,0)); c.paste(s_,(off,0))
    c.paste(s_.crop((nw-1,0,nw,nh)).resize((1206-nw-off,nh)),(off+nw,0))
    c.save(HERE+'../play-assets/phone-%d.png'%i)
print('ok')
