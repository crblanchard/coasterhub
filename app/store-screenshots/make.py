# Draft App Store screenshots (2026-11-29): Carter's phone screenshots, status bar cropped, on the site's day sky with a headline.
# Needs archivo.ttf (fonts/archivo-latin.woff2 converted with fontTools) beside it and the originals at U; outputs both iPhone sizes.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
U='/root/.claude/uploads/4713fb76-a332-53c2-bedd-8d3426d4659f/'
OUT='/workspace/coasterhub/app/store-screenshots/'
SHOTS=[('07c48284','All your credits,','in one place'),
       ('eff9312f','See what everyone','ranks #1'),
       ('4f201867','Every coaster,','every stat'),
       ('b0643753','Know every park','before you go'),
       ('da0484ca','Plan a trip around','new credits'),
       ('bfb5c7a3','Your count, your','rankings, your profile')]
def font(size, wght=850, wdth=112):
    f=ImageFont.truetype('archivo.ttf', size)
    try: f.set_variation_by_axes([wght, wdth])
    except Exception as e: print(e)
    return f
def make(W,H,idx,key,l1,l2):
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
    # the screenshot: status bar cropped off, rounded, shadowed
    im=Image.open(U+key+'-image.png').convert('RGB')
    im=im.crop((0,int(im.height*0.066),im.width,im.height))
    sw=int(W*0.84); sh=int(im.height*sw/im.width); im=im.resize((sw,sh),Image.LANCZOS)
    x=(W-sw)//2; y=int(420*s); r=int(56*s)
    mask=Image.new('L',(sw,sh),0); ImageDraw.Draw(mask).rounded_rectangle([0,0,sw-1,sh-1],r,fill=255)
    sh_=Image.new('L',(W,H),0); ImageDraw.Draw(sh_).rounded_rectangle([x,y+int(18*s),x+sw,y+sh+int(18*s)],r,fill=110)
    sh_=sh_.filter(ImageFilter.GaussianBlur(int(36*s)))
    bg.paste(Image.new('RGB',(W,H),(20,40,70)),(0,0),sh_)
    bg.paste(im,(x,y),mask)
    bg.save(OUT+'%dx%d-%d.png'%(W,H,idx))
for i,(k,a,b) in enumerate(SHOTS,1):
    make(1206,2622,i,k,a,b); make(1320,2868,i,k,a,b)
print('ok')
