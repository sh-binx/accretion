// node scripts/render-title.mjs — 로컬 WebKit으로 생성한 자작 천체화를 포털 단일 문서에 포함
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync } from 'node:fs'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

/* 타이틀용 천체화. 빛이 휘어 올라가는 뒷면과 앞을 가로지르는 원반을
   분리해 그린다. WebKit과 cwebp로 미리 구워 저사양 기기의 시작 비용을 없앤다. */
function exposeDisk(canvas,cover){
 let seed=9173
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const tex=Float32Array.from({length:65536},random)
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  const k=(i&255)+((j&255)<<8),m=((i+1)&255)+((j&255)<<8)
  return (tex[k]*(1-a)+tex[m]*a)*(1-b)+(tex[(k+256)&65535]*(1-a)+tex[(m+256)&65535]*a)*b
 }
 const w=canvas.width=cover?.w??1920,h=canvas.height=cover?.h??w*2/3
 const centerY=cover?h*.6:h*.5
 const ctx=canvas.getContext('2d',{alpha:false}),img=ctx.createImageData(w,h)
 const radius=cover?Math.min(w*.224,h*.204):w/12,fall=x=>1/(1+x*x)
 for(let j=0,p=0;j<h;j++)for(let i=0;i<w;i++,p+=4){
  const u=(i-w*.5)/radius,v=(j-centerY)/radius
  const x=u*.944-v*.33,y=v*.944+u*.33,r=Math.sqrt(x*x+y*y)
  const ang=Math.atan2(y,x),rim=r-1
  // 찢어진 성운과 성간 먼지
  const a=x+.45*noise(x*1.4,y*1.4),b=y+.48*noise(x*1.8,y*1.8)
  const f=noise(a,b)*.4+noise(a*3,b*3)*.25+noise(a*9,b*9)*.2+noise(a*27,b*27)*.15
  const grain=random()-.5
  let gas=(f*f*f+.04*grain)*(fall((y-.3)*.7)+.4*fall(r*.35))
  let red=3+gas*62,green=7+gas*132,blue=16+gas*230
  // 강한 빛이 얇은 선과 넓은 후광으로 갈라지는 원반
  const az=Math.sin(ang*3+r*.42)*4
  const back=Math.abs(Math.sqrt(x*x+y*y*(y<0?.78:1.54))-1.1)
  const mid=y-.14-.33*fall(x*.68),d=Math.abs(mid)
  const bend=Math.min(back,d*3)
  const texture=.34+noise(az,bend*35)*.35+noise(az*6,bend*106)*.32+grain*.27
  const arc=(.5+f)*texture*(fall(back*4)*1.5+fall(back*34)*1.6)*fall(r*.45)
  const lane=noise(x*.7,d*38+x*.6)*.39+noise(x*2,d*130)*.28+noise(x*9,d*210)*.2
  const plane=(.32+lane+grain*.28)*(fall(mid*4)*.82+fall(mid*16)*1.65+fall(mid*70)*1.25)
  const front=plane*fall(x*.48)*(.9+.54*Math.cos(x*1.6+1.7))
  const ring=fall(rim*155)*2.4+fall(rim*24)*.45+fall(rim*4)*.19
  const warm=clamp(.59-x*.31,0,1)
  const shadow=clamp(1+rim*32,0,1)
  const light=(arc*.73+ring)*shadow+front+.22*fall(rim*1.6)*shadow
  const glare=light*light*16
  const dark=clamp(1+rim*8,0,1)
  img.data[p]=red*dark+(75+163*warm)*light+glare+grain*5
  img.data[p+1]=green*dark+(149-24*warm)*light+glare+grain*5
  img.data[p+2]=blue*dark+(245-190*warm)*light+glare+grain*6
  img.data[p+3]=255
 }
 ctx.putImageData(img,0,0)
 ctx.translate(w/2,centerY);ctx.scale(radius,radius)
 const tau=Math.PI*2
 function spark(x,y,size,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,size*10)
  g.addColorStop(0,'#ffffff');g.addColorStop(.09,color);g.addColorStop(.3,color+'44');g.addColorStop(1,color+'00')
  ctx.fillStyle=g;ctx.fillRect(x-size*10,y-size*10,size*20,size*20)
  ctx.fillStyle='#fff6dc'
  ctx.beginPath()
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,extent=i%2?.27:9
   ctx.lineTo(x+size*extent*Math.cos(a),y+size*extent*Math.sin(a))
  }
  ctx.fill()
 }
 for(let i=0;i<12500;i++){
  const x=random()*12-6,y=random()*8-4,r=Math.hypot(x,y)
  if(r<1.15)continue
  const s=.002+random()**6*.008
  ctx.fillStyle=i%4?'#d7eaff':'#ffdab0';ctx.globalAlpha=.18+random()*.75
  ctx.fillRect(x,y,s,s)
  if(i%547===0)spark(x,y,.005+random()*.008,i%2?'#6cbfff':'#ffbb85')
 }
 ctx.globalAlpha=1
 ctx.rotate(-.337)
 // 가늘고 긴 궤적과 먼지 입자
 for(let i=0;i<9200;i++){
  const a=random()*tau,t=random(),rx=1.06+t*t*3.9,ry=.33+rx*.11
  const x=rx*Math.cos(a),y=ry*Math.sin(a)+.08
  if(y<.1&&Math.hypot(x,y)<1.12)continue
  ctx.strokeStyle=x<0?'#ffca85':'#a2d5ff';ctx.lineWidth=.002+random()*.006
  ctx.globalAlpha=random()*.52/(1+t)
  ctx.beginPath();ctx.ellipse(0,.08,rx,ry,0,a,a+.001+random()**8*.12);ctx.stroke()
 }
 ctx.globalAlpha=1
 spark(-1.16,.35,.082,'#ff9d53');spark(1.44,.18,.045,'#69b7ff')
 ctx.lineWidth=.005
 for(const [rx,ry,tilt] of [[3.98,.89,0],[3.42,1.6,-.42],[2.24,2.24,0]]){
  ctx.strokeStyle='#b4d6ff59'
  ctx.beginPath();ctx.ellipse(0,0,rx,ry,tilt,0,tau);ctx.stroke()
  const a=rx===3.42?2.46:rx===3.98?.77:4.1
  ctx.save();ctx.rotate(tilt);const x=rx*Math.cos(a),y=ry*Math.sin(a)
  ctx.fillStyle='#fff4cc';ctx.beginPath();ctx.arc(x,y,.027,0,tau);ctx.fill()
  ctx.strokeStyle='#ffe4a899';ctx.beginPath();ctx.arc(x,y,.067,0,tau);ctx.stroke();ctx.restore()
 }
}

