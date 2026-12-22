# 원정 화면의 은하 — 원반 좌표에서 나선 팔·먼지 띠·별 형성 구역을 계산하고 기울여 투영한다.
# TILT·ROLL·PITCH·TURN은 index.html의 항로와 같은 값이다. 바꾸면 둘을 함께 바꾼다.
# 실행: python galaxy.py galaxy.png && cwebp -q 80 -m 6 -sharp_yuv galaxy.png -o galaxy.webp (numpy·scipy·ffmpeg 필요)
import numpy as np, sys, subprocess
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
rng=np.random.default_rng(41)
W,H=2000,1360; R=930.; TILT,ROLL=.5,-.3; PITCH,TURN=.29,-.62
def noise(shape,octaves,base=4,gain=.55):
    out=np.zeros(shape);amp=1;tot=0
    for o in range(octaves):
        k=base*2**o
        g=rng.random((k+3,k+3))
        yy=np.linspace(0,k,shape[0]);xx=np.linspace(0,k,shape[1])
        Y,X=np.meshgrid(yy,xx,indexing='ij')
        out+=amp*map_coordinates(g,[Y,X],order=3,mode='nearest');tot+=amp;amp*=gain
    return out/tot
Y,X=np.mgrid[0:H,0:W].astype(float)
u=(X-W/2)/R;v=(Y-H/2)/R
c,s=np.cos(-ROLL),np.sin(-ROLL)
x=u*c-v*s;y=(u*s+v*c)/TILT
r=np.hypot(x,y)+1e-6;th=np.arctan2(y,x)
# 원반 좌표에서 읽는 잡음(팔을 따라 늘어난 결)
N=1400
polar=noise((N,N),7,5,.62);fine=noise((N,N),7,14,.66);knots=noise((N,N),6,22,.7)
def disk(field,twist=1.):
    phase=(th-(TURN-np.log(r)/PITCH)*twist)%(2*np.pi)/(2*np.pi)*(N-1)
    return map_coordinates(field,[np.clip(np.log(r+.02)+4,0,4.2)/4.2*(N-1),phase],order=1,mode='wrap')
def plane(field,k=.42):return map_coordinates(field,[(y*k+.5)*(N-1),(x*k+.5)*(N-1)],order=1,mode='reflect')
warp=(plane(polar)-.5)*1.5+(plane(fine)-.5)*.55
arm=np.angle(np.exp(2j*(th-(TURN-np.log(r)/PITCH)+warp*.55)))/2   # 가장 가까운 팔까지의 각
near=lambda off,wid:np.exp(-((np.angle(np.exp(2j*(th-(TURN-np.log(r)/PITCH)+warp*.55-off)))/2)/wid)**2)
fall=np.exp(-r/.42)*(1-np.clip((r-.92)/.26,0,1)**2)*(r<1.18)
edge=np.clip((1.16-r)/.34,0,1)
gas=plane(fine,.5);lump=plane(knots,.5)
armlight=near(0,.42+.1*r)*(.35+1.5*np.clip(gas-.28,0,1)**1.3)
spur=np.clip(plane(polar,.9)-.42,0,1)*1.6
blue=(armlight*1.35+spur*.24+.09)*np.exp(-r/.62)*edge*np.clip(r/.16,0,1)**1.2
old=np.exp(-r/.21)*.9+np.exp(-(r/.105)**1.25)*1.9+fall*.16
bar=np.exp(-((x*np.cos(.7)+y*np.sin(.7))/.2)**2-((-x*np.sin(.7)+y*np.cos(.7))/.075)**2)*.5
hii=near(-.05,.2)*np.clip(lump-.61,0,1)**1.4*26*edge*np.clip((r-.2)/.16,0,1)*np.exp(-r/1.1)
rgb=np.zeros((H,W,3))
for i,(b,o,h) in enumerate(zip((.42,.63,1.18),(1.12,.83,.55),(1.25,.36,.52))):rgb[...,i]=blue*b*1.5+(old+bar)*o*.62+h*hii*.42
# 먼지: 팔 안쪽 가장자리와 가지. 빛을 곱으로 가린다(파랑이 더 많이 막힌다)
lane=(near(-.27,.085)*np.clip(gas-.3,0,1)*2.6+near(-.33,.2)*np.clip(lump-.42,0,1)*3.4)+np.clip(plane(fine,1.1)-.56,0,1)*3.2*np.exp(-r/.75)
lane*=np.clip((r-.05)/.12,0,1)*edge
lane=gaussian_filter(lane,1.3)
for i,k in enumerate((1.05,1.45,1.95)):rgb[...,i]*=np.exp(-lane*k)
# 별: 원반을 채우는 점 + 밝은 별 몇 개의 번짐
def stars(n,bright,spread):
    layer=np.zeros((H,W,3))
    q=rng.random(n*3);rad=rng.gamma(1.9,.21,n*3)
    ok=(rad<1.14);rad=rad[ok][:n];q=q[ok][:n]
    side=rng.integers(0,2,len(rad))*np.pi
    ang=np.where(rng.random(len(rad))<.72,TURN-np.log(rad)/PITCH+side+rng.normal(0,spread,len(rad)),q*2*np.pi)
    px=np.cos(ang)*rad;py=np.sin(ang)*rad*TILT+rng.normal(0,.007,len(rad))
    C,Z=np.cos(ROLL),np.sin(ROLL)
    ix=((px*C-py*Z)*R+W/2).astype(int);iy=((px*Z+py*C)*R+H/2).astype(int)
    keep=(ix>1)&(ix<W-2)&(iy>1)&(iy<H-2);ix,iy,rad=ix[keep],iy[keep],rad[keep]
    m=bright*rng.pareto(2.1,len(ix)).clip(0,14)
    warm=rng.random(len(ix))<np.clip(.75-rad*.8,.12,1)
    col=np.where(warm[:,None],[1.15,.86,.56],[.7,.86,1.25])
    np.add.at(layer,(iy,ix),col*m[:,None])
    return layer
dim=np.exp(-lane*1.1)[...,None]
pts=stars(150000,.10,.3)*dim+stars(9000,.42,.24)*(.35+.65*dim)
rgb+=gaussian_filter(pts,(.75,.75,0))*1.6+gaussian_filter(pts,(3.2,3.2,0))*1.5
glow=gaussian_filter(np.clip(rgb-.55,0,None),(26,26,0))
rgb+=glow*.75
rgb=1-np.exp(-rgb*1.55)
lum=rgb.max(-1);alpha=np.clip(lum*1.5,0,1)**.9
fade=np.clip(np.minimum.reduce([X,W-1-X,Y,H-1-Y])/70,0,1);alpha*=fade
col=np.where(alpha[...,None]>1e-3,rgb/np.maximum(alpha,1e-3)[...,None],0).clip(0,1)
out=(np.clip(col**(1/1.12)*alpha[...,None]*255+rng.random((H,W,1))*.9,0,255)).astype(np.uint8)
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-i','-','-vf','scale=1100:-2:flags=lanczos',sys.argv[1]],input=out.tobytes(),check=True)
