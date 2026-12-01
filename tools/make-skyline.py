# Draws the hero skyline, skyline-(paint-)day.svg / skyline-(paint-)night.svg:
#   python3 tools/make-skyline.py <outdir>
# Carter, 2026-12-01: "a skyline ... that has steel vengeance top thrill dragster
# and millennium force at actual dimensions and angles. And a 300 ft S&S shot
# tower with three triangular posts ... They should overlap a bit because they're
# so large ... make dimensions accurate so it looks realistic."
#
# So everything here is laid out in FEET and drawn at one scale (S_ units a foot,
# Top Thrill Dragster's 420 ft filling the picture's height). Left to right:
#   - Steel Vengeance, side on: 205 ft lift, 200 ft drop at 90 degrees, the speed
#     hill and the 116 ft outward-banked hill, on Mean Streak's timber structure
#     (the lift's 45 degrees is an estimate; no source gives it);
#   - Millennium Force, side on: 310 ft, a 45 degree cable lift, a broad crest
#     and a 300 ft drop that steepens to 80 degrees, standing on its lattice
#     towers: four under the lift, one under the far shoulder of the crest, a
#     slender pylon and a strut on the drop, and the truss that ties them all
#     together a third of the way up (measured off a side-on photo from the
#     car park). No overbanked turn: the track pulls out into the trees;
#   - Top Thrill Dragster's 420 ft top hat, seen along the launch track. The track
#     twists 90 degrees going up and 270 coming down, so the top hat stands ACROSS
#     the launch: from here it is a tall arch, and the pull-up and pull-out are
#     end on. The tower tapers, about 100 ft across at the ground and 60 at the
#     shoulders, with six platforms, cross-bracing between them and a train on top;
#   - a 300 ft S&S tower complex: three lattice masts on a triangle (the back one
#     drawn lighter) under a pointed crown, a carriage on each.
# Pull-out radii come from the rides' speeds at about 4 g; nothing is stretched to
# fit, the rides overlap instead. A low treeline hides the feet.
# index.html's train run and December lights read the 'rail' and 'train' paths
# (data-k) and the numbers this prints; paste those in if the picture changes.
# (The Magnum, Ferris wheel, Power Tower and WindSeeker version is in git history.)
import math, sys
W,H,G=662,200,198
S_=0.445                                  # picture units per foot
X=lambda f: f*S_
Y=lambda h: G-h*S_

def run(x,h,deg,segs,step=1.5):
    """A track in feet: from (x,h) heading deg, a list of ('L',length) straights
    and ('A',radius,turn) arcs, turn in degrees, positive turning upward."""
    th=math.radians(deg); pts=[(x,h)]
    for s in segs:
        if s[0]=='L':
            n=max(1,math.ceil(s[1]/step)); d=s[1]/n
            for _ in range(n):
                x+=d*math.cos(th); h+=d*math.sin(th); pts.append((x,h))
        else:
            r,turn=s[1],math.radians(s[2]); n=max(2,math.ceil(abs(r*turn)/step)); dt=turn/n
            for _ in range(n):
                th+=dt/2; x+=r*abs(dt)*math.cos(th); h+=r*abs(dt)*math.sin(th); th+=dt/2
                pts.append((x,h))
    return pts
def top(pts):
    """The track's highest point over each foot of x: what a column stands under."""
    t={}
    for (x0,h0),(x1,h1) in zip(pts,pts[1:]):
        a,b=sorted((x0,x1))
        for xi in range(math.ceil(a),math.floor(b)+1):
            h=h0 if x1==x0 else h0+(h1-h0)*(xi-x0)/(x1-x0)
            if h>t.get(xi,-1): t[xi]=h
        for xx,hh in ((x0,h0),(x1,h1)):
            xi=round(xx)
            if hh>t.get(xi,-1): t[xi]=hh
    return t
def poly(pts): return 'M'+' L'.join('%.1f %.1f'%(X(x),Y(h)) for x,h in pts)
def plen(pts): return sum(math.dist((X(a),Y(b)),(X(c),Y(d))) for (a,b),(c,d) in zip(pts,pts[1:]))

