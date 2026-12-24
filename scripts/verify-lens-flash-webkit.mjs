// 렌즈 중심 부근의 밝은 별 하나가 수백 픽셀짜리 사각형으로 번지는지 실제 셰이더에서 잰다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const rows=[],scenes=[]
try{
 for(const [width,height] of [[540,810],[844,390]]){
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,r=>{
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
  const {samples,photo,err,game,changed}=await page.evaluate(()=>{
   frame(performance.now())
   // 게임의 실제 별 무리에서 한 점을 렌즈 중심 위로 통과시킨다.
   const a=window.__acc
   AU.muted=true;a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(142)
   Object.assign(S,{formIdx:2,tierIdx:1,t:19,invT:0,peak:142})
   applyForm(2);hole.scale.setScalar(rad(S.mass))
   spawnObj('planet',26,-12,-8);spawnObj('star',35,16,11);spawnObj('rival',250,-16,16)
   a.step(.032)
   for(let i=0;i<100;i++)updateCamera(1/60)
   cam.updateMatrixWorld()
   syncRings();hud()
   const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   const drawGame=()=>{
    render()
    const buf=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
    return buf
   }
   const field=stars.children[1],p=field.geometry.attributes.position
   const sceneBase=drawGame(),u=lensMat.uniforms
   const pos=new THREE.Vector3(u.uCenter.value.x*2-1+1/w,u.uCenter.value.y*2-1+3/h,.5)
    .unproject(cam).sub(cam.position).normalize().multiplyScalar(950)
   p.setXYZ(0,pos.x,pos.y,pos.z);p.needsUpdate=true
   const atStar=drawGame()
   let changed=0
   for(let i=1;i<sceneBase.length;i+=4)if(atStar[i]-sceneBase[i]>55)changed++
   const game=renderer.domElement.toDataURL()
   const source=new Uint8Array(w*h*4)
   const texture=new THREE.DataTexture(source,w,h,THREE.RGBAFormat)
   texture.magFilter=texture.minFilter=THREE.LinearFilter
   u.tDiffuse.value=texture;u.uCenter.value.set(.5,.5);u.uAspect.value=w/h;u.uEH.value=.058
   const samples=[]
   let photo
   const draw=offset=>{
    source.fill(0)
    if(offset!==null){
     const k=4*((Math.floor(h/2)+offset)*w+Math.floor(w/2))
     source.fill(255,k,k+4)
    }
    texture.needsUpdate=true
    renderer.render(postScene,postCam)
    const buf=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
    return buf
   }
   for(const strength of [0,.082,.235]){
    u.uStrength.value=strength
    const base=draw(null)
    for(const offset of [1,2,Math.round(h*.024)]){
     const pixels=draw(offset)
     if(strength===.082&&offset===1)photo=renderer.domElement.toDataURL()
     let area=0,peak=0
     for(let i=1;i<base.length;i+=4){
      const delta=pixels[i]-base[i]
      if(delta>55)area++
      peak=Math.max(peak,delta)
     }
     samples.push({w,h,strength,offset,area,peak})
    }
   }
   texture.dispose()
   return {samples,photo,game,changed,err:gl.getError()}
  })
  if(process.argv[3])writeFileSync(process.argv[3]+'-'+width+'.png',Buffer.from(photo.split(',')[1],'base64'))
  if(process.argv[3])writeFileSync(process.argv[3]+'-game-'+width+'.png',Buffer.from(game.split(',')[1],'base64'))
  console.log('실제 별 하나의 밝기 증가 영역',width,changed)
  rows.push(...samples)
  scenes.push({width,changed})
  assert.equal(err,0);assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
for(const row of rows)console.log(Object.values(row).join(' '))
for(const s of rows){
 if(!s.strength)assert.equal(s.area,1)
 else if(s.offset<=2)assert(s.area>1&&s.area<=32,'중심 별 확대 범위 이탈 '+JSON.stringify(s))
 else assert(s.peak>55&&s.area>0,'바깥 별 사라짐 '+JSON.stringify(s))
}
// 중심 바로 뒤의 별은 블랙홀에 가려져야 한다.
for(const s of scenes)assert(s.changed<32,'중심 밖 별빛 누출 '+JSON.stringify(s))
