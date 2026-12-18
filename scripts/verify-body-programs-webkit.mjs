// 보관한 셰이더가 다음 천체의 색에 영향을 주지 않고 해제·재생성 비용을 줄이는지 검사한다.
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
  let n=281
  Math.random=()=>((n=n*16807%2147483647)/2147483647)
  const raf=requestAnimationFrame
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
 })
 await page.goto('http://127.0.0.1:3040/index.html?dev=1')
 const result=await page.evaluate(()=>{
  const gl=renderer.getContext(),link=gl.linkProgram
  let links=0
  gl.linkProgram=function(p){links++;return link.call(this,p)}
  const target=new THREE.WebGLRenderTarget(240,144)
  const pixels=new Uint8Array(240*144*4)
  const world=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,240/144,.1,100)
  camera.position.z=5
  world.fog=new THREE.FogExp2(0x152f65,.12)
  world.add(new THREE.HemisphereLight(0xffffff,0x808080,1))
  const kinds=['rock','planet','star','neutron','pulsar','comet','giant','redgiant','whitedwarf','binary','gascloud','sstar','nucleus','hypergiant','cluster','rival']
  // 도형·항성 무늬 최초 생성 때만 발생하는 난수 소비를 비교에서 제외한다.
  cloudStars().geometry.dispose()
  for(let i=0;i<7;i++)texOf('star')
  const passes=[]
  renderer.setRenderTarget(target)
  for(let run=0;run<6;run++){
   links=0
   let seed=637
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   const images=[]
   for(const type of kinds){
    seed=637+kinds.indexOf(type)
    const body=mkVisual(type,150,()=>GT)
    body.rotation.set(.3,.6,.15)
    world.add(body)
    renderer.render(world,camera)
    renderer.readRenderTargetPixels(target,0,0,240,144,pixels)
    let hash=0,bright=0
    for(let i=0;i<pixels.length;i+=4){
     hash=Math.imul(hash^((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]),16777619)
     if(pixels[i]+pixels[i+1]+pixels[i+2]>90)bright++
    }
    images.push([hash,bright])
    world.remove(body);disposeBody(body)
   }
   passes.push({links,images,geo:renderer.info.memory.geometries,programs:renderer.info.programs.length})
  }
  renderer.setRenderTarget(null);target.dispose()
  return {passes,gl:gl.getError()}
 })
 const [first,...again]=result.passes
 console.log('연결 / 기하 / 프로그램',result.passes.map(p=>[p.links,p.geo,p.programs]))
 console.log('첫 렌더',JSON.stringify(first.images))
 assert.equal(result.gl,0)
 assert.deepEqual(errors,[])
 assert.ok(first.links>0&&first.images.every(([,n])=>n>0))
 for(const later of again){
  assert.deepEqual(later.images,first.images)
  assert.equal(later.geo,first.geo)
  assert.equal(later.programs,first.programs)
  assert.equal(later.links,0)
 }
}finally{await browser.close()}
