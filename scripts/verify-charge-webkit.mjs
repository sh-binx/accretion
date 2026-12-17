// WebKit에서 9%씩 열 번 흡수하고 10%를 포획해 표시와 사용 가능 시점을 대조한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 for(const [width,height,lang] of [[320,568,'ko'],[390,844,'en'],[568,320,'ko'],[844,390,'en']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
   let state=2044
   Math.random=()=>((state=state*16807%2147483647)/2147483647)
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.route('http://127.0.0.1:3040/**',route=>{
   const path=new URL(route.request().url()).pathname
   if(!['/','/three.min.js'].includes(path))return route.abort()
   return route.fulfill({path:path==='/'?'index.html':'three.min.js'})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true;writeRecord('acc_runs',4)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=0
   S.invT=100;S.energy=1;S.vx=0;S.vz=0
   hideMsgs();hud()
   for(let i=0;i<60;i++)updateCamera(.05)
   render()
  })
  const row=await page.evaluate(()=>{
   const a=__acc
   const read=()=>{
    hud()
    return [S.energy,$('surgePct').textContent,...CHARGE_CONTROLS.map(el=>el.getAttribute('aria-disabled'))]
   }
   const eat=()=>{spawnObj('planet',120,hole.position.x+1,hole.position.z+1);a.step(.05,25)}
   S.energy=0
   eat()
   const first=read()
   for(let i=1;i<10;i++)eat()
   const before=read(),early=chargeIntent(2)
   captureInput('keyboard',true);eat();captureInput('keyboard',false)
   const full=read(),held=chargeIntent(1)
   const n=S.waveCount||0
   $('actWave').click()
   const after=read()
   const count=S.waveCount-n
   const expired=[expiredIntent(early),expiredIntent(held)]
   S.intercept=spawnObj('rival',S.mass*1.4,hole.position.x+rad(S.mass)*3,hole.position.z)
   gainEnergy(.499999)
   const low=read()
   gainEnergy(.000001-Number.EPSILON)
   const half=read()
   $('actWave').click()
   return {first,before,full,after,count,expired,low,half,spent:S.energy,counter:S.waveCount-n-count}
  })
  const off=['true','true','true','true']
  assert.deepEqual(row.first,[.09,'9%',...off])
  assert.deepEqual(row.before.slice(1),['90%',...off])
  assert.deepEqual(row.full,[1,'100%','false','false','false','false'])
  assert.deepEqual(row.after,[0,'0%',...off])
  assert.equal(row.count,1)
  assert.deepEqual(row.expired,[true,true])
  assert.deepEqual(row.low.slice(1),['49%',...off])
  assert.deepEqual(row.half,[.5,'50%','true','true','false','true'])
  assert.equal(row.spent,0)
  assert.equal(row.counter,1)
  console.log(width,lang,'흡수·포획·완충·반격·소모 통과')
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
