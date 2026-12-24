// 같은 프레임을 표식 유무만 바꿔 두 번 그린다. 위험 표시는 남고 내 중심은 가려지지 않아야 한다.
import {createRequire} from 'node:module'
import path from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const b=await webkit.launch()
const results=[]
try{
 for(const [width,height,deviceScaleFactor] of [[880,411,1],[390,844,2],[1280,720,1]]){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor,isMobile:width<1000,hasTouch:true,reducedMotion:'reduce'})
 const base='http://127.0.0.1:3040/'
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>{
  const u=new URL(r.request().url())
  return u.origin===base.slice(0,-1)&&['/','/three.min.js'].includes(u.pathname)?r.fulfill({path:u.pathname==='/'?path.resolve('index.html'):path.resolve('three.min.js'),contentType:u.pathname==='/'?'text/html':'text/javascript'}):r.abort()
 })
 await p.addInitScript(()=>{
  let seed=637
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  const frame=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=f=>frame(t=>{if(!window.freeze||f.name!=='frame')f(t)})
 })
 await p.goto(base+'?dev=1&lang=ko')
 await p.waitForFunction(()=>PORTAL.loadingDone)
 const sample=await p.evaluate(()=>{
  window.freeze=true
  const a=__acc
  AU.muted=true;a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(4300)
  Object.assign(S,{formIdx:2,tierIdx:2,t:54,invT:0,peak:4300,energy:.35,training:false})
  applyForm(2);hole.scale.setScalar(rad(S.mass))
  for(const [x,z,m] of [[-39,-26,6340],[37,18,7140],[67,-41,4900],[-42,52,4700]]){
   const o=spawnObj('rival',m,x,z)
   o.vx=-x*.46;o.vz=-z*.46
  }
  for(const [x,z,m,k] of [[-4,-37,106,'planet'],[72,7,289,'star'],[-65,5,584,'giant'],[-12,28,43,'rock'],[28,-48,115,'planet'],[-93,46,200,'gascloud']])spawnObj(k,m,x,z)
  a.step(.032)
  for(let i=0;i<100;i++)updateCamera(1/60)
  cam.updateMatrixWorld()
  syncRings();hud();render()
  const gl=renderer.getContext(), w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const center=lensMat.uniforms.uCenter.value,r=lensMat.uniforms.uEH.value*h
  const read=()=>{
   const pixels=new Uint8Array(w*h*4)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   return pixels
  }
  const marked=read()
  for(const o of objects)o.g.userData.halo.visible=false
  render()
  const clean=read()
  for(const o of objects)o.g.userData.halo.visible=true
  render()
  let obscured=0,red=0
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
   const delta=Math.abs(marked[i]-clean[i])+Math.abs(marked[i+1]-clean[i+1])+Math.abs(marked[i+2]-clean[i+2])
   if(delta<12)continue
   const d=Math.hypot(x+.5-center.x*w,y+.5-center.y*h)/r
   if(d<1)obscured++
   if(d>1 && d<6 && marked[i]>marked[i+1]*1.3 && marked[i]>marked[i+2]*1.15)red++
  }
  return {w,h,r,obscured,red,threat:objects.indexOf(S.intercept),escape:!!S.escapeDir}
 })
 results.push(sample)
 console.log(sample)
 if(out)await p.screenshot({path:path.join(out,'overlap-'+width+'.png')})
 assert.deepEqual(errors,[])
 await p.close()
 }
}finally{await b.close()}
for(const s of results){
 assert.ok(s.threat>=0 && s.escape && s.r>5 && s.red>50,'추격과 퇴로, 가까운 위험 표식 유지')
 assert.equal(s.obscured,0,'내 블랙홀 중심에 겹친 천체 표식')
}
