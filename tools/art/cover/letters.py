"""tall.py 의 글자에 나머지 글자를 더하고 한 줄을 놓는다."""
import numpy as np, tall
from tall import box,seg,rbox,u,i,T,B,CAP,GAP
H=CAP
def _spine():
    a=T/2; w=158; r=(w-T)/2; pts=[(w-a,H*.27)]
    pts+=[(w/2+r*np.cos(q),a+r-r*np.sin(q)) for q in np.linspace(0,np.pi,13)]
    p0,p1,p2,p3=(a,H*.30),(a,H*.52),(w-a,H*.46),(w-a,H*.70)
    pts+=[tuple((1-v)**3*np.array(p0)+3*(1-v)**2*v*np.array(p1)+3*(1-v)*v*v*np.array(p2)+v**3*np.array(p3)) for v in np.linspace(0,1,15)]
    pts+=[(w/2+r*np.cos(q),H-a-r-r*np.sin(q)) for q in np.linspace(0,-np.pi,13)]
    return pts+[(a,H*.73)]
def _path(x,y,pts):
    d=np.full(np.broadcast(x,y).shape,9e9)
    for (ax,ay),(bx,by) in zip(pts,pts[1:]):
        dx,dy=bx-ax,by-ay; L=dx*dx+dy*dy
        if L<1e-9: continue
        v=np.clip(((x-ax)*dx+(y-ay)*dy)/L,0,1); d=u(d,(x-ax-v*dx)**2+(y-ay-v*dy)**2)
    return np.sqrt(d)-T/2
def glyph(c,x,y):
    if c=='S':
        wd=158; d=_path(x,y,_spine()); d=i(d,-box(x,y,wd/2+6,H*.27,wd+9,H*.365)); return i(d,-box(x,y,-9,H*.635,wd/2-6,H*.73)),wd
    if c=='G':
        wd=160; d=i(rbox(x,y,0,0,wd,H,80),-rbox(x,y,T,B,wd-T,H-B,80-T)); d=i(d,-box(x,y,wd-T-6,H*.33,wd+9,H*.50))
        return u(d,u(box(x,y,wd/2+4,H*.50,wd,H*.50+B*.86),box(x,y,wd-T,H*.50,wd,H*.80))),wd
    if c=='D': wd=164; d=i(i(rbox(x,y,-90,0,wd,H,80),-rbox(x,y,-90,B,wd-T,H-B,80-T)),-x); return u(d,box(x,y,0,0,T,H)),wd
    if c=='K':
        wd=172; up=i(seg(x,y,wd-T*.52,0,T*.72,H*.62,T),box(x,y,T-2,0,wd+20,H)); lo=i(seg(x,y,T*1.28,H*.36,wd-T*.42,H,T),box(x,y,T-2,H*.36,wd+20,H))
        return u(box(x,y,0,0,T,H),u(up,lo)),wd
    if c=='W':
        wd=258; t=T*.9; d=u(u(seg(x,y,t*.5,0,76,H,t),seg(x,y,wd/2-4,0,84,H,t)),u(seg(x,y,wd/2+4,0,wd-84,H,t),seg(x,y,wd-t*.5,0,wd-76,H,t)))
        return i(d,box(x,y,-9,0,wd+9,H)),wd
    if c in 'BPR' and c!='R':
        wd=164; m=H*(.5 if c=='B' else .58); a=i(rbox(x,y,-90,0,wd-(8 if c=='B' else 2),m+(B/2 if c=='B' else 0),74),-rbox(x,y,-90,B,wd-(8 if c=='B' else 2)-T,m-(B/2 if c=='B' else B),74-B*.9)); d=u(i(a,-x),box(x,y,0,0,T,H))
        if c=='B': d=u(d,i(i(rbox(x,y,-90,m-B/2,wd,H,78),-rbox(x,y,-90,m+B/2,wd-T,H-B,78-T)),-x))
        return d,wd
    if c=='L': wd=134; return u(box(x,y,0,0,T,H),box(x,y,0,H-B,wd,H)),wd
    if c=='Y':
        wd=180; d=u(seg(x,y,T*.5,0,wd/2,H*.60,T),seg(x,y,wd-T*.5,0,wd/2,H*.60,T)); return u(i(d,box(x,y,-9,0,wd+9,H*.62)),box(x,y,wd/2-T/2,H*.50,wd/2+T/2,H)),wd
    return tall.glyph(c,x,y)
TIGHT={'LA':-4,'AP':-2,'TA':-26,'AT':-26,'YS':0,'RY':-10,'LL':0,'WD':0,'DA':-6,'OW':-6,'PS':0,'AR':-4,'SA':-6,'TO':-6}
def measure(t):
    z=np.zeros((1,1)); ws=[glyph(c,z,z)[1] for c in t]; ks=[TIGHT.get(t[n:n+2],0) for n in range(len(t)-1)]; return ws,ks,sum(ws)+GAP*(len(t)-1)+sum(ks)
def line(X,Y,t,s,left,top):
    ws,ks,_=measure(t); x,y=(X-left)/s,(Y-top)/s; d=np.full(X.shape,9e3); at=0
    for n,(c,wd) in enumerate(zip(t,ws)): d=u(d,glyph(c,x-at,y)[0]); at+=wd+GAP+(ks[n] if n<len(ks) else 0)
    return d*s
