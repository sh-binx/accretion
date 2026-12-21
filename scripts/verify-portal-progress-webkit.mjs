// 제출 후보를 가상 출처로 열고, 실제 계정 없이 같은 탭의 모의 포털 기록을 재접속까지 유지한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const site='http://127.0.0.1:3040'
try{
 const records=process.argv.includes('--records')
 const settlement=records||process.argv.includes('--settlement')
 const device=process.argv.includes('--device-read')
 const migration=device||process.argv.includes('--migration')
 const broken=process.argv.includes('--corrupt')
 const readError=process.argv.includes('--read-error')
 const windowLoss=process.argv.includes('--window')
 for(const mode of broken?['accountBroken','accountBalance','importBroken','importLevels','localCorrupt','localGuest']:device?['deviceLevels','deviceMarker','deviceGuest','deviceBroken']:readError?['retryRead','localRead']:windowLoss?['window']:migration?['transfer','retryCopy','noCopy','noMarker','empty','existing']:records?['best','coreBest']:settlement?['lost','bonus','retry','coreRetry']:['reject','mirror','existing','denied','empty','disabled','late','wait','localDenied']){
  const core=mode==='coreRetry'||mode==='coreBest',lang=mode==='accountBalance'||mode==='importBroken'||mode==='deviceMarker'||core||mode==='localRead'||mode==='retryCopy'?'en':'ko'
  const viewport=broken||readError||migration?{width:740,height:360}:settlement?(core?{width:320,height:568}:{width:568,height:320}):{width:844,height:390}
  const page=await browser.newPage({viewport,hasTouch:true,isMobile:true})
  page.setDefaultTimeout(8500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.addInitScript(mode=>{
   window.caseName=mode
   if(['best','coreBest','lost','retry','coreRetry','bonus'].includes(mode)){
    const raf=requestAnimationFrame
    window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
   }
   if(!sessionStorage.seeded){
    sessionStorage.seeded='1'
    if(['retryRead','localRead','window','reject','mirror','existing','denied','wait','late','best','coreBest','lost','retry','coreRetry','bonus'].includes(mode)){
     Object.assign(sessionStorage,{acc_scorever:'2',acc_best:'900',acc_dust:'85',acc_up:'{"head":1}',
      acc_codex:'rock,planet',acc_ach:'ignite',acc_runs:'5',acc_onboard:'1'})
    }
    if(mode==='localCorrupt'||mode==='localGuest')localStorage.acc_up='{"head":-1,"_dust":85}'
    if(mode.startsWith('account')){
     sessionStorage.acc_up=mode==='accountBroken'?'{':'{"head":1,"_dust":-5}'
     sessionStorage.acc_dust='85'
    }
    if(mode.startsWith('import')){
     sessionStorage.acc_import_v1=mode==='importBroken'?'{':JSON.stringify({acc_up:'[]',acc_dust:'85'})
     localStorage.acc_cg_migrated='1'
    }
    Object.assign(localStorage,{acc_scorever:'2',acc_best:'100',acc_dust:'42',acc_codex:'star',acc_skin:'solar'})
   }
   if(mode.startsWith('device')&&!sessionStorage.recovered){
    localStorage.acc_up='{"head":1,"_dust":85}'
    if(mode==='deviceBroken')localStorage.acc_up='{'
    const get=Storage.prototype.getItem
    Storage.prototype.getItem=function(k){
     if(mode!=='deviceBroken'&&this===localStorage&&!sessionStorage.recovered&&k===(mode==='deviceMarker'?'acc_cg_migrated':'acc_up'))
      throw new DOMException('interrupted','SecurityError')
     return get.call(this,k)
    }
   }
   if(mode==='noMarker'&&!sessionStorage.recovered){
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
     if(this===localStorage&&k==='acc_cg_migrated')throw new DOMException('full','QuotaExceededError')
     return set.call(this,k,v)
    }
   }
   if(mode==='denied'||mode==='localDenied')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})
  },mode)
  await page.route(/^https?:/,route=>{
   const url=new URL(route.request().url())
   if(url.href==='https://sdk.crazygames.com/crazygames-sdk-v3.js')return route.fulfill({
    contentType:'application/javascript',body:`
     window.CrazyGames={SDK:{init:()=>new Promise(r=>window.finishInit=r),game:{loadingStop(){}},data:{
      getItem(k){
       if(caseName.endsWith('Read')&&k==='acc_up'&&!window.readReady){window.readFailed=true;throw Error('Read interrupted')}
       if(caseName==='disabled')throw Error('dataModuleDisabled');return sessionStorage.getItem(k)},
      setItem(k,v){
       if(!sessionStorage.recovered&&(
          (caseName==='transfer'&&['acc_best','acc_codex'].includes(k))||
          (['noCopy','retryCopy'].includes(caseName)&&k==='acc_import_v1')))throw Error('QuotaExceededError')
       if((['best','coreBest'].includes(caseName)&&k==='acc_best')||
          (caseName==='coreBest'&&['acc_up','acc_runs'].includes(k))||
          (caseName==='partial'&&k==='acc_runs')||
          (['reject','lost','retry','coreRetry'].includes(caseName)&&k==='acc_up')||
          (caseName==='mirror'&&k==='acc_dust')||(caseName==='bonus'&&k==='acc_streak'))throw Error('QuotaExceededError')
       if(caseName==='disabled')throw Error('dataModuleDisabled')
       sessionStorage.setItem(k,v)
      },
      removeItem(k){sessionStorage.removeItem(k)}
     }}}
    `})
   if(url.origin!==site||!['/index.html','/three.min.js'].includes(url.pathname))return route.abort()
   return route.fulfill({path:root+url.pathname})
  })
  const open=async(reopen=false)=>{
   const local=mode==='localDenied'||mode==='localCorrupt'||mode==='localGuest'
   await page.goto(site+'/index.html?lang='+lang+(local?'':'&portal=cg'))
   if(!local){
    await page.waitForFunction(()=>!!window.finishInit)
    if(mode==='late'||(mode==='wait'&&!reopen))await page.waitForSelector('#bootStatus button')
    assert(await page.evaluate(()=>document.querySelector('#start').inert))
    if(mode==='late')await page.tap('#bootStatus button')
    await page.evaluate(()=>finishInit())
    await page.waitForFunction(()=>!!PORTAL.sdk)
   }
   if(local&&!reopen){
    const status=page.locator('#bootStatus')
    await status.locator('.retryRead').waitFor()
    assert.equal(await status.locator('button:last-child').innerText(),'저장 없이 플레이')
    if(mode==='localCorrupt'){
     await page.evaluate(()=>localStorage.acc_up='{"head":1,"_dust":85}')
     await status.locator('.retryRead').tap()
    }else await status.locator('button:last-child').tap()
   }
   if(broken&&!local&&!reopen){
    const status=page.locator('#bootStatus')
    await page.waitForFunction(()=>!document.querySelector('#start').inert||document.querySelector('#bootStatus .retryRead'))
    const blocked=await page.evaluate(()=>document.querySelector('#start').inert)
    if(!blocked){
     await page.tap('#startUp')
     await page.tap('[data-up=head]')
     const after=await page.evaluate(()=>[metaLv('head'),dustBal(),sessionStorage.acc_up??null,sessionStorage.acc_import_v1??null])
     assert.fail(mode+' 손상된 기록에서 강화 허용 '+JSON.stringify(after))
    }
    const snapshot=()=>page.evaluate(()=>[sessionStorage.acc_up??null,sessionStorage.acc_dust??null,sessionStorage.acc_import_v1??null,localStorage.acc_dust])
    const before=await snapshot()
    await status.locator('.retryRead').tap()
    assert.deepEqual(await snapshot(),before)
    assert.equal(await status.locator('button:visible').count(),2)
    assert.equal(await status.locator('button:last-child').innerText(),lang==='ko'?'이 기기에서만 플레이':'Play on this device only')
    const guest=mode==='importLevels'
    if(guest)await status.locator('button:last-child').tap()
    else{
     await page.evaluate(()=>{
      const levels='{"head":1,"_dust":85}'
      if(caseName.startsWith('account'))sessionStorage.acc_up=levels
      else sessionStorage.acc_import_v1=JSON.stringify({acc_up:levels,acc_dust:'85'})
     })
     await status.locator('.retryRead').tap()
    }
   }
   if(device&&!reopen){
    await page.waitForFunction(()=>!document.querySelector('#start').inert||document.querySelector('#bootStatus .retryRead'))
    assert.deepEqual(await page.evaluate(()=>[document.querySelector('#start').inert,localStorage.acc_cg_migrated??null,
     sessionStorage.acc_up??null,sessionStorage.acc_import_v1??null]),[true,null,null,null],mode+' 불완전한 이전 금지')
    const guest=page.locator('#bootStatus button:last-child')
    assert.equal(await guest.innerText(),lang==='ko'?'저장 없이 플레이':'Play without saving')
    if(mode==='deviceGuest')await guest.tap()
    else{
     await page.evaluate(()=>{
      if(caseName==='deviceBroken'){
       if(localStorage.acc_up!=='{')throw Error('원본 변경')
       localStorage.acc_up='{"head":1,"_dust":85}'
      }
      sessionStorage.recovered='1'
     })
     await page.tap('#bootStatus .retryRead')
    }
   }
   if(!reopen&&['noMarker','noCopy','retryCopy'].includes(mode)){
    await page.waitForFunction(()=>!document.querySelector('#start').inert||document.querySelector('#bootStatus .retryRead'))
    const gate=await page.evaluate(()=>[document.querySelector('#start').inert,document.querySelectorAll('#bootStatus button:not([hidden])').length,localStorage.acc_dust,sessionStorage.getItem('acc_up')])
    assert.deepEqual(gate,[true,2,'42',null],mode+' 이전 실패 시 기기 전용으로 자동 시작하지 않음')
    const status=page.locator('#bootStatus')
    assert.match(await status.innerText(),lang==='ko'?/옮기/:/transfer/i)
    if(process.env.ORBIT_SHOTS)await page.screenshot({path:process.env.ORBIT_SHOTS+'/'+mode+'.png'})
    await page.tap('#bootStatus .retryRead')
    assert.equal(await status.locator('button').count(),2)
    assert(await page.evaluate(()=>document.querySelector('#start').inert))
    if(mode==='retryCopy'){
     await page.evaluate(()=>sessionStorage.recovered='1')
     await page.tap('#bootStatus .retryRead')
    }else await page.tap('#bootStatus button:last-child')
   }
   if(readError){
    await page.waitForFunction(()=>window.readFailed)
    if(process.env.ORBIT_SHOTS)await page.screenshot({path:process.env.ORBIT_SHOTS+'/'+mode+'.png'})
    const gate=await page.evaluate(()=>({blocked:document.querySelector('#start').inert,balance:dustBal(),choice:document.querySelectorAll('#bootStatus button:not([hidden])').length}))
    assert(gate.blocked&&gate.choice===2,'포털 읽기 실패 후 선택 없이 시작 '+JSON.stringify(gate))
    const choices=page.locator('#bootStatus button')
    const labels=await choices.allTextContents()
    const bounds=await choices.evaluateAll(nodes=>nodes.map(node=>{
     const {left,right,top,bottom,height}=node.getBoundingClientRect()
     return left>=0&&right<=innerWidth&&top>=0&&bottom<=innerHeight&&height>=44
    }))
    assert.deepEqual(bounds,[true,true])
    assert.deepEqual(labels,lang==='ko'?['다시 시도','이 기기에서만 플레이']:['Retry','Play on this device only'])
    await page.tap('#bootStatus .retryRead')
    assert.equal(await choices.count(),2)
    assert(await page.evaluate(()=>document.querySelector('#start').inert))
    if(mode==='retryRead'){
     await page.evaluate(()=>window.readReady=true)
     await page.tap('#bootStatus .retryRead')
    }else await page.tap('#bootStatus button:last-child')
   }
   await page.waitForFunction(()=>!document.querySelector('#start').inert)
  }
  if(windowLoss){
   await open()
   await page.evaluate(()=>{
    window.signals=[]
    PORTAL.sdk.game.gameplayStart=()=>signals.push('play')
    PORTAL.sdk.game.gameplayStop=()=>signals.push('stop')
   })
   await page.tap('#startBtn')
   await page.waitForSelector('body.playing.intro')
   await page.touchscreen.tap(422,195)
   await page.waitForFunction(()=>S.alive&&S.t>0)
   for(const event of ['blur','pagehide']){
    await page.keyboard.down('ArrowRight')
    const paused=await page.evaluate(event=>{
     dispatchEvent(new Event(event))
     dispatchEvent(new Event(event))
     return [PAUSE.manual,gpActive,S.t,S.invT]
    },event)
    assert.deepEqual(paused.slice(0,2),[true,false],event+' 직후 정지')
    await page.keyboard.up('ArrowRight')
    await page.evaluate(event=>{
     dispatchEvent(new Event(event==='blur'?'focus':'pageshow'))
    },event)
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    assert.deepEqual(await page.evaluate(()=>[PAUSE.manual,gpActive,S.t,S.invT]),paused)
    assert.equal(await page.evaluate(()=>document.activeElement.id),'resumeBtn')
    await page.tap('#resumeBtn')
    await page.waitForFunction(t=>S.t>t&&gpActive,paused[2])
    assert.equal(await page.evaluate(()=>steer().mag),0)
   }
   assert.deepEqual(await page.evaluate(()=>signals),['play','stop','play','stop','play'])
   for(const event of ['blur','pagehide']){
    const before=await page.evaluate(()=>{
     signals.length=0
     openChoice('TEST')
     return [choiceOpen,AU.ac.state,S.boons.length,S.t]
    })
    assert.equal(before[0],true)
    assert.equal(before[1],'running')
    const held=await page.evaluate(async event=>{
     dispatchEvent(new Event(event))
     dispatchEvent(new Event(event))
     await new Promise(resolve=>setTimeout(resolve,180))
     return [choiceOpen,AU.ac.state,gpActive,S.t,signals.slice()]
    },event)
    console.log('진화 선택 중 이탈',event,held)
    assert.deepEqual(held,[true,'suspended',false,before[3],['stop']])
    await page.evaluate(event=>dispatchEvent(new Event(event==='blur'?'focus':'pageshow')),event)
    assert.deepEqual(await page.evaluate(()=>[AU.ac.state,gpActive,choiceOpen]),['suspended',false,true])
    // 다른 탭으로 이동하는 단축키와 그래픽 정지 중인 늦은 클릭은 선택이 아니다.
    await page.evaluate(()=>{
     dispatchEvent(new KeyboardEvent('keydown',{code:'Digit1',ctrlKey:true}))
     PAUSE.graphics=true
     try{document.querySelector('#choiceWrap button').click()}finally{PAUSE.graphics=false}
    })
    assert.deepEqual(await page.evaluate(()=>[choiceOpen,S.boons.length,signals.slice()]),[true,before[2],['stop']])
    if(event==='blur')await page.keyboard.press('1')
    else await page.locator('#choiceWrap button').first().tap()
    await page.waitForFunction(()=>!choiceOpen&&gpActive&&AU.ac.state==='running')
    assert.deepEqual(await page.evaluate(()=>[S.boons.length,signals.slice()]),[before[2]+1,['stop','play']])
   }
   assert.deepEqual(errors,[])
   console.log('창 이탈과 페이지 이탈, 중복 신호, 재개 후 조향 해제 통과')
   await page.close()
   continue
  }
  if(settlement){
   const finish=async core=>page.evaluate(({core,records})=>{
    AU.muted=true;begin();hideOnboard()
    Object.assign(S,{peak:1,t:10,codexAtStart:CODEX.count(),score:records?2500:0})
    if(core){coreEaten=true;coreFinishTime=performance.now();coreFinishDelay=0;updateCoreCompletion(1)}
    else gameOver('evaporated')
    return [S.dustSettlement.daily,dustBal()]
   },{core,records})
   const stored=()=>page.evaluate(()=>{
    const m=JSON.parse(sessionStorage.acc_up)
    return [m._dust??+sessionStorage.acc_dust,m._streak??sessionStorage.acc_streak??null,m.head]
   })
   await open()
   const today=await page.evaluate(()=>localDay(0)+'|1')
   assert.deepEqual(await finish(core),[10,99])
   if(records){
    // 중심 흡수 결산에서 추가되는 진화 점수까지 화면에 찍힌 값과 대조한다.
    const label=core?'#coreResultStat dd':'#overStat dd'
    const score=Number((await page.locator(label).nth(core?2:0).textContent()).replaceAll(',',''))
    assert(score>=2500)
    const stats=()=>page.evaluate(()=>[STATS.best,+sessionStorage.acc_best,+sessionStorage.acc_runs])
    const retry=page.locator((core?'#coreDust':'#overDust')+' .dustSave button')
    assert.deepEqual(await stats(),[score,900,core?5:6])
    if(!await retry.count()){
     console.log(mode,'재저장 없음',await stats(),await stored())
     await open(true)
     console.log('재접속',await stats(),await stored())
     assert.fail('신기록 저장 실패가 표시되지 않음')
    }
    await page.evaluate(()=>window.caseName='partial')
    await retry.tap()
    assert.deepEqual(await stored(),[99,today,1])
    assert.deepEqual(await stats(),[score,score,core?5:6])
    if(core){
     assert.match(await retry.textContent(),/Unsaved/)
     await page.evaluate(()=>window.caseName='ok')
     await retry.tap()
     await page.tap('#coreContinue')
     await page.evaluate(()=>gameOver('evaporated'))
    }
    assert.equal(await page.locator('.dustSave button').count(),0)
    await open(true)
    assert.deepEqual(await stats(),[score,score,6])
    assert.deepEqual(await stored(),[99,today,1])
    assert.deepEqual(errors,[])
    console.log(mode,'최고점',score,'6판, 잔액 99, 출석 1회 유지')
    await page.close()
    continue
   }
   if(mode==='bonus'){
    assert.deepEqual(await stored(),[99,today,1])
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_streak')),null)
   }else{
    assert.deepEqual(await stored(),[85,null,1])
    const retry=page.locator((core?'#coreDust':'#overDust')+' .dustSave button')
    await retry.waitFor({state:'visible'})
    const rect=await retry.boundingBox()
    assert(rect.height>=44&&rect.x>=0&&rect.x+rect.width<=viewport.width,JSON.stringify(rect))
    if(process.env.ACC_SHOTS&&mode!=='lost')await page.screenshot({path:process.env.ACC_SHOTS+'/'+mode+'.png'})
    if(mode!=='lost'){
     await retry.tap()
     assert.match(await retry.textContent(),/임시 보관|Unsaved/)
     assert.deepEqual(await stored(),[85,null,1])
     await page.evaluate(()=>window.caseName='ok')
     await retry.tap()
     assert.deepEqual(await stored(),[99,today,1])
     assert.equal(await retry.count(),0)
     if(core){
      await page.tap('#coreContinue')
      await page.evaluate(()=>gameOver('evaporated'))
      assert.deepEqual(await stored(),[99,today,1])
      assert.equal(await page.locator('#overDust button').count(),0)
     }
    }
   }
   await open(true)
   await page.evaluate(()=>window.caseName='ok')
   assert.deepEqual(await finish(false),mode==='lost'?[10,99]:[0,103])
   assert.deepEqual(await stored(),[mode==='lost'?99:103,today,1])
   assert.deepEqual(errors,[])
   console.log(mode,'출석·잔액과 재접속 확인')
   await page.close()
   continue
  }
  const state=()=>page.evaluate(()=>({balance:dustBal(),head:metaLv('head'),dust:document.querySelector('#chipDust').textContent,
   best:STATS.best,codex:[...CODEX.seen].sort(),awards:[...AWARDS.got].sort(),onboarded}))
  const remote=['retryRead','reject','mirror','existing','denied','wait'].includes(mode)
  const expected=remote?{balance:85,head:1,dust:'✧ 85',best:900,codex:['planet','rock'],awards:['ignite'],onboarded:true}:
   {balance:42,head:0,dust:'✧ 42',best:100,codex:['star'],awards:[],onboarded:false}
  await open()
  if(mode==='localGuest'||mode==='localCorrupt'){
   if(mode==='localGuest'){
    assert.equal((await state()).balance,0)
    await page.tap('#startBtn')
    await page.waitForSelector('body.playing.intro')
    assert.deepEqual(await page.evaluate(()=>[localStorage.acc_up,localStorage.acc_dust,sessionOnly]),['{"head":-1,"_dust":85}','42',true])
   }else{
    assert.equal((await state()).balance,85)
    await page.tap('#startUp')
    await page.tap('[data-up=head]')
    await open(true)
    const result=await state()
    assert.deepEqual([result.balance,result.head],[25,2])
   }
   assert.deepEqual(errors,[])
   console.log(mode,'기기 기록 보호 확인')
   await page.close()
   continue
  }
  if(broken){
   const guest=mode==='importLevels'
   const original=await page.evaluate(()=>sessionStorage.acc_import_v1??null)
   assert.equal((await state()).balance,guest?42:85)
   await page.tap('#startUp')
   await page.tap('[data-up=head]')
   if(guest){
    assert.deepEqual(await page.evaluate(()=>[localStorage.acc_dust,sessionStorage.acc_import_v1,sessionStorage.acc_up??null]),['17',original,null])
    await page.evaluate(()=>sessionStorage.acc_import_v1=JSON.stringify({acc_up:'{"head":1,"_dust":85}',acc_dust:'85'}))
   }
   await open(true)
   const result=await state()
   assert.deepEqual([result.balance,result.head],guest?[85,1]:[25,2])
   assert.deepEqual(await page.evaluate(()=>[localStorage.acc_dust,sessionStorage.acc_import_v1??null]),[guest?'17':'42',null])
   assert.deepEqual(errors,[])
   console.log(mode,'원본 보존과 재접속 확인')
   await page.close()
   continue
  }
  if(device){
   const initial={...expected,head:1,balance:85,dust:'✧ 85'}
   if(mode==='deviceGuest'){
    assert.equal((await state()).balance,0)
    await page.evaluate(()=>storeEconomy({},42,false))
    await page.tap('#startUp')
    await page.tap('[data-up=head]')
    assert.equal((await state()).balance,17)
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_up')),null)
    await page.evaluate(()=>sessionStorage.recovered='1')
    await open(true)
   }
   assert.deepEqual(await state(),initial)
   await page.tap('#startUp')
   await page.tap('[data-up=head]')
   await open(true)
   assert.deepEqual(await state(),{...initial,head:2,balance:25,dust:'✧ 25'})
   assert.deepEqual(await page.evaluate(()=>[localStorage.acc_dust,JSON.parse(localStorage.acc_up),sessionStorage.acc_dust]),['42',{head:1,_dust:85},'25'])
   assert.deepEqual(errors,[])
   console.log(mode,'이전 전 원본 보존, 복구 후 강화 2단계·별먼지 25 확인')
   await page.close()
   continue
  }
  if(mode==='localDenied'){
   await page.tap('#startBtn')
   await page.waitForSelector('body.playing.intro')
   await page.touchscreen.tap(422,195)
   await page.waitForFunction(()=>S.t>0)
   assert.equal(await page.evaluate(()=>{STATS.best=927;return STATS.best}),927)
   assert.deepEqual(errors,[])
   console.log('로컬 저장소 거부 시 비행과 세션 기록 확인')
   await page.close()
   continue
  }
  assert.deepEqual(await state(),expected,mode+' 시작 기록')
  if(readError){
   await page.tap('#startUp')
   await page.tap('[data-up=head]')
   assert.equal((await state()).balance,remote?25:17)
   assert.deepEqual(await page.evaluate(()=>[localStorage.acc_dust,sessionStorage.acc_dust]),remote?['42','25']:['17','85'])
   assert.deepEqual(errors,[])
   console.log(mode,'재시도와 저장소 분리 확인')
   await page.close()
   continue
  }
  if(mode==='retryCopy'){
   await page.tap('#startUp')
   await page.tap('[data-up=head]')
   assert.deepEqual(await page.evaluate(()=>[localStorage.acc_dust,sessionStorage.acc_dust]),['42','17'])
   await open(true)
   assert.deepEqual(await state(),{...expected,head:1,balance:17,dust:'✧ 17'})
   assert.deepEqual(errors,[])
   console.log(mode,'첫 이전 재시도 후 강화·잔액을 포털에서 복원')
   await page.close()
   continue
  }
  if(['transfer','noCopy','noMarker'].includes(mode)){
   if(mode!=='transfer'){
    assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('acc_'))),[])
    assert.equal(await page.evaluate(()=>localStorage.getItem('acc_cg_migrated')),null)
    await page.tap('#startUp')
    await page.tap('[data-up=head]')
    assert.deepEqual(await page.evaluate(()=>[localStorage.acc_dust,sessionStorage.getItem('acc_up')]),['17',null])
   }else{
    assert.deepEqual(await page.evaluate(()=>[sessionStorage.getItem('acc_best'),sessionStorage.getItem('acc_codex')]),[null,null])
    await page.tap('#startUp')
    await page.tap('[data-up=head]')
    assert.equal((await state()).balance,17)
    await page.evaluate(()=>Object.assign(localStorage,{acc_best:'990',acc_codex:'planet'}))
   }
   await page.evaluate(()=>sessionStorage.recovered='1')
   await open(true)
   assert.deepEqual(await state(),{...expected,head:1,balance:17,dust:'✧ 17'},mode+' 이전 후 재접속')
   assert.deepEqual(await page.evaluate(()=>[sessionStorage.acc_best,sessionStorage.acc_codex,sessionStorage.getItem('acc_import_v1')]),['100','star',null])
   if(mode==='transfer'){
    // 다른 빈 계정이 같은 기기의 이전 기록을 다시 가져오지 않는다.
    await page.evaluate(()=>{for(const k of Object.keys(sessionStorage))if(k.startsWith('acc_'))sessionStorage.removeItem(k)})
    await open(true)
    const other=await state()
    assert.deepEqual([other.best,other.codex,other.balance,other.head],[0,[],0,0])
   }
   assert.deepEqual(errors,[])
   console.log(mode,'기기 기록 이전과 재접속 확인')
   await page.close()
   continue
  }
  await page.tap('#startUp')
  await page.tap('[data-up=head]')
  if(mode==='reject'){
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),'85','강화 기록을 쓸 수 없으면 별먼지를 차감하지 않는다')
   assert.deepEqual(await state(),expected)
   assert.match(await page.textContent('#upStreak'),/저장/)
   await open(true)
   assert.deepEqual(await state(),expected)
   assert.deepEqual(errors,[])
   console.log('기록 거부 시 잔액 유지와 재접속 확인')
   await page.close()
   continue
  }
  const balance=remote?25:17
  assert.equal((await state()).balance,balance)
  if(mode==='late'){
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),'85')
   assert.equal(await page.evaluate(()=>localStorage.getItem('acc_dust')),'17')
   assert.deepEqual(errors,[])
   console.log('대기 만료 후 연결된 SDK에 로컬 구매 기록을 덮어쓰지 않음')
   await page.close()
   continue
  }
  if(mode==='mirror')assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),'85')
  else if(mode!=='disabled')assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),String(balance))
  if(remote)assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_skin')),null,'다른 기기 선택을 기존 계정에 복사하지 않음')
  await open(true)
  assert.deepEqual(await state(),{...expected,balance,head:expected.head+1,dust:'✧ '+balance},mode+' 재접속')
  assert.deepEqual(errors,[])
  console.log(mode,'강화와 재접속 확인',expected.balance,balance)
  await page.close()
 }
}finally{await browser.close()}
