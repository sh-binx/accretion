// 방금까지 목표였던 은하 중심 앞에서 구제권을 쓴다. 표식을 따르는 조작과 정지를 대조한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
try{
 for(const [width,height,lang] of [[568,320,'ko'],[844,390,'en'],[390,844,'ko'],[1280,720,'en']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto(base+'?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true;writeRecord('acc_runs',4)
   window.recoil=(x,z)=>{
    const a=__acc
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(15000)
    a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+12
    S.shield=1;S.invT=S.vx=S.vz=0;S.energy=.6
    const r=coreBoundary(rad(10500))-2
    hole.position.set(galCore.position.x+x*r,0,galCore.position.z+z*r)
    const rival={g:{position:hole.position.clone().add(new THREE.Vector3(x,0,z))}}
    if(S.tierIdx!==3||!trySave(rival))throw Error('구제 실패')
    updateTier();updateCamera(1);cam.updateMatrixWorld();hud();render()
    const bar=$('drain')
    return {line:bar.textContent,on:$('bearing').classList.contains('on'),tip:$('escapeTip').getAttribute('transform'),
     counter:$('actWave').classList.contains('counter'),cost:waveCost(),tier:S.tierIdx,clip:bar.scrollWidth>bar.clientWidth+1}
   }
  })
  for(const [x,z,angle] of [[0,1,90],[-1,0,180],[0,-1,270],[1,0,0]]){
   const info=await page.evaluate(([x,z])=>recoil(x,z),[x,z])
   if(z===1){
    console.log(width,info)
    await page.waitForFunction(()=>+getComputedStyle(document.getElementById("massbar")).opacity>.98)
    if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+width+'.png'})
   }
   assert.equal(info.tier,2)
   assert(info.on&&!info.counter&&!info.clip&&info.cost===1)
   assert(info.line.includes(lang==='ko'?'중심 이탈':'Exit core'))
   assert.equal(info.tip,'rotate('+angle+')')
   const escaped=await page.evaluate(([x,z])=>{
    __acc.setTarget(hole.position.x+x*1000,hole.position.z+z*1000)
    const r=__acc.step(2.5,25);hud()
    return r.alive&&!$('bearing').classList.contains('on')&&!coreEaten&&S.invT<=0
   },[x,z])
   assert(escaped)
  }
  assert(await page.evaluate(()=>{
   recoil(0,1);__acc.setMass(12000);updateTier();hud()
   return !$('bearing').classList.contains('on')&&S.tierIdx===3
  }))
  assert(await page.evaluate(()=>{recoil(0,1);return !__acc.step(2.5,25).alive}))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
