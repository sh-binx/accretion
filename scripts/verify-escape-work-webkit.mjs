// 흡수와 추격 경고가 겹친 상태. 좌표·속도·위험도를 바꾸면서 이전 판과 매 프레임 비교한다.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
async function replay(path){
 const page=await browser.newPage({viewport:{width:880,height:411},isMobile:true,hasTouch:true})
 try{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const base='http://127.0.0.1:3040/'
  await page.route('**/*',r=>{
   const url=r.request().url()
   if(url===base+'?dev=1')return r.fulfill({path,contentType:'text/html'})
   if(url===base+'three.min.js')return r.fulfill({path:fileURLToPath(new URL('../three.min.js',import.meta.url))})
   return r.abort()
  })
  await page.addInitScript(()=>{
   window.requestAnimationFrame=()=>0
   let seed=637
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  })
  await page.goto(base+'?dev=1')
  const res=await page.evaluate(()=>{
   AU.muted=true;__acc.begin();__acc.hideOnboard()
   S.formIdx=2;S.mass=4300;S.tierIdx=2;S.t=54;S.invT=0
   startFeed(objects[0],.5)
   const hunters=[]
   for(let i=0;i<4;i++){
    __acc.spawn('rival',21000+i*1000,i*12,0)
    hunters.push(objects.at(-1))
   }
   galCore.visible=true
   const trace=[],calc=canConsume
   let scans=0,writes=0
   canConsume=o=>{scans++;return calc(o)}
   for(const id of ['escapeArc','escapeTip']){
    const el=$(id),setter=el.setAttribute.bind(el)
    el.setAttribute=(attr,value)=>{if(attr==='transform')writes++;setter(attr,value)}
   }
   for(let frame=0;frame<480;frame++){
    S.t+=.025
    S.mass=frame<240?4300:17000
    S.tierIdx=frame<240?2:3
    const u=Math.floor(frame/4)*.11
    S.vx=9*Math.cos(u);S.vz=20*Math.sin(u)
    galCore.position.set(hole.position.x+Math.cos(u)*40,0,hole.position.z+Math.sin(u)*28)
    hunters.forEach((o,i)=>{
     const a=i*1.61+u,r=(i+1)*10
     o.g.position.set(hole.position.x+Math.cos(a)*r,0,hole.position.z+Math.sin(a)*r)
     o.vx=-25*Math.cos(a);o.vz=-25*Math.sin(a)
    })
    const danger=frame<240&&frame%35<6?null:hunters[Math.floor(frame/20)%4]
    trace.push([escapeHeading(danger),$('escapeArc').getAttribute('transform'),
     $('escapeTip').getAttribute('transform'),$('escapeArc').dataset.closing,S.escapeDir,S.escapeAt])
   }
   return {trace,scans,writes,max:objects.length*trace.length}
  })
  assert.deepEqual(errors,[])
  console.log({scans:res.scans,writes:res.writes,limit:res.max})
  return res
 }finally{await page.close()}
}
try{
 const prior=process.argv[2]?await replay(process.argv[2]):null
 const current=await replay(process.argv[3]||fileURLToPath(new URL('../index.html',import.meta.url)))
 if(prior)assert.deepEqual(current.trace,prior.trace)
 assert.equal(new Set(current.trace.map(t=>t[0])).size,8)
 assert(current.scans>0&&current.scans<=current.max)
 assert(current.writes>0&&current.writes<current.trace.length)
}finally{await browser.close()}
