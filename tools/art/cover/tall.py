"""직접 그린 좁고 높은 글자(ACCRETION용). 거리장으로 돌려준다."""
import numpy as np
CAP=360; T=60; GAP=20; B=T*.86
u=np.minimum; i=np.maximum
def box(x,y,x0,y0,x1,y1): return i(i(x0-x,x-x1),i(y0-y,y-y1))
def seg(x,y,ax,ay,bx,by,t): dx,dy=bx-ax,by-ay; return np.abs((x-ax)*dy-(y-ay)*dx)/np.hypot(dx,dy)-t/2
def rbox(x,y,x0,y0,x1,y1,r):
    qx,qy=np.abs(x-(x0+x1)/2)-(x1-x0)/2+r,np.abs(y-(y0+y1)/2)-(y1-y0)/2+r
    return np.hypot(i(qx,0),i(qy,0))+u(i(qx,qy),0)-r
def glyph(c,x,y):
    H_=CAP
    if c=='A':
        wd=176; d=u(seg(x,y,T*.5,H_,wd/2-4,0,T),seg(x,y,wd-T*.5,H_,wd/2+4,0,T)); d=i(d,box(x,y,-9,0,wd+9,H_)); d=u(d,box(x,y,wd/2-34,0,wd/2+34,30))
        return u(d,box(x,y,34,H_*.66,wd-34,H_*.66+B*.8)),wd
    if c in 'CO':
        wd=160; d=i(rbox(x,y,0,0,wd,H_,80),-rbox(x,y,T,B,wd-T,H_-B,80-T))
        return (i(d,-box(x,y,wd-T-6,H_*.36,wd+9,H_*.64)) if c=='C' else d),wd
    if c=='R':
        wd=164; m=H_*.56; d=i(rbox(x,y,-90,0,wd-4,m,74),-rbox(x,y,-90,B,wd-4-T,m-B,74-B*.9)); d=i(d,-x); d=u(d,box(x,y,0,0,T,H_))
        return u(d,i(seg(x,y,wd-T*1.02,m-30,wd-T*.42,H_,T*1.02),box(x,y,0,m-30,wd+20,H_))),wd
    if c=='E': wd=138; return u(box(x,y,0,0,T,H_),u(box(x,y,0,0,wd,B),u(box(x,y,0,H_-B,wd,H_),box(x,y,0,H_/2-B/2,wd-14,H_/2+B/2)))),wd
    if c=='T': wd=152; return u(box(x,y,0,0,wd,B),box(x,y,wd/2-T/2,0,wd/2+T/2,H_)),wd
    if c=='I': return box(x,y,0,0,T,H_),T
    if c=='H': wd=166; return u(u(box(x,y,0,0,T,H_),box(x,y,wd-T,0,wd,H_)),box(x,y,0,H_/2-B/2,wd,H_/2+B/2)),wd
    if c=='U': wd=164; return i(i(rbox(x,y,0,-120,wd,H_,80),-rbox(x,y,T,-120,wd-T,H_-B,80-T)),-y),wd
    if c==' ': return np.full(np.broadcast(x,y).shape,9e3),34
    if c=='S':
        wd=158; m=H_*.485; up=i(rbox(x,y,0,0,wd,m+B/2,78),-rbox(x,y,T,B,wd-T,m-B/2,78-T)); up=i(up,-box(x,y,wd-T-6,H_*.30,wd+9,H_)); up=u(up,box(x,y,60,m-B/2,wd-70,m+B/2))
        lo=i(rbox(x,y,0,m-B/2,wd,H_,78),-rbox(x,y,T,m+B/2,wd-T,H_-B,78-T)); lo=i(lo,-box(x,y,-9,0,T+6,H_*.69)); return u(up,lo),wd
    if c=='N': wd=172; return u(u(box(x,y,0,0,T,H_),box(x,y,wd-T,0,wd,H_)),i(seg(x,y,T*.55,0,wd-T*.55,H_,T*.98),box(x,y,0,0,wd,H_))),wd
KERN=[-6,0,0,0,-6,0,0,0]
def word(X,Y,width,top,cx=800,text='ACCRETION'):
    """제목의 거리장. 폭 width에 맞추고 위쪽 끝을 top에 둔다. 높이도 돌려준다."""
    z=np.zeros((1,1)); ws=[glyph(c,z,z)[1] for c in text]; total=sum(ws)+GAP*(len(ws)-1)+sum(KERN[:len(ws)-1]); s=width/total
    x,y=(X-cx)/s+total/2,(Y-top)/s; d=np.full(X.shape,9e3); at=0
    for n,(c,wd) in enumerate(zip(text,ws)): d=u(d,glyph(c,x-at,y)[0]); at+=wd+GAP+(KERN[n] if n<len(ws)-1 else 0)
    return d*s,CAP*s
