// 분자운과 성단의 별을 회전·조석 변형 중 실제 화소로 확인하고, 만들고 지워도 도형이 쌓이지 않는지 본다.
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
 const result=await page.evaluate(async()=>{
  await artReady
  AU.muted=true
  const sceneTest=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,2,.1,100)
  camera.position.z=5;camera.updateMatrixWorld()
  const target=new THREE.WebGLRenderTarget(640,320),compare=[]
  // 분자운의 어린 별과 성단은 각각 점 묶음 하나다. 돌고 늘어나도 별은 점으로 남고 개수대로 보인다.
  for(const type of ['gascloud','cluster']){
   const group=mkVisual(type,100),stars=group.children.filter(o=>o.isPoints)
   if(stars.length!==1)throw Error(type+' 별 묶음 수 '+stars.length)
   sceneTest.add(group);group.traverse(o=>{if(o!==group&&o!==stars[0])o.visible=false})
   for(const [rotation,scale] of [[0,1],[1.2,1.3],[-.7,1.65]]){
    group.rotation.y=rotation;group.scale.set(scale,1,1/scale);group.updateMatrixWorld(true)
    renderer.setRenderTarget(target);renderer.clear();renderer.render(sceneTest,camera)
    const calls=renderer.info.render.calls,pixels=new Uint8Array(640*320*4)
    renderer.readRenderTargetPixels(target,0,0,640,320,pixels);renderer.setRenderTarget(null)
    const p=stars[0].geometry.attributes.position,v=new THREE.Vector3();let lit=0
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(stars[0].matrixWorld).project(camera)
     const x=Math.round((v.x*.5+.5)*640),y=Math.round((v.y*.5+.5)*320)
     let peak=0
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const k=((y+dy)*640+x+dx)*4;peak=Math.max(peak,pixels[k],pixels[k+1],pixels[k+2])}
     if(peak>24)lit++
    }
    let covered=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>300)covered++
    compare.push([type,p.count,lit,calls,covered])
   }
   sceneTest.remove(group);disposeBody(group)
  }
  target.dispose()
  // 운석 세 종류는 함께 쓰는 도형이다. 먼저 모두 올려 두고 그 뒤로 늘지 않는지 본다.
  for(const shape of ROCKS){const m=new THREE.Mesh(shape,new THREE.MeshBasicMaterial());sceneTest.add(m);renderer.render(sceneTest,camera);sceneTest.remove(m)}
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
 for(const [type,count,lit,calls,covered] of result.compare){
  assert.equal(calls,1,type+' 그리기 횟수')
  assert.ok(lit/count>.9,type+' 보이는 별 '+lit+'/'+count)
  assert.ok(covered<640*320*.02,type+' 별이 덩어리로 번짐 '+covered)
 }
 assert.ok(result.counts.every(n=>n===result.counts[0]))
 assert.equal(result.gl,0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
