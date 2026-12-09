# Draws the hero skyline, skyline-(paint-)day.svg / skyline-(paint-)night.svg:
#   python3 tools/make-skyline.py <outdir>
# Carter, 2026-12-01: "a skyline ... that has steel vengeance top thrill dragster
# and millennium force at actual dimensions and angles. And a 300 ft S&S shot
# tower with three triangular posts ... They should overlap a bit because they're
# so large ... make dimensions accurate so it looks realistic."
#
# So everything here is laid out in FEET and drawn at one scale (S_ units a foot,
# Top Thrill Dragster's 420 ft filling the picture's height). Left to right:
#   - Steel Vengeance, side on: 205 ft lift, 200 ft drop at 90 degrees, and the speed
#     hill, on Mean Streak's timber structure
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
#     end on. The sides are straight up, 80 ft
#     apart, with six platforms, cross-bracing between them, and a half circle over the top.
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
SV_X=497
# The crest is a broad rounded top, not a hook (Carter, 2026-12-09: "steel
# vengeance looks bad"): at 22 ft it pinched to a point at hero size.
SV_R=42
_c=205-SV_R*(1-math.cos(math.radians(45)))           # where the lift meets the crest
SV=run(SV_X,14,45,[('L',(_c-14)/math.sin(math.radians(45))),
    ('A',SV_R,-135),                                 # the crest, over to straight down
    ('L',205-SV_R-115-5),('A',115,90),               # 200 ft at 90 degrees; out at 74 mph
    # the speed hill, low (Carter, 2026-12-09, after a 110 ft try: "shorter again"),
    # one smooth hump with no flat top
    ('A',130,30),('A',90,-60),('A',130,30),('L',16)])  # and level, away into the trees
# ---- Millennium Force ----
MF_X=SV_X+210                                       # SV's drop crosses the foot of the lift (Carter, 2026-12-01)
cr=lambda r,a0,a1: r*(math.cos(math.radians(a0))-math.cos(math.radians(a1)))   # height lost on an arc
_c=310-cr(95,0,45)                                   # where the lift meets the crest
_d=310-cr(75,0,40)-cr(110,40,65)-cr(250,65,80)       # where the drop reaches 80 degrees
MF=run(MF_X,12,45,[('L',(_c-12)/math.sin(math.radians(45))),
    ('A',95,-45),('A',75,-40),('A',110,-25),('A',250,-15),   # the broad crest, steepening to 80 degrees
    ('L',(_d-(10+cr(165,0,80)))/math.sin(math.radians(80))),
    ('A',165,80),                                    # out at 93 mph, 10 ft off the ground
    ('L',14),('A',150,50),('L',(169-10-150*(1-math.cos(math.radians(50)))-60*(1-math.cos(math.radians(50))))/math.sin(math.radians(50))),
    ('A',60,-100),('L',36)])                         # up into the second hill, 169 ft, and over before it leaves the picture
