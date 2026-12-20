// 조석 손실로 퀘이사에서 강등된 뒤 회피와 목적지 안내가 충돌하지 않아야 한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 for(const [width,height] of [[568,320],[1280,720]])for(const lang of ["ko","en"]){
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
  // 오른쪽 은하 중심을 향하는 도중 동일 선상에 큰 포식자가 접근한다.
  // 첫 지시 직전까지 같은 입력이고, 이후 도주와 계속 접근을 비교한다.
  const run=escape=>page.evaluate(escape=>{
   AU.muted=true
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+20
   S.invT=0;S.energy=.25;S.shield=0;S.vx=S.vz=0;S.highTier=4
   const {x,z}=hole.position
   galCore.position.set(x+500,0,z)
   S.mass=12050;updateTier();hud()
   const before=$('cval').textContent
   const rival=spawnObj('rival',38000,x+39,z)
   rival.vx=-9;rival.vz=0
   keys.ArrowRight=true
   a.step(.025,25);hud()
   const active={tier:S.tierIdx,danger:S.intercept===rival,line:$('drain').textContent,
    label:$('coreLabel').textContent,core:$('cval').textContent}
   keys.ArrowRight=!escape;keys.ArrowLeft=escape
   let conflict=0,tidal=0
   for(let n=0;n<48&&S.alive;n++){
    a.step(.025,25);hud()
    if(S.intercept||S.signal==='tidal'){
     if(/[←↖↑↗→↘↓↙]/.test($('cval').textContent))conflict++
     if(!S.intercept&&S.signal==='tidal')tidal++
    }
   }
   clearSteering()
   return {before,active,conflict,tidal,alive:S.alive,after:$('cval').textContent,peak:S.peak}
  },escape)
  const safe=await run(true),lost=await run(false)
  console.log(width,lang,safe.active,safe.conflict,safe.tidal,safe.alive,safe.after,lost.alive)
  assert.deepEqual(safe.active,lost.active)
  assert.match(safe.before,/^→ /)
  assert(safe.active.danger&&safe.active.tier===2)
  assert.match(safe.active.line,/←/)
  assert.match(safe.active.label,/잠김|locked/)
  assert.match(safe.active.core,/^\d+$/)
  assert.equal(safe.conflict+lost.conflict,0)
  assert(safe.tidal>0&&safe.alive&&!lost.alive)
  assert.match(safe.after,/^→ /)
  await page.click('#retryBtn')
  await page.waitForFunction(()=>S.alive&&S.retryMass>0)
  const retry=await page.evaluate(()=>{hud();return [S.retryMass,!!S.intercept,$('coreRow').style.display]})
  assert.deepEqual(retry,[lost.peak,false,'none'])
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
