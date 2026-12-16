// 로컬 WebKit에서 같은 접근을 25ms 단위로 재현한다. 초행자 반응 시간과 구분한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(base+'?dev=1&lang=ko')
 const runs=await page.evaluate(()=>{
  const A=__acc
  AU.muted=true
  // 지형·구제권·다른 추격자는 고정하고 정면에서 접근하는 한 개만 남긴다.
  window.encounter=(distance,energy)=>{
   A.begin();A.hideOnboard();A.clearField();A.setSpawn(false);A.setMass(18000)
   A.step(2,25);A.clearField();nemesis=null;nemPending=999
   S.invT=0;S.shield=0;S.energy=energy
   A.spawnTagged(26000,distance*rad(S.mass),0,'rival')
   __accTag.vx=-3*rad(S.mass);keys.ArrowRight=1
  }
  return [4,6,9].map(distance=>{
   window.encounter(distance,.6)
   let first=null
   for(let i=0;i<100&&S.alive;i++){
    A.step(.025,25)
    if(S.intercept&&first===null)first=S.t
   }
   return {distance,dead:!S.alive,lead:first===null?0:+(S.t-first).toFixed(3),message:$('overMsg').textContent}
  })
 })
 for(const r of runs){
  assert(r.dead&&r.lead>0&&r.message.includes('50%'))
  console.log(r.distance+' 반경 · 경보부터 포식까지 '+r.lead+'초')
 }
 assert(runs[0].lead<runs[1].lead&&runs[1].lead<runs[2].lead)
 await page.evaluate(()=>{
  window.encounter(6,.5);__acc.step(.2,25);hud()
 })
 assert.equal(await page.locator('#actWave').getAttribute('aria-disabled'),'false')
 assert.equal(await page.locator('#actPulse').getAttribute('aria-disabled'),'true')
 await page.keyboard.press('KeyE')
 const wave=await page.evaluate(()=>{
  keys.ArrowRight=0;keys.ArrowLeft=1;__acc.step(1,25);keys.ArrowLeft=0
  return [S.alive,S.repels,S.energy,!!S.intercept]
 })
 assert.deepEqual(wave,[true,1,0,false])
 const checks=await page.evaluate(()=>{
  const a=__acc
  window.encounter(6,.49);a.step(.2,25);doWave()
  const blocked=S.repels===0&&S.energy===.49
  a.clearField();keys.ArrowRight=0;S.vx=S.vz=0
  a.spawnTagged(25000,110,0,'rival')
  __accTag.vx=99;syncRings()
  const receding=!S.intercept
  __accTag.vx=-180;__accTag.vz=180;syncRings()
  const miss=!S.intercept
  const normal=accEff()
  S.energy=1;doPulse()
  const boosted=accEff()>normal&&S.energy===0
  a.step(2.1,25)
  const expired=S.t>S.focusUntil&&flowFactor()<1
  const score=S.score
  a.setMass(8000);updateTier();a.setMass(18000);updateTier()
  const once=score===S.score
  window.encounter(6,.6);a.step(1,25);hud()
  return {blocked,receding,miss,boosted,expired,once}
 })
 for(const [k,v] of Object.entries(checks))assert(v,k)
 const rect=await page.locator('#retryBtn').boundingBox()
 await page.touchscreen.tap(rect.x+10,rect.y+10)
 const retry=await page.evaluate(()=>{
  const fresh=S.alive&&!S.intercept&&!S.repels&&!S.focusUntil&&S.retryMass>17000
  __acc.hideOnboard();__acc.setMass(S.retryMass+1);__acc.step(.05,25)
  return [fresh,S.beatLast]
 })
 assert.deepEqual(retry,[true,true])
 assert.deepEqual(errors,[])
 console.log('회피·충전 경계·강착·중복 승급 방지·터치 재도전 통과')
}finally{await browser.close()}
