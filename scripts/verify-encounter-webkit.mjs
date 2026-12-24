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
  window.encounter=(distance,energy,mass=18000)=>{
   A.begin();A.hideOnboard();A.clearField();A.setSpawn(false);A.setMass(mass)
   A.step(2,25);A.clearField();nemesis=null;nemPending=999
   S.invT=0;S.shield=0;S.energy=energy
   A.spawnTagged(mass*13/9,distance*rad(S.mass),0,'rival')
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
 // 입력 시간과 게임 시간을 구분한다. 구제권이 없는 첫 접근에만 감속하고 반격 즉시 원속도로 돌아와야 한다.
 const training=await page.evaluate(()=>{
  writeRecord('acc_runs',0)
  window.encounter(6,.6,600)
  S.shield=1;__acc.step(.2,25)
  if(!S.intercept||S.guideUntil||flightDelta(.025)!==.025)return '구제권 보유 중 감속'
  window.encounter(6,.6,600)
  for(let i=0;i<33;i++){
   const dt=flightDelta(.025)
   update(dt);updateCore(dt)
  }
  hud()
  return [S.alive,flightDelta(.025)<.025,$('drain').textContent]
 })
 assert.deepEqual(training,[true,true,'포식 위험 · ← 드래그 / 중력파 탭 50%'])
 await page.locator('#actWave').tap()
 const limits=await page.evaluate(()=>{
  const blocked=S.repels===1&&flightDelta(.025)===.025
  const factors=[2200,12000,18000,24000].map(m=>{
   __acc.setMass(m)
   return +flowFactor().toFixed(2)
  })
  window.encounter(6,.49,600);__acc.step(.2,25);hud()
  const low=$('drain').textContent
  writeRecord('acc_runs',3)
  window.encounter(6,.6,2200);__acc.step(.2,25)
  const veteran=!S.training&&!!S.intercept&&flightDelta(.025)===.025&&flowFactor()<1
  writeRecord('acc_runs',0);__acc.startDaily()
  return {blocked,factors,low,veteran,daily:!S.training}
 })
 assert.deepEqual(limits,{blocked:true,factors:[1,1,.86,.72],low:'포식 위험 · ← 드래그',veteran:true,daily:true})
 // 네 번째 판의 작은 블랙홀에서도 경보가 있어야 한다. 다른 추격자가 퇴로를 막으면 옆으로 튼다.
 const route=await page.evaluate(()=>{
  const a=__acc
  a.setDaily(false);writeRecord('acc_runs',3)
  window.encounter(6,1,600);a.step(.1,25);hud()
  const indicated=$('bearing').classList.contains('on')&&$('drain').textContent.includes('←')
  a.spawnTagged(860,-5*rad(S.mass),0,'rival')
  __accTag.vx=__accTag.vz=0;hud()
  const detour=$('escapeTip').getAttribute('transform')!=='rotate(180)'
  // 중력파를 50%로 누른 뒤 경보가 사라진 경우와 회수 시간이 끝난 경우를 재현한다.
  window.expirePress=(id,expire)=>{
   const button=$(id),r=button.getBoundingClientRect()
   const touch=document.createTouch(window,button,3,r.x+r.width/2,r.y+r.height/2)
   const list=document.createTouchList(touch),empty=document.createTouchList()
   const send=(type,touches)=>button.dispatchEvent(new TouchEvent(type,{
    bubbles:true,cancelable:true,touches,targetTouches:touches,changedTouches:list
   }))
   send('touchstart',list);expire();send('touchend',empty)
  }
  window.expirePress('actWave',()=>{a.clearField();syncRings()})
  const protectedCost=S.energy===1&&S.waveCount===0
  // 실시간 경보가 한 번 끊기면 같은 물체가 다시 잡혀도 이전 터치로 비용을 지불하지 않는다.
  window.encounter(4,1,600);a.step(.05,25);hud()
  const target=S.intercept
  window.expirePress('actWave',()=>{
   if(!target)throw Error('경보 준비 실패')
   S.invT=1;syncRings()
   if(S.intercept)throw Error('해제 실패')
   S.invT=0;syncRings()
  })
  const separate=S.intercept===target&&S.energy===1&&!S.waveCount
  window.encounter(4,.6,600);S.invT=.3;a.step(.05,25);hud()
  return {indicated,detour,protectedCost,separate,early:S.invT>0&&!!S.intercept}
 })
 for(const [key,pass] of Object.entries(route))assert(pass,key)
 await page.locator('#actWave').tap()
 assert.deepEqual(await page.evaluate(()=>[S.repels,Math.round(S.energy*100)]),[1,10])
 const recoil=await page.evaluate(()=>{
  window.recoil=(m=8000)=>{
   window.encounter(.5,1,m);S.shield=1;__acc.step(.025,25);hud()
  }
  window.recoil()
  const available=salvageOpen()&&S.shield===0&&Math.abs(S.salvage-1200)<1
  window.expirePress('actPulse',()=>{S.t=S.salvageUntil})
  const expired=S.energy===1&&S.pulseCount===0&&!salvageOpen()
  window.recoil(18000)
  const late=!salvageOpen()
  window.recoil()
  return {available,expired,late,mass:S.mass,amount:S.salvage}
 })
 assert(recoil.available&&recoil.expired&&recoil.late)
 await page.locator('#actPulse').tap()
 const outcome=await page.evaluate(()=>{
  const m=S.mass
  const spent=S.energy===0&&!salvageOpen()
  S.energy=1;doPulse()
  const once=S.mass===m
  __acc.begin()
  return {m,spent,once,reset:!S.salvage&&!S.waveUntil}
 })
 assert.deepEqual(outcome,{m:recoil.mass+recoil.amount,spent:true,once:true,reset:true})
 // 버튼을 누른 뒤 놓기 전 창이 닫혀도 일반 기술로 전환되어 전량이 소모되면 안 된다.
 const releases=[]
 for(const input of ['shift','mouse','space','wave']){
  await page.evaluate(wave=>{
   if(wave){window.encounter(4,1,600);__acc.step(.05,25);hud()}
   else window.recoil()
  },input==='wave')
  const button=page.locator(input==='wave'?'#actWave':'#actPulse')
  const r=await button.boundingBox()
  const key=input==='shift'?'Shift':input==='space'?'Space':null
  if(input==='space')await button.focus()
  if(key)await page.keyboard.down(key)
  else{
   await page.mouse.move(r.x+r.width/2,r.y+r.height/2)
   await page.mouse.down()
  }
  await page.evaluate(wave=>{
   if(wave){if(!S.intercept)throw Error('경보 준비 실패');__acc.clearField();syncRings()}
   else S.t=S.salvageUntil
   hud()
  },input==='wave')
  if(key)await page.keyboard.up(key)
  else await page.mouse.up()
  releases.push(await page.evaluate(()=>[S.energy,S.pulseCount,S.waveCount]))
 }
 assert.deepEqual(releases,Array.from({length:4},()=>[1,0,0]))
 for(const input of ['shift','mouse','space']){
  await page.evaluate(()=>window.recoil())
  if(input==='shift')await page.keyboard.press('Shift')
  else if(input==='space')await page.locator('#actPulse').press('Space')
  else await page.locator('#actPulse').click()
  assert.deepEqual(await page.evaluate(()=>[S.energy,S.pulseCount,salvageOpen()]),[0,1,false],input)
 }
 await page.evaluate(()=>{window.encounter(4,1,600);__acc.step(.05,25);hud()})
 await page.locator('#actWave').click()
 assert.deepEqual(await page.evaluate(()=>[S.energy,S.waveCount,S.repels]),[.5,1,1])
 console.log('회수·중력파 만료 시 자원 보존과 유효 시간 내 발동 통과')
 // 충전량과 시간은 별개다. 충전할 때, 돌진할 때, 놓친 다음의 안내를 비교한다.
 for(const lang of ['ko','en']){
  for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1440,900]]){
   await page.setViewportSize({width,height})
   const info=await page.evaluate(lang=>{
    setLang(lang,false);view=readView();applyView(view);applyCameraView();window.recoil()
    const pulse=$('actPulse'),bar=$('drain')
    const read=()=>{
     hud()
     const r=bar.getBoundingClientRect(),b=pulse.getBoundingClientRect()
     return {line:bar.textContent,label:$('surgeLab').textContent,off:pulse.getAttribute('aria-disabled'),
      fit:bar.scrollWidth<=bar.clientWidth+1&&r.left>=0&&r.right<=innerWidth+1&&b.bottom<=innerHeight+1,
      mark:pulse.classList.contains('reclaim'),remaining:parseFloat(pulse.style.getPropertyValue('--remaining'))}
    }
    S.energy=.58
    const low=read();doPulse()
    const held=salvageOpen()&&S.energy===.58
    S.t+=1.1;S.energy=1;S.surgeT=.3
    const dash=read()
    S.surgeT=0
    const ready=read()
    S.t=S.salvageUntil;S.energy=.99;S.signal=''
    const expired=read()
    return {low,held,dash,ready,expired}
   },lang)
   const {low,held,dash,ready,expired}=info
   const action=lang==='ko'?'당기기':'Pull'
   assert(held&&low.mark&&low.off==='true'&&low.line.includes('42%')&&!low.line.includes(action),JSON.stringify(low))
   assert(dash.off==='true'&&!dash.line.includes(action))
   assert(ready.off==='false'&&ready.line.includes(action)&&ready.remaining<low.remaining&&ready.remaining>0)
   assert(!expired.mark&&!expired.line.includes(action)&&!expired.remaining)
   for(const state of [low,dash,ready,expired])assert(state.fit,lang+' '+width+' '+state.line)
  }
 }
 // 같은 포식자를 두고 충전과 경보의 순서만 바꾼다. 마지막 프레임의 흡수는 입력 기회가 아니다.
 for(const lang of ['ko','en']){
  const feedback=await page.evaluate(lang=>{
   setLang(lang,false)
   function loss(energy,readyFor,swap=false){
    window.encounter(6,energy);__acc.step(.2,25)
    const rival=S.intercept
    if(!rival)throw Error('접근 경보 누락')
    S.energy=.7
    if(readyFor>0){
     if(swap)S.intercept=null
     syncRings()
     S.t+=readyFor
    }
    gameOver('eaten',rival.mass,'rival',rival)
    return $('overMsg').querySelector('.result-note').textContent
   }
   return [loss(.5,0),loss(.49,0),loss(.49,.025),loss(.49,.2),loss(.5,.025,true)]
  },lang)
  const ready=lang==='ko'?'중력파를 쓸 수':'Wave was ready'
  assert.deepEqual(feedback.map(t=>t.includes(ready)),[true,false,false,true,false],feedback.join(' / '))
  assert(feedback.every(t=>t.includes('50%')))
  const swaps=await page.evaluate(()=>{
   function replay(other,gap,age){
    window.encounter(6,.42);__acc.step(.2,25)
    const first=S.intercept
    if(!first)throw Error('첫 경보 누락')
    first.eaten=true;syncRings()
    S.t+=gap
    if(other){
     __acc.spawnTagged(first.mass,2*rad(S.mass),0,'rival')
     __accTag.vx=-3*rad(S.mass)
    }else first.eaten=false
    syncRings()
    const rival=S.intercept
    if(!rival||other===(rival===first))throw Error('교대 대상 불일치')
    S.t+=age
    gameOver('eaten',rival.mass,'rival',rival)
    return $('overMsg').querySelector('.result-note').textContent
   }
   return [replay(false,.1,.2),replay(true,.6,.2),replay(true,.1,.6),replay(true,.1,.2)]
  })
  const switched=lang==='ko'?'추격자가 바뀌었습니다':'A second hunter'
  assert.deepEqual(swaps.map(t=>t.includes(switched)),[false,false,false,true],swaps.join(' / '))
 }
 console.log('4판째 접근·양쪽 포위·무적 종료 예고·터치 만료·반동 회수와 재시작 통과')
 assert.deepEqual(errors,[])
 console.log('회피·충전 경계·강착·중복 승급 방지·터치 재도전 통과')
}finally{await browser.close()}
