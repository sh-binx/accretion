// 같은 난수열로 곧바로 시작한 판과 타이틀에서 무늬를 전부 준비한 판을 비교한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const errors=[]
try{
 const results=[]
 for(const scenario of ['즉시','준비 후','직접 생성','워커 거부']){
  const page=await browser.newPage({viewport:{width:880,height:411}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,r=>{
   const url=new URL(r.request().url())
   return url.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(url.pathname)
    ?r.fulfill({path:root+url.pathname}):r.abort()
  })
  await page.addInitScript(mode=>{
   if(mode==='직접 생성')window.Worker=undefined
   if(mode==='워커 거부')window.Worker=class{constructor(){throw new DOMException('blocked','SecurityError')}}
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
   let seed=637
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  },scenario)
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
  // 게임 프레임을 막았으므로 이 시점의 완성본은 워커만 만들 수 있다.
  if(scenario==='준비 후')await page.waitForFunction(()=>surfaceJobs.length===7,undefined,{timeout:5000})
  if(scenario==='워커 거부'||scenario==='직접 생성')assert.equal(await page.evaluate(()=>surfaceJobs.length),12)
  const result=await page.evaluate(mode=>{
   function finish(){
    for(let i=0;i<2000&&surfaceJobs.length;i++)prepareSurfaces()
    if(surfaceJobs.length)throw Error('무늬 준비 미완료')
   }
   if(mode==='준비 후')finish()
   AU.muted=true
   __acc.begin()
   __acc.hideOnboard()
   render()
   const bodies=__acc.objInfo()
   const next=Math.random()
   const initial=[]
   for(const kind of Object.keys(TEXP)){
    for(let i=0;i<7;i++){
     const t=texOf(kind)
     if(t.image?.width!==256||t.image?.height!==128)throw Error('미완성 무늬 '+kind)
     initial.push([t,t.image])
    }
   }
   finish()
   if(initial.some(([t,c])=>t.image!==c))throw Error('표면 교체')
   const images=Object.values(TEXP).flat().map(({job})=>job.canvas)
   const prints=images.map(c=>{
    const bytes=c.getContext('2d').getImageData(0,0,256,128).data
    let hash=0
    for(let i=0;i<bytes.length;i+=4){
     if(bytes[i+3]!==255)throw Error('빈 픽셀')
     hash=Math.imul(hash,31)+bytes[i]+bytes[i+1]*256+bytes[i+2]*65536|0
    }
    return hash
   })
   const count=new Set(prints).size
   for(const kind of Object.keys(TEXP))for(let i=0;i<100;i++)texOf(kind)
   return {bodies,next,prints,count,total:Object.values(TEXP).flat().length,pending:surfaceJobs.length}
  },scenario)
  assert.equal(result.count,42)
  assert.equal(result.total,42)
  assert.equal(result.pending,0)
  assert(result.bodies.length>=20)
  console.log(scenario,result.bodies.length,result.next,result.count)
  results.push(result)
  await page.close()
 }
 for(const other of results.slice(1))assert.deepEqual(other,results[0])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