MF_LIFT=(MF[0],(MF_X+(_c-12),_c))                    # the straight of the lift, for the lights
MF_AP=MF_X+(_c-12)+95*math.sin(math.radians(45))     # under the top of the crest
# ---- Top Thrill Dragster and the tower ----
TD_X=SV_X+800                                       # Millennium Force's second hill passes behind it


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
    hill=max((p for p in MF if p[0]>dp[0]+120),key=lambda p:p[1])   # the second hill's crest
    tower(hill[0]-4,22); S(ln(hill[0]-52,0,hill[0]-15,hill[1]-30),.9,.85)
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
    c=TD_X; SH=380                                        # the sides lean in up to the shoulders at SH, then the top hat
    hw=lambda hh: 40                                      # half the arch's width: the sides are straight up, 80 ft apart (Carter, 2026-12-01)
    for sg in (-1,1):
        S(ln(c+sg*(hw(0)-7),0,c+sg*(hw(SH)-7),SH),1.25)    # the tower's two columns, inside the track, up to the cap
        S(ln(c+sg*hw(150),150,c+sg*(hw(0)+26),0),.9,.9)   # a leg under the pull-up / pull-out
        S(ln(c+sg*(hw(88)),88,c+sg*(hw(0)+14),40),.45,.75)
    lev=[62*k for k in range(1,6)]+[SH]                   # five platforms, then the cap (drawn below)
    for a,b in zip([0]+lev,lev):
        xa,xb=hw(a)-7,hw(b)-7
        if b<SH: S(ln(c-xb,b,c+xb,b)+' '+ln(c-xb,b-5,c+xb,b-5),.6,.9)
        S(ln(c-xa,a,c+xb,b-5)+' '+ln(c+xa,a,c-xb,b-5),.4,.7)
    # Everything ties to the track (Carter, 2026-12-08: the supports "don't
    # connect to anything at the top"): a cap across the tower at the shoulders
    # that the arch stands on, a bracket out to the track at every platform,
    # and the crest's struts rising from the cap's ends.
    S(ln(c-hw(SH),SH,c+hw(SH),SH)+' '+ln(c-hw(SH),SH-5,c+hw(SH),SH-5),.75,.95)
    for b in lev[:-1]: S(ln(c-hw(b)+7,b,c-hw(b),b)+' '+ln(c+hw(b)-7,b,c+hw(b),b),.6,.9)
    S(ln(c,0,c,420-3),.35,.7)                             # the mast up the middle
    S(ln(c-hw(SH),SH,c,420-4)+' '+ln(c+hw(SH),SH,c,420-4),.45,.8)   # the struts under the crest
    S(ln(c-hw(SH)*.7,SH+28,c+hw(SH)*.7,SH+28),.4,.8)                # a tie across the arch
    S(ln(c,420,c,432),.45)
    use('track')
    A_=3.0                                                # half the gauge as drawn (a little wide, to read)
    def rails(sg,h0,h1,p0,p1):
        # two rails turning about the track's centre line from angle p0 to p1.
        # Drawn alike, the rails of a twist crossed and read as two tracks
        # winding round each other, a double helix (Carter, 2026-12-09). So the
        # rail turned away from us is faint, and ties join the pair every few
        # feet: one ribbon of track turning, not two.
        n=max(2,int(abs(h1-h0)/3))
        at=lambda i,r:(X(c+sg*hw(h0+(h1-h0)*i/n)+r*A_*math.cos(math.radians(p0+(p1-p0)*i/n))),Y(h0+(h1-h0)*i/n))
        for r in (-1,1):
            for i in range(n):
                f=round(2*(1+r*math.sin(math.radians(p0+(p1-p0)*(i+.5)/n))))/4   # 0 at the back .. 1 at the front, four steps
                S('M%.1f %.1f L%.1f %.1f'%(at(i,r)+at(i+1,r)),.55+.5*min(1,f*2),.4+.6*min(1,f*2))
        if p0!=p1:
            for i in range(0,n+1,2): S('M%.1f %.1f L%.1f %.1f'%(at(i,-1)+at(i,1)),.45,.8)
    # going up, on the left: face on, then a quarter turn between 230 and 330 ft
    rails(-1,4,230,0,0); rails(-1,230,330,0,90)
    S(ln(c-hw(330),330,c-hw(SH),SH),1.5)
    arch=[(c-40*math.cos(math.radians(a)),SH+40*math.sin(math.radians(a))) for a in range(0,181,3)]
    S(poly(arch),1.5)
    # coming down, on the right: three quarter turns from 330 ft, then face on
    S(ln(c+hw(SH),SH,c+hw(330),330),1.5)
    rails(1,330,128,90,360); rails(1,128,4,0,0)
    if light:
        L(ln(c-hw(4),4,c-hw(SH),SH),X(SH-4),part='coaster'); L(poly(arch),plen(arch),part='coaster'); L(ln(c+hw(SH),SH,c+hw(4),4),X(SH-4),part='coaster')
        beacons.append((X(c),Y(432)-2))

    # ---------- Steel Vengeance (in front) ----------
    use('wood')
    st=top(SV); x0=min(st); x1=max(st)-2
    BAY=15                                                # bents every 15 ft, ledgers the same: a square grid
                                                          # (9.5 drew a solid mesh at hero size, 2026-12-09)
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

    # ---------- treeline: low along the floor, a little higher between the rides ----------
    def env(x):
        return (4+3.5*math.exp(-((x-X(SV_X+30))/16)**2)+3*math.exp(-((x-X(SV_X+600))/22)**2)
                +4*math.exp(-((x-X(TD_X+110))/14)**2))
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
# What index.html needs (the December lights along Millennium Force's lift):
(ax,ah),(bx,bh)=MF_LIFT
print('lift  %.1f %.1f -> %.1f %.1f'%(X(ax),Y(ah),X(bx),Y(bh)))
