// 같은 시드·카메라·출현 위치에서 실제 게임 렌더러로 표식을 비교한다.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const browser=await webkit.launch()
try{
 for(const [width,height] of [[1280,720],[844,390],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
  await page.addInitScript(()=>{
   let seed=344
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   const frame=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=fn=>frame(t=>{if(!window.holdScene||fn.name!=='frame')fn(t)})
  })
  await page.route(/^https?:/,r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/','/three.min.js'].includes(u.pathname))return r.abort()
   return r.fulfill({path:u.pathname==='/'&&process.argv[3]||fileURLToPath(new URL(u.pathname==='/'?'../index.html':'../three.min.js',import.meta.url))})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang=ko')
  await page.waitForFunction(()=>PORTAL.loadingDone)
  const intro=await page.evaluate(()=>{
   window.holdScene=true;AU.muted=true
   // 직전 메뉴나 큰 질량으로 끝난 판의 표시가 새 출발에 남지 않아야 한다.
   hole.scale.setScalar(8)
   __acc.begin()
   for(let i=0;i<90;i++)updateCamera(1/60)
   cam.updateMatrixWorld();hud();render()
   const ready=objects.filter(o=>{
    const h=o.g.userData.halo,large=o.g.scale.x>(22+rad(S.mass)*7)*.075
    const map=canConsume(o)?(large?wideFood:RT):o.type==='rival'
     ?(large?widePredator:predatorRing):(large?wideCollision:collisionRing)
    return h.material.opacity>0&&h.material.map===map&&h.scale.x>1
   })
   return {waiting:!!onbT&&S.t===0,correctSize:hole.scale.x===rad(S.mass),
    marked:ready.length,total:objects.length,edible:ready.filter(canConsume).length,farRim:galCore.userData.photon.material.opacity}
  })
  console.log(width,intro)
  await page.waitForTimeout(500)
  if(out)await page.screenshot({path:out+'/legend-'+width+'.png'})
  if(!process.argv[3]){
   assert(intro.waiting&&intro.correctSize)
   assert.equal(intro.farRim,0)
   assert(intro.marked===intro.total&&intro.edible>0&&intro.edible<intro.total)
  }
  if(width<1000){
   await page.evaluate(()=>{
    window.addEventListener('touchstart',()=>{
     const guide=getComputedStyle(document.getElementById('onb'))
     window.touchState=[joyOn,!!onbT,guide.visibility,guide.opacity]
    },{once:true})
   })
   await page.touchscreen.tap(Math.floor(width*.3),Math.floor(height*.58))
   const state=await page.evaluate(()=>window.touchState)
   console.log('첫 터치 안내',width,state)
   if(!process.argv[3])assert.deepEqual(state,[true,false,'hidden','0'])
  }
  const sums=await page.evaluate(()=>{
   const a=__acc
   a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(1.2)
   const narrow=view.w<view.h
   const put=(m,x,z,k)=>a.spawnTagged(m,x*(narrow?.35:1),z,k)
   put(.82,-18,-6,'giant')
   put(.24,-7,-10,'rock')
   put(.6,17,-7,'planet')
   put(2.4,-10,3,'rival')
   put(2.1,17,4,'giant')
   put(.58,-19,6,'planet')
   put(1.4,8,-1,'planet')
   a.step(.016)
   for(let i=0;i<90;i++)updateCamera(1/60)
   cam.updateMatrixWorld()
   a.setMass(1.7);a.step(.016);a.step(.24)
   hud();render()
   return [!!S.turnTarget,rendezvous.visible,objects.filter(o=>canConsume(o)).length,objects.length]
  })
  assert(sums[0]&&sums[1]&&sums[2]>0&&sums[2]<sums[3])
  console.log(width,sums)
  await page.waitForTimeout(500)
  if(out)await page.screenshot({path:out+'/field-'+width+'.png'})
  if(!process.argv[3]){
   const nearRim=await page.evaluate(()=>{
    galCore.position.copy(hole.position).z-=300
    render()
    return galCore.userData.photon.material.opacity
   })
   assert.equal(nearRim,1)
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
