// 질량 유출로 퀘이사 자격을 잃고 같은 방향으로 조향하며 재승급하는 경로.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 for(const [width,height] of [[568,320],[320,568]])for(const lang of ['ko','en']){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(u.pathname))return r.abort()
   return r.fulfill({path:root+u.pathname})
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang)
  const start=await page.evaluate(()=>{
   AU.muted=true
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats()
   a.setMass(12000.02);S.highTier=3;S.formIdx=2;applyForm(2);updateTier()
   S.energy=1;S.invT=S.vx=S.vz=0;nemesis=null;nemPending=S.t+20
   const pos=hole.position
   galCore.position.set(pos.x+coreBoundary(rad(S.mass))+flightSpeed()*4,0,pos.z)
   window.readGauge=()=>[$('mval').textContent,$('objectiveAt').textContent,$('coreLabel').textContent,$('cval').textContent]
   hud()
   return readGauge()
  })
  await page.keyboard.down('ArrowRight')
  const r=await page.evaluate(()=>{
   const a=__acc
   let locked=0,wrong=0
   for(let i=0;i<60;i++){
    a.step(.025,25);hud()
    if(S.tierIdx===2){
     locked++
     const [mass,goal]=readGauge()
     if(mass===goal.split(' ')[0])wrong++
    }
   }
   updateCamera(1);render()
   return {locked,wrong,low:readGauge(),mass:S.mass,alive:S.alive,x:hole.position.x}
  })
  console.log(width,lang,r)
  await page.waitForFunction(()=>+getComputedStyle(document.getElementById("massbar")).opacity>.98)
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+lang+width+'.png'})
  assert(r.locked>0&&r.alive&&r.mass<12000)
  assert.equal(r.wrong,0)
  assert.match(start[3],/^→ /)
  assert.deepEqual(r.low.slice(0,2),['11,999','12,000 M☉'])
  assert.match(r.low[2],/잠김|locked/)
  assert.match(r.low[3],/^→ /)
  assert(+r.low[3].slice(2)<+start[3].slice(2))
  const result=await page.evaluate(()=>{
   const pos=hole.position
   const small=spawnObj('rival',7000,pos.x+3,pos.z)
   small.vx=small.vz=0
   let unlocked=false,last=Infinity,steps=0
   for(let n=0;n<200&&S.alive&&!coreEaten;n++){
    __acc.step(.025,25);hud()
    if(coreEaten||S.tierIdx<3)continue
    const [,goal,label,value]=readGauge()
    if(goal||/잠김|locked/.test(label)||!value.startsWith('→ '))throw Error('재승급 후 안내 오류 '+readGauge())
    const gap=galCore.position.distanceTo(pos)-coreBoundary(rad(S.mass))
    if(gap>last||value.slice(2)!==(gap<1?'<1':gap<10?gap.toFixed(1):String(Math.round(gap))))throw Error('남은 거리 불일치 '+[last,gap,value])
    last=gap;steps++;unlocked=true
   }
   return [small.eaten,unlocked,steps>1,S.alive,coreEaten,$('coreRow').style.display]
  })
  await page.keyboard.up('ArrowRight')
  console.log('흡수·승급·진입·생존·합체·안내 해제',result)
  assert.deepEqual(result,[true,true,true,true,true,'none'])
  assert.deepEqual(await page.evaluate(()=>[3,40,120,1200,12000,120000].map(m=>playerMass(m-.001))),
   ['2.99','39.9','119.9','1,199','11,999','119,999'])
  const fit=await page.evaluate(()=>{
   const checks=[]
   const box=id=>$(id).getBoundingClientRect()
   const fits=()=>box('hud').right<=box('right').left&&box('objectiveName').right<=box('objectiveAt').left&&
      box('objectiveAt').right<=innerWidth&&box('mval').left>=0
   resetCoreResult()
   for(const goal of [3,40,120,1200,12000,120000]){
    S.mass=goal-.001;S.formIdx=formOf(S.mass);updateTier();hud()
    const n=Number($('mval').textContent.replaceAll(',',''))
    checks.push(n<goal&&n>=goal-1&&fits())
   }
   return checks
  })
  assert(fit.every(Boolean),JSON.stringify(fit))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
