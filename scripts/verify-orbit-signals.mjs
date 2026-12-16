// WebKit 호환성 검사. 로컬 서버에서 실행하고 점수·광고 등 외부 요청을 막는다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:844,height:390}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const base='http://127.0.0.1:3040/'
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'?dev=1&lang=ko')
 await page.waitForFunction(()=>!!window.__acc)
 const checks=await page.evaluate(()=>{
  const A=__acc,results=[]
  const check=(ok,name)=>{if(!ok)throw Error(name);results.push(name)}
  const start=mass=>{
   A.begin();A.hideOnboard();A.clearField();A.setSpawn(false);A.setMass(mass)
   S.modEvap=1
  }
  AU.muted=true
  let turns=0,alerts=0,tides=0
  AU.turn=()=>turns++;AU.fadeAlert=()=>alerts++;AU.warn=()=>tides++
  start(1.2)
  A.spawnTagged(.4,-12,0);const snack=__accTag
  A.spawnTagged(1.29,8,0);const target=__accTag,h=target.g.userData.halo
  A.step(.016)
  check(h.material.map===collisionRing&&turns===0,'큰 행성은 충돌 경고, 등장음 없음')
  check(h.scale.x*52/128>1.1,'천체 외곽에 표시')
  snack.g.position.copy(hole.position);A.step(.016)
  check(S.mass>target.mass&&h.material.map===RT&&target.turnAt===S.t,'성장 프레임에 즉시 전환')
  check(turns===1&&snack.g.userData.halo.material.opacity===0,'역전음 한 번, 삼킨 물체 고리 제거')
  A.setMass(1.2);A.step(.016)
  check(h.material.map===collisionRing,'다시 작아지면 즉시 위험')
  A.setMass(1.5);A.step(.016)
  check(turns===1,'연속 전환음 억제')
  start(.84);A.step(.016);hud()
  check(alerts===1&&$('drain').textContent.includes('3.9초')&&$('mval').textContent==='0.84','경고음과 소멸 예측 동시 시작')
  A.setMass(.73);A.spawnTagged(.43,1.2,0);A.step(.016);hud()
  check(A.feedCount()===1&&S.warnT===0&&alerts===1&&$('drain').textContent.includes('흡수 중'),'흡수 중 경고 중단')
  start(.74);mkFeat('nebula',0,0);A.step(.032)
  check(S.signal==='nebula'&&S.mass>.74&&S.warnT===0,'성운에서 회복')
  A.clearField();A.spawnTagged(2,1.45,0,'rival');A.step(.016)
  check(S.signal==='tidal'&&tides===1,'조석 위험 우선, 중복음 없음')
  const deltas=[]
  for(const mod of [1,1.7,.84]){
   start(.8);S.modEvap=mod;A.step(.016)
   const expected=S.secondsLeft,t=S.t
   A.step(7)
   const delta=Math.abs(S.t-t-expected)
   check(!S.alive&&delta<.04,'소멸 시각 오차 40ms 이내 ×'+mod)
   deltas.push(+(1000*delta).toFixed(1))
  }
  return {results,deltas}
 })
 console.log(checks)
 await page.click('#retryBtn',{timeout:5000})
 await page.waitForFunction(()=>S.alive)
 await page.evaluate(()=>{__acc.hideOnboard();__acc.clearField();__acc.setSpawn(false);__acc.setMass(3.2)})
 await page.waitForFunction(()=>S.formIdx===1)
 await page.click('#pauseBtn',{timeout:4000})
 const frozen=await page.evaluate(()=>[S.t,S.mass,PAUSE.manual])
 assert.equal(frozen[2],true)
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 assert.deepEqual(await page.evaluate(()=>[S.t,S.mass,PAUSE.manual]),frozen)
 await page.click('#resumeBtn')
 await page.waitForFunction(t=>S.t>t,frozen[0])
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.waitForFunction(()=>quietMotion.matches)
 const scale=await page.evaluate(()=>{
  const A=__acc; A.clearField(); A.spawnTagged(4,12,0);A.step(.016)
  const halo=__accTag.g.userData.halo,before=halo.scale.x
  A.setMass(5);A.step(.016);return [before,halo.scale.x,__accTag.wasFood]
 })
 assert.equal(scale[0],scale[1]);assert.equal(scale[2],true)
 for(const width of [320,390,600,1440]){
  await page.setViewportSize({width,height:720})
  await page.waitForFunction(w=>innerWidth===w&&view.w===w,width,{timeout:3000})
  const fit=await page.evaluate(()=>{
   const A=__acc
   PAUSE.manual=true;A.setMass(50000);A.step(.032);A.setEnergy(1);hud()
   const boxes=['#pauseBtn','#mute','#surge .gauge','#surge .act'].flatMap(sel=>
    [...document.querySelectorAll(sel)].map(e=>e.getBoundingClientRect()))
   return boxes.length===8&&boxes.every((a,i)=>a.width>0&&a.left>=0&&a.right<=innerWidth&&
    boxes.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))
  })
  assert.ok(fit,width+'px 조작부 잘림 또는 겹침')
 }
 assert.deepEqual(errors,[])
 console.log('재시작, 항성 진화 후 정지와 재개, 동작 줄이기 통과. 오류 0건')
}finally{await browser.close()}