# ---- Steel Vengeance ----
SV_X=170
_c=183+22*math.cos(math.radians(45))                 # where the lift meets the crest
SV=run(SV_X,14,45,[('L',(_c-14)/math.sin(math.radians(45))),
    ('A',22,-135),                                   # the crest, over to straight down
    ('L',63),('A',115,90),                           # 200 ft at 90 degrees; out at 74 mph
    ('A',130,28),('L',20),('A',110,-56),('L',20),    # the speed hill
    ('A',120,70),('L',(116-75*(1-math.cos(math.radians(42)))-37.0)/math.sin(math.radians(42))),
    ('A',75,-84),                                    # the outward-banked hill, 116 ft
    ('L',30)])                                       # and down the far side as it turns away
# ---- Millennium Force ----
MF_X=SV_X+430
cr=lambda r,a0,a1: r*(math.cos(math.radians(a0))-math.cos(math.radians(a1)))   # height lost on an arc
_c=310-cr(95,0,45)                                   # where the lift meets the crest
_d=310-cr(75,0,40)-cr(110,40,65)-cr(250,65,80)       # where the drop reaches 80 degrees
MF=run(MF_X,12,45,[('L',(_c-12)/math.sin(math.radians(45))),
    ('A',95,-45),('A',75,-40),('A',110,-25),('A',250,-15),   # the broad crest, steepening to 80 degrees
    ('L',(_d-(10+cr(165,0,80)))/math.sin(math.radians(80))),
    ('A',165,80),                                    # out at 93 mph, 10 ft off the ground
    ('L',20),('A',90,-8),('L',14)])                  # and away into the trees
MF_LIFT=(MF[0],(MF_X+(_c-12),_c))                    # the straight of the lift, for the lights
MF_AP=MF_X+(_c-12)+95*math.sin(math.radians(45))     # under the top of the crest
# ---- Top Thrill Dragster and the tower ----
TD_X=SV_X+1146
ST_X=SV_X+1272


