// 엔진 호환성 회귀. 로컬 주소의 WebKit에서 TouchEvent 분기와 한 손 터치만 검사한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'

const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto((process.argv[2]??'http://localhost:3040/')+'?dev=1&lang=ko')
 await page.waitForFunction(()=>window.__acc)
 await page.locator('#startBtn').click()
 await page.waitForFunction(()=>__acc.state.alive)
 const runs=await page.evaluate(()=>{
  hideOnboard();__acc.clearField();__acc.setSpawn(false);clearFeats();__acc.setMass(16000);S.invT=100;__acc.step(.1)
  const canvas=renderer.domElement
  function touch(identifier,target,x,y){
   return document.createTouch(window,target,identifier,x,y,x,y)
  }
  function send(type,target,touches,changedTouches){
   const event=new TouchEvent(type,{bubbles:true,cancelable:true,
    touches:document.createTouchList(...touches),changedTouches:document.createTouchList(...changedTouches),
    targetTouches:document.createTouchList(...touches.filter(point=>point.target===target))})
   target.dispatchEvent(event)
   return event.defaultPrevented
  }
  window.checkCost=()=>{
   const left=touch(31,canvas,40,160),drag=touch(31,canvas,92,160)
   send('touchstart',canvas,[left],[left]);send('touchmove',canvas,[drag],[drag])
   const jet=$('actFlare'),wave=$('actWave')
   const point=(id,b)=>{const r=b.getBoundingClientRect();return touch(id,b,r.x+r.width/2,r.y+r.height/2)}
   const start=(b,others=[])=>{
    const t=point(b===jet?32:33,b)
    send('touchstart',b,[drag,...others,t],[t])
    return t
   }
   const end=(t,others=[],type='touchend')=>send(type,t.target,[drag,...others],[t])
   const set=(n,threat=null)=>{S.energy=n;S.intercept=threat;hud()}
   const n=S.flareCount,w=S.waveCount
   S.surgeT=0
   const threat=spawnObj('rival',S.mass*1.4,hole.position.x+rad(S.mass)*3,hole.position.z)
   set(.49,threat)
   const early=start(wave)
   set(.5,threat);end(early)
   const tooSoon=S.energy
   set(1,threat)
   const leave=start(jet)
   set(1);end(leave)
   const lostTarget=S.energy
   set(1,threat)
   // 같은 연속 경보에서 조준할 필요가 없는 중력파는 추격자가 바뀌어도 비용이 같다.
   const other=spawnObj('rival',S.mass*1.5,hole.position.x-rad(S.mass)*3,hole.position.z)
   const transfer=start(wave)
   set(1,other);end(transfer)
   const handover=S.energy
   set(1,threat)
   const expire=start(wave)
   set(1);end(expire)
   const normal=S.energy
   set(1,threat)
   const aimed=start(jet)
   set(1,other);end(aimed)
   const redirected=S.energy
   set(1,threat)
   const held=start(jet),counter=start(wave,[held])
   end(counter,[held]);hud()
   const paid=S.energy
   set(1);end(held)
   const leftover=S.energy
   set(1)
   const cancel=start(jet)
   const armed=jet.classList.contains('armed')
   const slide=touch(32,jet,80,70)
   send('touchmove',jet,[drag,slide],[slide])
   const dimmed=jet.classList.contains('cancelled')&&!jet.classList.contains('armed')
   send('touchmove',jet,[drag,cancel],[cancel])
   const restored=jet.classList.contains('armed')
   end(cancel,[],'touchcancel')
   const slipped=start(jet)
   end(touch(32,jet,80,70))
   const cancelled=S.energy
   end(start(jet));hud()
   const r={handover,normal,redirected,feedback:armed&&dimmed&&restored&&!jet.matches(".armed,.cancelled"),tooSoon,lostTarget,paid,leftover,cancelled,remaining:S.energy,steer:steer().mag,
    waves:S.waveCount-w,jets:S.flareCount-n,held:chargeTouches.size,
    disabled:jet.getAttribute('aria-disabled'),percent:$('surgePct').textContent}
   send('touchend',canvas,[],[drag])
   __acc.clearField()
   return r
  }
  window.dragAndArm=(jet=false)=>{
   S.energy=1;S.surgeT=0;hud()
   const left=touch(3,canvas,70,160),moved=touch(3,canvas,126,160)
   send('touchstart',canvas,[left],[left])
   send('touchmove',canvas,[moved],[moved])
   const buttons=jet?[$('actFlare'),$('actPulse')]:[$('actPulse'),$('actWave')]
   const points=()=>buttons.map((b,i)=>{
    const r=b.getBoundingClientRect()
    return touch(4+i,b,r.x+r.width/2,r.y+r.height/2)
   })
   const pressed=points()
   buttons.forEach((b,i)=>send('touchstart',b,[moved,...pressed.slice(0,i+1)],[pressed[i]]))
   window.releaseAfterTurn=()=>{
    const released=points()
    buttons.forEach((b,i)=>send('touchend',b,released.slice(i+1),[released[i]]))
    return S.energy
   }
   return [steer().mag,chargeTouches.size]
  }
  const left=touch(1,canvas,95,175),moved=touch(1,canvas,151,175)
  send('touchstart',canvas,[left],[left])
  send('touchmove',canvas,[moved],[moved])
  const count=()=>[S.surgeCount,S.pulseCount,S.waveCount,S.flareCount]
  const result=['actDash','actPulse','actWave','actFlare'].map((id,index)=>{
   S.energy=1;S.surgeT=0;S.shake=0;S.jetFire=0;shock.visible=false;hud()
   const button=$(id),r=button.getBoundingClientRect()
   const right=touch(2,button,r.x+r.width/2,r.y+r.height/2)
   const jitter=touch(2,button,right.clientX+2,right.clientY+2)
   const before=count()
   const ready=button.getAttribute('aria-disabled')==='false'
   const startCancelled=send('touchstart',button,[moved,right],[right])
   const moveCancelled=send('touchmove',button,[moved,jitter],[jitter])
   const endCancelled=send('touchend',button,[moved],[jitter])
   return {id,ready,startCancelled,moveCancelled,endCancelled,energy:S.energy,steer:steer(),
    counts:count().map((n,i)=>n-before[i]),index,
    effect:[S.surgeT>0,S.shake>0,shock.visible,S.jetFire>0][index]}
  })
  send('touchend',canvas,[],[moved])
  return result
 })
 for(const run of runs){
  console.log(JSON.stringify(run))
  const {id,index,...state}=run
  assert.deepEqual(state,{ready:true,startCancelled:true,moveCancelled:false,endCancelled:true,energy:0,
   steer:{x:1,z:0,mag:1},counts:runs.map((_,i)=>+(i===index)),effect:true},id)
 }

 const costs=await page.evaluate(()=>window.checkCost())
 console.log('충전 직전, 경보 해제, 중복 누름, 취소, 재발동',costs)
 assert.deepEqual(costs,{handover:.5,normal:1,redirected:1,feedback:true,tooSoon:.5,lostTarget:1,paid:.5,leftover:1,cancelled:1,remaining:0,steer:1,
  waves:2,jets:1,held:0,disabled:'true',percent:'0%'})

 // 시작 페이드 도중의 한 프레임을 조향 중 시야로 오인하지 않도록 끝까지 누른 채 측정한다.
 await page.evaluate(()=>window.dragAndArm())
 await page.waitForFunction(()=>['hud','massbar','right'].every(id=>getComputedStyle($(id)).opacity==='1'),null,{timeout:3000})
 assert.deepEqual(await page.evaluate(()=>[steer().mag,chargeTouches.size]),[1,2])
 if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/held.png'})
 await page.evaluate(()=>{clearSteering();S.energy=1;hud()})
 // 단일 WebKit 터치 입력으로 직접 누르고 합성 click이 중복 경로를 만들지 않는지 확인한다.
 const before=await page.evaluate(()=>{
  S.energy=1;S.surgeT=0;hud()
  window.compatClicks=0
  $('actPulse').addEventListener('click',()=>window.compatClicks++)
  return S.pulseCount
 })
 const box=await page.locator('#actPulse').boundingBox()
 assert(box)
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 assert.deepEqual(await page.evaluate(()=>[S.pulseCount,S.energy,window.compatClicks]),[before+1,0,0])
 for(const [width,height] of [[390,844],[844,390],[320,568],[568,320]]){
  assert.deepEqual(await page.evaluate(()=>window.dragAndArm()),[1,2])
  // 같은 방향에서 주소창만 움직이는 경우는 유지한다.
  const size=page.viewportSize()
  await page.setViewportSize({...size,height:size.height-10})
  await page.waitForFunction(h=>view.h===h,size.height-10)
  assert.deepEqual(await page.evaluate(()=>[steer().mag,chargeTouches.size]),[1,2])
  if(width===320){
   await page.evaluate(()=>{clearSteering();window.dragAndArm(true)})
   for(const event of ['hidden','blur','orientationchange']){
    const result=await page.evaluate(event=>{
     const before=[S.flareCount,S.pulseCount]
     if(event==='hidden'){
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
     }else window.dispatchEvent(new Event(event))
     // 회전 알림과 다음 화면 갱신 사이에 예전 좌표로 손을 떼는 경우도 취소돼야 한다.
     const status=[steer().mag,chargeTouches.size,$('actFlare').classList.contains('armed'),releaseAfterTurn()]
     return [...status,S.flareCount-before[0],S.pulseCount-before[1]]
    },event)
    console.log(event,result)
    assert.deepEqual(result,[0,0,false,1,0,0])
    if(event==='hidden'||event==='blur'){
     const stopped=()=>page.evaluate(()=>[PAUSE.manual,gpActive,S.t,S.invT,document.activeElement.id])
     const before=await stopped()
     assert.deepEqual([before[0],before[1],before[4]],[true,false,'resumeBtn'])
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
     assert.deepEqual(await stopped(),before)
     await page.tap('#resumeBtn')
     assert.deepEqual(await page.evaluate(()=>[PAUSE.on,gpActive]),[false,true])
    }
    assert.deepEqual(await page.evaluate(()=>window.dragAndArm(true)),[1,2])
   }
  }
  await page.setViewportSize({width,height})
  await page.waitForFunction(w=>view.w===w,width)
  const after=await page.evaluate(()=>[steer().mag,chargeTouches.size,window.releaseAfterTurn()])
  console.log(width,'회전 직후 조향, 예약 기술 수, 이전 손가락을 뗀 후 에너지',after)
  assert.deepEqual(after,[0,0,1])
  const before=await page.evaluate(()=>S.pulseCount)
  await page.tap('#actPulse')
  assert.deepEqual(await page.evaluate(()=>[S.pulseCount,S.energy]),[before+1,0])
 }
 assert.deepEqual(errors,[])
 console.log('WebKit 4개 DOM 터치 스킬과 단일 터치 1회 발동 통과, 페이지 에러 0')
}finally{
 await browser.close()
}
