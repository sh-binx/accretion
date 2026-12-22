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
   // 멀리서 소행성끼리 부딪힌 부스러기는 세지 않는다
   const at=__acc.pos()
   if(particles.some(p=>p.s.visible&&Math.hypot(p.s.position.x-at.x,p.s.position.z-at.z)<14)){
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
 // 한 번에 묶어 그린 불꽃이 낱장 스프라이트와 같은 자리에서 빛나는지 본다. 묶음은 나는 쪽으로 늘어나므로 모양 대신
 // 빛의 무게중심과 총량을 비교한다. 초과분도 보이며 마지막 빛까지 회수해야 한다.
 const proof=await page.evaluate(()=>{
  const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const original=syncSparks
  const read=()=>{
   render()
   const pixels=new Uint8Array(w*h*4)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   return [pixels,renderer.info.render.calls]
  }
  clearParticles()
  const [plain,base]=read()
  const rows=[]
  for(const n of [1,96,300]){
   eatBurst(hole.position.x+4,hole.position.z+2,0xffd9a0,Math.ceil(n/2))
   eatBurst(hole.position.x-4,hole.position.z-2,0x9fe870,Math.floor(n/2))
   for(let step=0;step<3;step++){
    updateParticles(step===0 ? .01 : .12)
    const [batch,draws]=read()
    const size=sparks.geometry.instanceCount
    const attached=[]
    for(const {s} of particles)if(!s.parent){scene.add(s);attached.push(s)}
    syncSparks=()=>{sparks.visible=false}
    const [reference,separate]=read()
    syncSparks=original
    for(const s of attached)scene.remove(s)
    const glow=pixels=>{
     let sum=0,x=0,y=0
     for(let j=0;j<pixels.length;j+=4){
      const light=Math.max(0,pixels[j]+pixels[j+1]+pixels[j+2]-plain[j]-plain[j+1]-plain[j+2]),at=j/4
      sum+=light;x+=light*(at%w);y+=light*Math.floor(at/w)
     }
     return [sum,x/sum,y/sum]
    }
    const one=glow(batch),two=glow(reference)
    rows.push([n,step,particles.length,size,draws-base,separate-base,+(one[0]/two[0]).toFixed(2),+Math.hypot(one[1]-two[1],one[2]-two[2]).toFixed(1)])
   }
   for(let i=0;i<8;i++)updateParticles(.1)
   syncSparks()
   if(particles.length||sparks.visible)throw Error("흡수 뒤 잔광이 남음")
  }
  const [,end]=read()
  return {rows,base,end,err:gl.getError(),visible:sparks.visible}
 })
 console.log(proof)
 assert.equal(proof.err,0)
 assert.equal(proof.base,proof.end)
 assert(!proof.visible)
 assert.deepEqual(errors,[])
 for(const [n,step,count,batch,draws,separate,light,drift] of proof.rows){
  assert.equal(count,n)
  assert.equal(batch,Math.min(count,256))
  assert.equal(draws,1+count-batch)
  assert.equal(separate,count)
  assert(light>.35&&light<2.5&&drift<16,n+'개 불꽃의 밝기나 위치가 어긋남')
 }
}finally{await browser.close()}
