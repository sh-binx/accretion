// 여덟 방위에서 가까운 추격 경보와 반대쪽 큰 블랙홀을 함께 놓는다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
try{
 for(const touch of [false,true]){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:844,height:390},isMobile:touch,hasTouch:touch})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto(base+'?dev=1&lang=ko')
  await page.evaluate(()=>{AU.muted=true;writeRecord('acc_runs',4)})
  const results=[]
  for(const ms of [15,25,50])for(let i=0;i<8;i++){
   const setup=await page.evaluate(i=>{
    const a=__acc
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(12800)
    a.step(2,25);a.clearField();nemesis=null;nemPending=0
    S.shield=S.invT=S.vx=S.vz=0;S.energy=1
    const ux=Math.cos(i*Math.PI/4),uz=Math.sin(i*Math.PI/4),hr=rad(S.mass)
    const at=(k,d)=>spawnObj('rival',S.mass*k,hole.position.x+d*ux,hole.position.z+d*uz)
    const near=at(1.45,1.55*rad(S.mass*1.45)+.7*hr)
    near.vx=-3*ux*hr;near.vz=-3*uz*hr;near.approachAt=S.t-.2
    const far=at(9,-10*hr)
    far.vx=far.vz=0
    syncRings();hud();render()
    window.near=near
    return {alert:S.intercept===near,arrow:S.escapeDir,ready:jetsReady}
   },i)
   assert(setup.alert&&setup.ready&&setup.arrow!=null,JSON.stringify(setup))
   assert.equal(await page.locator('#actFlare.escape-jet #jetBearing').getAttribute('transform'),'rotate('+(setup.arrow*45)+' 12 12)')
   if(ms===15&&i===1&&process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/escape-'+touch+'.png'})
   if(touch)await page.tap('#actFlare')
   else await page.keyboard.press('f')
   results.push(await page.evaluate(([arrow,ms])=>{
    const angle=arrow*Math.PI/4
    const dot=(S.vx*Math.cos(angle)+S.vz*Math.sin(angle))/Math.hypot(S.vx,S.vz)
    const range=()=>near.g.position.distanceTo(hole.position)
    const start=range()
    __acc.step(.15,ms);hud()
    const gap=range()-start
    __acc.step(1.35,ms)
    return {dot:+dot.toFixed(3),gap:+gap.toFixed(2),fired:S.flareCount,alive:S.alive&&S.invT<=0}
   },[setup.arrow,ms]))
   assert.equal(await page.locator('#actFlare.escape-jet').count(),0)
  }
  console.log(touch?'터치':'키보드',results)
  assert(results.every(r=>r.fired===1&&r.dot>.999&&r.gap>0&&r.alive))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
