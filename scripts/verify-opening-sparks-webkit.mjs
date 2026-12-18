import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try {
 const page=await browser.newPage({viewport:{width:880,height:411}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)
   ?r.fulfill({path:root+u.pathname}):r.abort()
 })
 await page.addInitScript(()=>{
  let n=637
  Math.random=()=>((n=n*16807%2147483647)/2147483647)
  const raf=requestAnimationFrame
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
 })
 await page.goto('http://127.0.0.1:3040/index.html?dev=1')
 // 타이틀 한 프레임 뒤에 조작한다. 고정 난수로 첫 흡수까지 직접 진행한다.
 const result=await page.evaluate(()=>{
  let t=performance.now()
  frame(t)
  document.querySelector('#startBtn').click()
  __acc.hideOnboard()
  __acc.setTarget(12,0)
  const links=[],gl=renderer.getContext(),original=gl.linkProgram
  gl.linkProgram=function(program){links.push(S.t);return original.call(this,program)}
  let first=-1,shown=0
  for(let i=0;i<65;i++){
   frame(t+=17)
   if(particles.some(p=>p.s.visible)){
    if(first<0)first=i
    shown++
   }
  }
  return {first,shown,links,x:__acc.pos().x,count:renderer.info.programs.length}
 })
 console.log(result)
 assert(result.first>0 && result.shown>0 && result.x>0, "첫 흡수 효과와 이동 확인")
 assert.deepEqual(errors,[])
 assert.deepEqual(result.links,[])
}finally{await browser.close()}
