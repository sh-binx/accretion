// node scripts/render-keys.mjs — 시작 단추와 주 단추의 빛 재질을 그려 index.html에 넣는다
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const page=new URL('../index.html',import.meta.url),dir=mkdtempSync(tmpdir()+'/accretion-keys-')

// 원반의 빛이 왼쪽 구멍으로 빨려 드는 단추. well이 거짓이면 빛만 흐르는 판이다.
function drawKey(canvas,w,h,well){
 let seed=4127
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const tex=Float32Array.from({length:65536},random),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
 const step=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
 const noise=(x,y)=>{
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,s=a*a*(3-2*a),t=b*b*(3-2*b),at=(p,q)=>tex[(p&255)+((q&255)<<8)]
  return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t
 }
 // 잔불 → 주황 → 호박 → 흰 열. 제목 원반의 앞면과 같은 색 순서다.
 const ramp=[[0,58,12,5],[.16,150,42,12],[.34,226,92,28],[.55,255,158,72],[.76,255,216,158],[1,255,250,238]]
 const tone=t=>{t=clamp(t,0,.9999);let k=1;while(ramp[k][0]<t)k++
  const a=ramp[k-1],b=ramp[k],f=(t-a[0])/(b[0]-a[0]);return [1,2,3].map(n=>a[n]+(b[n]-a[n])*f)}
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h)
 const cy=h*.47,half=h*(well?.375:.5),cx=h*.5,R=h*.335,right=w-(well?h*.05:0),gap=R*1.2
 for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p+=4){
  const dx=x+.5-cx,dy=y+.5-cy,r=Math.hypot(dx,dy)
  let red=0,green=0,blue=0,alpha=0
  const over=(c,a)=>{const k=a+alpha*(1-a);if(k<=0)return
   red=(c[0]*a+red*alpha*(1-a))/k;green=(c[1]*a+green*alpha*(1-a))/k;blue=(c[2]*a+blue*alpha*(1-a))/k;alpha=k}
  const u=well?clamp((x-cx-R)/(right-cx-R)):x/w
  // 구멍에 가까울수록 빛줄기가 가늘게 모인다
  const pinch=well?step(0,.42,u):1,mid=well?(1-pinch)*h*.075:0,width=well?half*(.3+.7*pinch):half
  const v=(dy-mid)/width,q=v+(noise(u*3.4,v*2+7)-.5)*.16
  const lane=noise(u*2.6+3,q*7+40)*.45+noise(u*6+9,q*24+80)*.33+noise(u*13+2,q*72+10)*.22
  const hair=Math.pow(noise(u*9+20,q*46+60),7)
  const core=1/(1+Math.pow(Math.abs(v)*1.32,2.6))
  let heat=.24+core*(.8-.2*u)+(lane-.5)*(.2+.2*core)+hair*.36
  heat+=well?(1-pinch)*.12*core:0
  if(well){
   // 판. 왼쪽 끝은 구멍을 따라 오목하고 오른쪽 끝은 볼록하다
   const bow=(dy/half)**2*h*.05
   const c=h*.075,ex=c-(right-bow-x),ey=c-(half-Math.abs(dy)),edge=ex>0&&ey>0?c-Math.hypot(ex,ey):Math.min(half-Math.abs(dy),right-bow-x)
   const inside=Math.min(edge,r-gap)
   if(x>cx){const a=clamp(inside/1.4+.5)
    if(a>0){const lip=clamp(1-inside/3.2);over(tone(heat+(dy<0?lip*.5:-lip*.3)).map(n=>n+(random()-.5)*7),a)}}
   // 뒤로 돌아 올라간 빛의 고리와 그림자
   const angle=Math.atan2(dy,dx),side=.5+.5*Math.cos(angle),halo=Math.exp(-Math.max(0,r-R)/(R*.13))
   if(r>=R-1.5&&r<gap*1.1){const s=clamp(halo*(.5+.75*side)*(.75+.5*noise(angle*5+40,(r-R)*.2)));over(tone(.3+s*.75),clamp(s*1.5)*clamp((r-R+1.5)/1.5)*(1-step(gap*.98,gap*1.1,r)))}
   if(r<R+.8)over([2,1,3],clamp(R-r+.5))
   const ring=Math.exp(-(((r-R)/(h*.0085))**2));over(tone(.62+.4*side),clamp(ring*(.55+.6*side)))
   // 원반의 앞면이 구멍 앞을 가로지르며 왼쪽 끝에서 사그라든다
   const t=(dx+R*1.28)/(R*2.6)
   if(t>0&&t<1.02){
    const line=h*(.075+.06*Math.sin(Math.PI*clamp(t))),thick=h*(.012+.05*step(0,1,t))
    const n=(dy-line)/thick,glow=Math.exp(-n*n)*step(0,.35,t)
    const grain=.65+.7*noise(dx*.02,n*3.2+50)
    over(tone(.35+glow*.75*(.5+.5*t)*grain),clamp(glow*grain*1.25)*(1-step(.94,1.02,t)*step(gap*.97,gap,r)))
   }
  }else over(tone(heat).map(n=>n+(random()-.5)*7),1)
  img.data[p]=red;img.data[p+1]=green;img.data[p+2]=blue;img.data[p+3]=alpha*255
 }
 ctx.putImageData(img,0,0)
}

const browser=await webkit.launch()
try{
 const tab=await browser.newPage();let html=readFileSync(page,'utf8')
 for(const [name,w,h,well,args] of [['key',888,240,true,['-q','84','-alpha_q','90']],['plasma',640,150,false,['-q','80']]]){
  const png=await tab.evaluate(`(()=>{const c=document.createElement('canvas');(${drawKey})(c,${w},${h},${well});return c.toDataURL().split(',')[1]})()`)
  writeFileSync(dir+'/a.png',Buffer.from(png,'base64'))
  execFileSync('cwebp',['-quiet',...args,dir+'/a.png','-o',dir+'/a.webp'])
  const slot=new RegExp('--'+name+':url\\(data:image/webp;base64,[^)]*\\)')
  assert.match(html,slot)
  html=html.replace(slot,'--'+name+':url(data:image/webp;base64,'+readFileSync(dir+'/a.webp').toString('base64')+')')
 }
 writeFileSync(page,html)
}finally{rmSync(dir,{recursive:true,force:true});await browser.close()}