def build(col,op,light=None,trees=None,bg=None,paint=None,bulbs=None):
    # paint / bulbs: a colour per part, {'track','struct','wood','train','tower'}
    # and {'coaster','tower'}; anything missing falls back to col / light, which
    # is what the plain day and night files use.
    paint=paint or {}; bulbs=bulbs or {}
    cur=[col]
    def use(part): cur[0]=paint.get(part,col)
    o=[]; groups={}
    # the line colour at its opacity, laid over the band, as one opaque colour:
    # what a filled part is painted with, so it hides whatever is behind it
    h_=lambda c:[int(c[i:i+2],16) for i in (1,3,5)]
    sol=lambda c:'#%02x%02x%02x'%tuple(round(b+(f-b)*op) for f,b in zip(h_(c),h_(bg)))
    def F(d):
        solid=sol(cur[0])
        o.append("<path d='%s' fill='%s' stroke='%s' stroke-width='.6' stroke-linejoin='round'/>"%(d,solid,solid))
    def P(d,w=1.0,a=1.0,k=None):
        # a line painted now, on its own (k names it for index.html)
        o.append("<path %sd='%s' fill='none' stroke='%s' stroke-opacity='%.2f' stroke-width='%.2f' stroke-linecap='round' stroke-linejoin='round'/>"
                 %("data-k='%s' "%k if k else '',d,cur[0],min(1,op*a),w))
    def S(d,w=1.0,a=1.0):
        # strokes of the same weight share one <path>, which keeps the file small
        k=(w,a,cur[0])
        if k not in groups: groups[k]=[]; o.append(k)
        groups[k].append(d)
    lights=[]
    def L(d,length,gap=7,w=1.9,part=None):
        # A run of lights: a dash of 0.1 and a gap, the gap evened out so a light
        # lands on both ends, pulled a hair short because a dash starting exactly
        # at the end of a path is dropped.
        n=max(1,round(length/gap)); gap=length/n-.002
        lights.append("<path d='%s' fill='none' stroke='%s' stroke-width='%.1f' stroke-dasharray='0.1 %.3f' "
                      "stroke-linecap='round'/>"%(d,bulbs.get(part,light),w,gap-.1))
    beacons=[]
    ln=lambda x0,h0,x1,h1: 'M%.1f %.1f L%.1f %.1f'%(X(x0),Y(h0),X(x1),Y(h1))
    def train(pts,at,n,k=None):
        # cars laid along the track from the point `at` feet along it, sitting on it
        CAR,GAP,UP=7.4,1.8,3.2
        acc=[0]
        for a,b in zip(pts,pts[1:]): acc.append(acc[-1]+math.dist(a,b))
        def pt(s):
            i=max(1,min(len(pts)-1,next((j for j,v in enumerate(acc) if v>=s),len(pts)-1)))
            f=(s-acc[i-1])/((acc[i]-acc[i-1]) or 1)
            return pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f, pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f
        cars=[]
        for i in range(n):
            (ax,ah),(bx,bh)=pt(at+i*(CAR+GAP)),pt(at+i*(CAR+GAP)+CAR)
            nx,nh=-(bh-ah),(bx-ax); m=math.hypot(nx,nh) or 1; nx,nh=nx/m*UP,nh/m*UP
            cars.append(ln(ax+nx,ah+nh,bx+nx,bh+nh))
        o.append("<path %sd='%s' fill='none' stroke='%s' stroke-opacity='%.2f' stroke-width='2.3'/>"
                 %("data-k='%s' "%k if k else '',' '.join(cars),paint.get('train',col),min(1,op*1.3)))

    # ---------- Millennium Force (behind) ----------
    use('struct')
    mt=top(MF); ap=MF_AP
    def tower(xc,w=28,cap=None):
        # a lattice tower: two columns up to the track, a rung every 17 ft, a cross in each panel
        xa,xb=xc-w/2,xc+w/2
        ta,tb=(cap or mt[round(xa)]-3),(cap or mt[round(xb)]-3)
        S(ln(xa,0,xa,ta)+' '+ln(xb,0,xb,tb),.7)
        hh=0
        while hh+17<min(ta,tb):
            S(ln(xa,hh+17,xb,hh+17),.4,.8); S(ln(xa,hh,xb,hh+17)+' '+ln(xa,hh+17,xb,hh),.28,.7); hh+=17
        S(ln(xa,hh,xb,min(tb,hh+17*(tb-hh)/max(1,ta-hh)) if ta>tb else tb)+' '+ln(xa,ta,xb,hh),.28,.7)
        S(ln(xa,ta,xb,tb),.5,.85)
    for dx in (-293,-208,-123,-38,56): tower(ap+dx)
    # on the drop: a lattice base, a slender pylon up to the track, and a strut from the last tower
    dp=next(p for p in MF if p[1]<193 and p[0]>ap)        # where the pylon meets the drop
    tower(dp[0],26,cap=114)
    S(ln(dp[0]-13,114,dp[0]-1,dp[1]-2)+' '+ln(dp[0]+13,114,dp[0]+1,dp[1]-2),.6,.9)
    S(ln(ap+70,172,dp[0]+3,dp[1]-3),.7,.9)
    # the truss that ties the towers together, lift to drop
    b0,b1=MF_X+(126-12),dp[0]-13
    S(ln(b0-22,100,b1,100)+' '+ln(b0,122,b1,122),.5,.85)
    z='M%.1f %.1f'%(X(b0-22),Y(100)); x=b0-22; f=1
    while x<b1-11:
        x+=11; z+=' L%.1f %.1f'%(X(x),Y(122 if f>0 else 100)); f=-f
    S(z,.26,.7)
    # the stairs beside the lift, the rail along the crest and the mast on top
    S(ln(MF_X+6,10,MF_LIFT[1][0]-2,MF_LIFT[1][1]-8),.4,.8)
    S(poly([(x,h+5) for x,h in MF if ap-60<x<ap+40 and h>280]),.35,.8); S(ln(ap,312,ap,326),.45)
    use('track'); P(poly(MF),2.0,k='rail')
    train(MF,(MF_LIFT[1][1]-12)/math.sin(math.radians(45))+95*math.radians(45)+38,9,k='train')   # just over the top
    if light:
        L(poly(MF),plen(MF),part='coaster'); beacons.append((X(ap),Y(326)-2))

    # ---------- Top Thrill Dragster ----------
    use('struct')
    c=TD_X; SH=385                                        # the sides lean in up to the shoulders at SH, then the top hat
    hw=lambda hh: 50-20*min(hh,SH)/SH                     # half the arch's width at a height: 50 ft at the ground, 30 at the shoulders
    for sg in (-1,1):
        S(ln(c+sg*(hw(0)-7),0,c+sg*(hw(SH)-7),SH+6),1.25)  # the tower's two columns, inside the track
        S(ln(c+sg*hw(150),150,c+sg*(hw(0)+26),0),.9,.9)   # a leg under the pull-up / pull-out
        S(ln(c+sg*(hw(88)),88,c+sg*(hw(0)+14),40),.45,.75)
    lev=[62*k for k in range(1,7)]                        # six platforms
    for a,b in zip([0]+lev,lev):
        xa,xb=hw(a)-7,hw(b)-7
        S(ln(c-xb,b,c+xb,b)+' '+ln(c-xb,b-5,c+xb,b-5),.6,.9)
        S(ln(c-xa,a,c+xb,b-5)+' '+ln(c+xa,a,c-xb,b-5),.4,.7)
    S(ln(c,0,c,420-3),.35,.7)                             # the mast up the middle
    S(ln(c-hw(372)+7,372,c,420-4)+' '+ln(c+hw(372)-7,372,c,420-4),.45,.8)   # the struts under the crest
    S(ln(c,420,c,432),.45)
    use('track')
    A_=3.0                                                # half the gauge as drawn (a little wide, to read)
    def rails(sg,h0,h1,p0,p1):
        # two rails turning about the track's centre line from angle p0 to p1
        n=max(2,int(abs(h1-h0)/3)); out=[]
        for r in (-1,1):
            out.append('M'+' L'.join('%.1f %.1f'%(X(c+sg*hw(h0+(h1-h0)*i/n)+r*A_*math.cos(math.radians(p0+(p1-p0)*i/n))),Y(h0+(h1-h0)*i/n)) for i in range(n+1)))
        return ' '.join(out)
    # going up, on the left: face on, then a quarter turn between 230 and 330 ft
    S(rails(-1,4,230,0,0)+' '+rails(-1,230,330,0,90),1.05)
    S(ln(c-hw(330),330,c-hw(SH),SH),1.5)
    arch=[(c-30*math.cos(math.radians(a)),SH+35*math.sin(math.radians(a))) for a in range(0,181,3)]
    S(poly(arch),1.5)
    # coming down, on the right: three quarter turns from 330 ft, then face on
    S(ln(c+hw(SH),SH,c+hw(330),330),1.5)
    S(rails(1,330,128,90,360)+' '+rails(1,128,4,0,0),1.05)
    train(list(reversed(arch)),plen(arch)/S_/2-22.1,5)    # the train on top, going over
    if light:
        L(ln(c-hw(4),4,c-hw(SH),SH),X(SH-4),part='coaster'); L(poly(arch),plen(arch),part='coaster'); L(ln(c+hw(SH),SH,c+hw(4),4),X(SH-4),part='coaster')
        beacons.append((X(c),Y(432)-2))

    # ---------- Steel Vengeance (in front) ----------
    use('wood')
    st=top(SV); x0=min(st); x1=max(st)-2
    BAY=9.5                                               # bents every 9.5 ft, ledgers the same: a square grid
    bents=[]; k=0; x=x0+2
    while x<x1:
        t=st.get(round(x))
        if t and t>7: bents.append((x,t-2,k))
        x+=BAY; k+=1
    for x,t,k in bents:
        S(ln(x,t,x,0),.6 if k%3==0 else .3,1 if k%3==0 else .8)
    hh=BAY; j=1
    while hh<205:
        seg=[]
        for x,t,k in bents+[(None,0,0)]:
            if x is not None and t>hh+1: seg.append(x); continue
            if len(seg)>1: S(ln(seg[0],hh,seg[-1],hh),.5 if j%3==0 else .26,.85 if j%3==0 else .7)
            seg=[]
        hh+=BAY; j+=1
    # batter braces: a diagonal across every third bay, three ledgers tall
    for (xa,ta,ka),(xb,tb,kb) in zip(bents,bents[3:]):
        if ka%3: continue
        lo=0; up=True
        while lo+3*BAY<min(ta,tb):
            S(ln(xa,lo if up else lo+3*BAY,xb,lo+3*BAY if up else lo),.26,.7); lo+=3*BAY; up=not up
    S(poly([(x,t+.6) for x,t,k in bents]),.5,.8)          # the cap under the track
    S(ln(SV_X+4,12,SV_X+178,186),.4,.8)                   # the lift's walkway
    use('track'); P(poly(SV),2.0)
    drop=next(i for i,p in enumerate(SV) if p[1]<150 and i>100)
    train(SV,plen(SV[:1])+sum(math.dist(a,b) for a,b in zip(SV[:drop],SV[1:drop]))+212,6)   # a train over the speed hill
    if light: L(poly(SV),plen(SV),part='coaster')

    # ---------- the S&S tower: three masts on a triangle ----------
    use('tower')
    t=ST_X; MT=258                                        # the masts' tops; crown and spire reach 300 ft
    def mast(mx,a):
        S(ln(mx-4,0,mx-4,MT)+' '+ln(mx+4,0,mx+4,MT),.75,a)
        z='M%.1f %.1f'%(X(mx-4),Y(0)); y=0; f=1
        while y<MT-8:
            y+=9; z+=' L%.1f %.1f'%(X(mx+4*f),Y(y)); f=-f
        S(z,.36,.6*a)
    car=lambda mx,hh: F('M%.1f %.1f h%.1f v%.1f h-%.1f Z'%(X(mx-8.5),Y(hh+10),X(17),X(10),X(17)))
    mast(t,.7); car(t,148)                                # the far mast, lighter
    for mx,hh in ((t-23,222),(t+23,58)): mast(mx,1); car(mx,hh)
    S(ln(t-29,MT,t+29,MT)+' '+ln(t-29,MT+7,t+29,MT+7)+' '+ln(t-29,MT,t-29,MT+7)+' '+ln(t+29,MT,t+29,MT+7),.9)
    crown='M%.1f %.1f L%.1f %.1f L%.1f %.1f'%(X(t-29),Y(MT+7),X(t),Y(290),X(t+29),Y(MT+7))
    S(crown,.9); S(ln(t-12,MT+7,t,290)+' '+ln(t+12,MT+7,t,290),.4,.7); S(ln(t,290,t,300),.7)
    if light:
        L(crown,2*math.hypot(X(29),X(290-MT-7)),4.5,part='tower'); beacons.append((X(t),Y(300)-2))

    # ---------- treeline: low along the floor, a little higher between the rides ----------
    def env(x):
        return (4+3.5*math.exp(-((x-X(SV_X+30))/16)**2)+3*math.exp(-((x-X(SV_X+600))/22)**2)
                +6*math.exp(-((x-X(MF_AP+296))/11)**2)+4*math.exp(-((x-X(ST_X-60))/16)**2))
    tr=[]; x=-4; k=0
    while x<W+8:
        r=2.2+((k*37)%7)*.4; k+=1
        tr.append("<circle cx='%.1f' cy='%.1f' r='%.1f'/>"%(x,G+2-env(x)+r,r))
        x+=r*1.05
    body='M-4 %d'%(H)+''.join(' L%.1f %.1f'%(x,G+3-env(x)+4) for x in range(-4,W+6,4))+' L%d %d Z'%(W+6,H)
    tree=("<g fill='%s' opacity='%.2f'><path d='%s'/>%s</g>"%(trees[0],trees[1],body,''.join(tr))) if trees else ''

    beac=''.join("<circle cx='%.1f' cy='%.1f' r='1.7' fill='#ff5a5f'/>"%b for b in beacons) if light else ''
    o=[x if isinstance(x,str) else
       "<path d='%s' fill='none' stroke='%s' stroke-opacity='%.2f' stroke-width='%.2f' stroke-linecap='round' stroke-linejoin='round'/>"
       %(' '.join(groups[x]),x[2],min(1,op*x[1]),x[0]) for x in o]
    return ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 %d %d'>%s%s%s%s</svg>"
            %(W,H,''.join(o),''.join(lights),beac,tree))