// --check <제출 ZIP>은 저장소 파일을 변경하지 않고 배포본의 내장 그림과 대조한다.
const args=process.argv.slice(2)
const covers=args[0]==='--covers'
assert(args.length===0||args.length===(covers?3:2)&&(covers||args[0]==='--check')&&args[1].endsWith('.zip'),
 '사용법: render-title.mjs [--check <ZIP> | --covers <ZIP> <출력 폴더>]')
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
const dir=mkdtempSync(tmpdir()+'/accretion-art-')
try{
 const page=await browser.newPage()
 const png=await page.evaluate(`(()=>{
  const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
  const canvas=document.createElement('canvas');
  (${exposeDisk.toString()})(canvas)
  return canvas.toDataURL().split(',')[1]
 })()`)
 writeFileSync(dir+'/disk.png',Buffer.from(png,'base64'))
 const webp=execFileSync('cwebp',['-quiet','-q','92','-m','6',dir+'/disk.png','-o','-'])
 assert.equal(webp.toString('ascii',8,12),'WEBP')
 const file=new URL('../index.html',import.meta.url)
 const html=args.length?execFileSync('unzip',['-p',args[1],'index.html'],{encoding:'utf8',maxBuffer:4*1024*1024}):readFileSync(file,'utf8')
 const slot=/(id="diskPlate" src="data:image\/webp;base64,)([^"]*)"/
 assert(slot.test(html))
 if(args.length)assert(webp.equals(Buffer.from(html.match(slot)[2],'base64')),'제출 ZIP의 천체화가 현재 생성물과 다릅니다')
 else writeFileSync(file,html.replace(slot,(_,prefix)=>prefix+webp.toString('base64')+'"'))
 console.log('천체화',webp.length,'bytes')
 if(covers){
  // 게임에 내장한 경로형 로고와 동일한 광원·원반을 각 화면에 맞춰 원래 해상도로 그린다.
  const logo=html.match(/<h1 class="wm"[^>]*>\s*(<svg[\s\S]*?<\/svg>)/)?.[1]
  assert(logo&&logo.includes('starlight')&&!/<script|href=/i.test(logo))
  mkdirSync(args[2],{recursive:true})
  for(const [w,h] of [[1920,1080],[800,1200],[800,800]]){
   await page.setViewportSize({width:w,height:h})
   await page.setContent(`<!doctype html><style>
    body{margin:0;background:#030710;overflow:hidden}
    svg{position:absolute;left:50%;top:16%;width:${w>h?70:87}%;transform:translate(-50%,-50%);
        filter:drop-shadow(0 2px 5px #000) drop-shadow(0 0 16px #7abbff50)}
   </style><canvas></canvas>${logo}`)
   await page.evaluate(`(()=>{
    const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
    const draw=${exposeDisk.toString()}
    draw(document.querySelector('canvas'),{w:${w},h:${h}})
   })()`)
   const lit=await page.evaluate(()=>{
    const c=document.querySelector('canvas')
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let count=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>540)count++
    return count/(c.width*c.height)
   })
   assert(lit>.01&&lit<.45,'원반 발광부 확인 '+lit)
   const bounds=await page.locator('svg').boundingBox()
   assert(bounds.x>=w*.05&&bounds.y>=h*.05&&bounds.x+bounds.width<=w*.95)
   await page.screenshot({path:args[2]+'/cover-'+w+'x'+h+'.png'})
  }
 }
}finally{rmSync(dir,{recursive:true,force:true});await browser.close()}
