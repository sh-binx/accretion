// 같은 구름의 여섯 별을 개별 메시로 복원하고 회전·조석 변형 중 실제 픽셀을 비교한다.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:880,height:411}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)
   ?r.fulfill({path:root+u.pathname}):r.abort()
 })
 await page.addInitScript(()=>{
  const request=requestAnimationFrame
  window.requestAnimationFrame=f=>f.name==='frame'?0:request(f)
  let n=637
  Math.random=()=>((n=n*16807%2147483647)/2147483647)
 })
 await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
 const result=await page.evaluate(()=>{
  AU.muted=true
  const group=mkVisual('gascloud',100)
  const cores=group.children.filter(o=>o.isMesh)
  if(cores.length!==1)throw Error('분자운 별 묶음 수 '+cores.length)
  const sceneTest=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,2,.1,100)
  camera.position.z=3
  sceneTest.fog=new THREE.FogExp2(0x152f65,.12)
  sceneTest.add(group)
  group.userData.halo.visible=false
  const mesh=cores[0],points=mesh.geometry.attributes.position
  const ref=new THREE.Group()
  const sphere=new THREE.SphereGeometry(.085,8,6)
  if(points.count!==6*sphere.attributes.position.count)throw Error('꼭짓점 수')
  for(let i=0;i<6;i++){
   const m=new THREE.Mesh(sphere,new THREE.MeshBasicMaterial())
   m.position.fromBufferAttribute(points,i*sphere.attributes.position.count).sub(new THREE.Vector3(0,.085,0))
   ref.add(m)
  }
  group.add(ref)
  const target=new THREE.WebGLRenderTarget(640,320)
  const frame=batch=>{
   mesh.visible=batch;ref.visible=!batch
   renderer.setRenderTarget(target)
   renderer.clear();renderer.render(sceneTest,camera)
   const calls=renderer.info.render.calls,triangles=renderer.info.render.triangles
   const pixels=new Uint8Array(640*320*4)
   renderer.readRenderTargetPixels(target,0,0,640,320,pixels)
   renderer.setRenderTarget(null)
   return {calls,triangles,pixels}
  }
  const compare=[]
  for(const [rotation,scale] of [[0,1],[1.2,1.3],[-.7,1.65]]){
   group.rotation.y=rotation;group.scale.set(scale,1,1/scale)
   const a=frame(false),b=frame(true)
   let changed=0,bright=0
   for(let i=0;i<a.pixels.length;i+=4){
    if(Math.abs(a.pixels[i]-b.pixels[i])+Math.abs(a.pixels[i+1]-b.pixels[i+1])+Math.abs(a.pixels[i+2]-b.pixels[i+2])>6)changed++
    if(Math.min(a.pixels[i],a.pixels[i+1],a.pixels[i+2])>180)bright++
   }
   compare.push([a.calls,b.calls,a.triangles,b.triangles,changed,bright])
  }
  target.dispose();disposeBody(group)
  const counts=[]
  for(let i=0;i<9;i++){
   const bodies=['gascloud','cluster','rival','nucleus','giant','planet','comet','rock','binary'].map(t=>mkVisual(t,3))
   sceneTest.add(...bodies);renderer.render(sceneTest,camera)
   for(const body of bodies){sceneTest.remove(body);disposeBody(body)}
   counts.push(renderer.info.memory.geometries)
  }
  return {compare,counts,gl:renderer.getContext().getError()}
 })
 console.log(result)
 for(const [a,b,ta,tb,changed,bright] of result.compare){
  assert.equal(a-b,5)
  assert.equal(ta,tb)
  assert.ok(changed<=10&&bright>200)
 }
 assert.ok(result.counts.every(n=>n===result.counts[0]))
 assert.equal(result.gl,0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
