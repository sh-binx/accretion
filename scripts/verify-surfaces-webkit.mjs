// 천체 그림은 게임 파일 끝에서 도착한다. 도착 전에 시작해도, 풀지 못해도 같은 판이 진행되고 재질은 바뀌지 않아야 한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const errors=[]
try{
 const results=[]
 for(const scenario of ['도착 전 시작','도착 후 시작','그림을 다른 스레드에서 풂','그림 해독 실패']){
  const page=await browser.newPage({viewport:{width:880,height:411}})
  page.on('pageerror',e=>errors.push(scenario+': '+e.message))
  await page.route(/^https?:/,r=>{
   const url=new URL(r.request().url())
   return url.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(url.pathname)
    ?r.fulfill({path:root+url.pathname}):r.abort()
  })
  await page.addInitScript(mode=>{
   const decode=HTMLImageElement.prototype.decode
   if(mode==='그림 해독 실패'){
    window.createImageBitmap=()=>Promise.reject(new DOMException('손상','InvalidStateError'))
    HTMLImageElement.prototype.decode=()=>Promise.reject(new DOMException('손상','EncodingError'))
   }else if(mode==='도착 전 시작'){
    // 도착 시점을 검사가 정한다
    window.held=[]
    HTMLImageElement.prototype.decode=async function(){await new Promise(r=>window.held.push(r));return decode.call(this)}
   }else if(mode==='그림을 다른 스레드에서 풂'){
    Object.defineProperty(navigator,'vendor',{get:()=>'Google Inc.'})
    HTMLImageElement.prototype.decode=()=>Promise.reject(new DOMException('이 길은 쓰지 않는다','EncodingError'))
   }
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
   let seed=637
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  },scenario)
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
  if(scenario!=='도착 전 시작')await page.evaluate(async()=>{await artReady})
  const result=await page.evaluate(async mode=>{
   AU.muted=true
   __acc.begin();__acc.hideOnboard();render()
   const bodies=__acc.objInfo(),next=Math.random()
   const sizes=()=>Object.fromEntries(Object.entries(ART).map(([k,t])=>[k,t.image?.width||0]))
   const before=sizes(),kept=new Map()
   scene.traverse(o=>{if(o.material?.uniforms)kept.set(o,[o.material,...Object.values(o.material.uniforms).map(u=>u.value).filter(v=>v?.isTexture)])})
   if(mode==='도착 전 시작'){
    // 한꺼번에 풀지 않더라도 남은 요청이 없을 때까지 내준다
    let done=false;artReady.then(()=>done=true)
    while(!done){for(const go of window.held.splice(0))go();await new Promise(r=>setTimeout(r,5))}
   }
   for(const [o,[m,...maps]] of kept){
    if(o.material!==m)throw Error('재질 교체')
    const now=Object.values(m.uniforms).map(u=>u.value).filter(v=>v?.isTexture)
    if(maps.some((t,i)=>t!==now[i]))throw Error('그림 객체 교체')
   }
   render()
   const gl=renderer.getContext()
   return {bodies,next,before,after:sizes(),kept:kept.size,gl:gl.getError()}
  },scenario)
  const names=Object.keys(result.after).filter(k=>k!=='flat') // flat은 요철 없는 천체의 한 점짜리 대역
  assert.equal(names.length,27)
  assert.equal(result.gl,0)
  assert(result.bodies.length>=20&&result.kept>10)
  if(scenario==='도착 전 시작')assert(Object.values(result.before).every(w=>w===1),'도착 전에는 평균색 한 점이어야 함')
  if(scenario==='그림 해독 실패')assert(names.every(k=>result.after[k]===1),'못 푼 그림은 평균색으로 남아야 함')
  else assert(names.every(k=>result.after[k]>=256),'도착하지 않은 그림 '+names.filter(k=>result.after[k]<256))
  console.log(scenario,'천체',result.bodies.length,'재질',result.kept,'그림',names.length)
  results.push([result.bodies,result.next])
  await page.close()
 }
 // 그림이 언제 오든 같은 난수열이면 같은 판이다
 for(const other of results.slice(1))assert.deepEqual(other,results[0])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
