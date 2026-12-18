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
 // 중성자별과 펄서가 함께 나오는 일반 생성 배치다. 성단은 성장 뒤 첫 노출만 따로 재현한다.
 await page.reload()
 const growth=await page.evaluate(()=>{
  let t=performance.now(),state=2056
  frame(t)
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  AU.muted=true
  writeRecord('acc_runs',3)
  const links=[],gl=renderer.getContext(),original=gl.linkProgram
  gl.linkProgram=function(program){links.push(S.t);return original.call(this,program)}
  __acc.begin()
  __acc.hideOnboard()
  frame(t+=17)
  const types=objects.map(o=>o.type)
  const first=renderer.info.render.calls
  __acc.spawnTagged(400,hole.position.x+5,hole.position.z+2,'cluster')
  frame(t+=17)
  const points=__accTag.g.children.find(n=>n.isPoints)
  const drawn=!!renderer.properties.get(points.material).currentProgram
  return {links,stars:types.includes('neutron')&&types.includes('pulsar'),first,drawn,alive:S.alive,
   released:openingMaterials===null,error:gl.getError()}
 })
 console.log(growth)
 assert(growth.stars&&growth.first>0&&growth.drawn&&growth.alive&&growth.released)
 assert.equal(growth.error,0)
 assert.deepEqual(errors,[])
 assert.deepEqual(growth.links,[])
}finally{await browser.close()}