out=sys.argv[1] if len(sys.argv)>1 else '.'
open(out+'/skyline-day.svg','w').write(build('#0a6aa0',.55,trees=('#0a6aa0',.16),bg='#d8eafa'))
open(out+'/skyline-night.svg','w').write(build('#ffffff',.36,'#ffcc1f',trees=('#000000',.45),bg='#050b1b'))
# The painted pair every band uses (2026-11-20, "Track Paint + Lights", kept to
# two paints at Carter's word: "split steel/wood but not that many colors"):
# track and steelwork in steel teal, Steel Vengeance's timber in the wood colour.
DAY=dict(track='#0e6f78',struct='#4b8c9c',train='#16181b',wood='#b4581f',tower='#0e6f78')
open(out+'/skyline-paint-day.svg','w').write(build('#4b8c9c',.9,trees=('#2f6f5a',.2),bg='#fbe3c4',paint=DAY))
open(out+'/skyline-paint-night.svg','w').write(build('#ffffff',.36,'#ffcc1f',trees=('#000000',.45),bg='#0b0f2a',
    paint=dict(wood='#ffd9b8'),bulbs=dict(tower='#ffad5c')))
# What index.html needs (the December lights along the lift, the star on the spire):
(ax,ah),(bx,bh)=MF_LIFT
print('lift  %.1f %.1f -> %.1f %.1f'%(X(ax),Y(ah),X(bx),Y(bh)))
print('spire %.1f %.1f'%(X(ST_X),Y(300)))
