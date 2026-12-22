// 4판째 일반 생성 경로. 100ms마다 조작하고 25ms마다 퇴로를 읽는다.
// 이전 index.html 경로를 주면 그 판의 입력을 현재 판에 그대로 재생한다.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
const errors=[]
async function fly(seed,previous,commands,policy,slot,guide=false,interval=400,resume=false,exit=false,reaction=null){
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 try{
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>{
   if(!r.request().url().startsWith(base))return r.abort()
   if(previous&&r.request().isNavigationRequest())return r.fulfill({path:previous,contentType:'text/html'})
   return r.continue()
  })
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
  await page.goto(base+'?dev=1&lang=ko')
  return await page.evaluate(({previous,seed,commands,policy,slot,guide,interval,resume,exit,reaction})=>{
   let state=seed,ms=5000
   Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   Object.defineProperty(performance,'now',{value:()=>ms})
   AU.muted=true;writeRecord('acc_runs',slot==null?3:0);__acc.begin();__acc.hideOnboard()
   // 위험 천체 가까이를 피하면서 질량을 모으고 은하 중심으로 접근한다.
   const exits=[]
   function steer(){
    const hr=rad(S.mass),p=hole.position
    let best=Infinity,x=0,z=0
    const enemies=objects.filter(o=>!o.eaten&&!canConsume(o))
    for(const o of objects){
     if(o.eaten||feedOf(o)||!canConsume(o))continue
     const dx=o.g.position.x-p.x,dz=o.g.position.z-p.z,l=Math.hypot(dx,dz)||1
     let score=l/(.68+.32*Math.min(1.6,o.mass/S.mass))
     if(S.turnTarget===o)score*=.5
     for(const t of enemies){
      const a=t.g.position.x-p.x,b=t.g.position.z-p.z,f=clamp((dx*a+dz*b)/(l*l),0,1)
      if(Math.hypot(a-dx*f,b-dz*f)<2.25*hr+t.r*1.2)score+=30
     }
     if(score<best){best=score;x=dx-S.vx*.13;z=dz-S.vz*.13}
    }
    if(S.mass>14500){x=galCore.position.x-p.x;z=galCore.position.z-p.z}
    if(S.intercept&&S.escapeDir!=null){x=Math.cos(S.escapeDir*Math.PI/4);z=Math.sin(S.escapeDir*Math.PI/4)}
    if(exit&&!S.intercept&&coreEscape()){
     hud()
     const angle=Number($('escapeTip').getAttribute('transform').slice(7,-1))*Math.PI/180
     exits.push(+S.t.toFixed(3));x=Math.cos(angle);z=Math.sin(angle)
    }
    const len=Math.hypot(x,z)||1
    const pull=S.energy>=1&&(salvageOpen()?policy!=='skip':S.peak<1200)
    const reserve=(policy==='save'||policy==='skip')&&S.shield>0
    return {x:Math.abs(x)/len>.41?Math.sign(x):0,z:Math.abs(z)/len>.41?Math.sign(z):0,
     pull,wave:!reserve&&!pull&&S.peak>=1200&&!!S.intercept&&S.energy>=.5}
   }
   let initialHunter=null,firstDir=null,follow=null
   const inputs=[],flanks=[]
   // 패배 화면이 현재 추격자를 지우기 직전에 원인과 마지막 연속 반격 시간을 읽는다.
   let capture=null
   const record=reportLoss
   reportLoss=(cause,mass,source,attacker)=>{
    const pursuit=attacker&&attacker===S.intercept
    capture={seed,cause,source,changed:!!initialHunter&&attacker!==initialHunter,t:+S.t.toFixed(3),energy:+S.energy.toFixed(2),shield:S.shield,saves:S.saves,pursuit:!!pursuit,
     warn:pursuit?Math.round((S.t-S.alertAt)*1000):null,ready:pursuit&&S.counterSince!=null?Math.round((S.t-S.counterSince)*1000):null}
    record(cause,mass,source,attacker)
   }
   const steps=slot!=null?interval/25:policy?12:4
   const picks=[]
   let offers=0,taken=0,lastOffer=0,recovered=0
   const corridor=[],charge=[]
   let previousThreat=null,endedAt=-1,startedAt=-1,brief=0,reappeared=0
   let waveAtStart,saveAtStart,tidal,collision,shortWave=0,shortSave=0,shortTidal=0,shortCrash=0
   let alerts=0,changes=0,flips=0,last=null,prior=null,until=-1
   for(let i=0;i<(commands?.length??1000)&&S.alive&&!coreEaten;i++){
    let c=commands?commands[i]:steer()
    if(reaction&&Math.abs(S.t-64.5)<1e-6){
     if(reaction.hold){c.x=0;c.z=1}
     if(reaction.read&&flanks.length&&flanks.at(-1)[0]===64.5){
      const angle=flanks.at(-1)[1]*Math.PI/180
      // 방금 피한 방향으로 계속 가되 새 접근 표식 쪽으로는 돌아서지 않는다.
      if(c.x*Math.cos(angle)+c.z*Math.sin(angle)>0){c.x=Number(keys.ArrowRight)-Number(keys.ArrowLeft);c.z=Number(keys.ArrowDown)-Number(keys.ArrowUp)}
     }
     follow=[c.x,c.z]
    }
    inputs.push(c)
    const direction=()=>{keys.ArrowRight=c.x>0;keys.ArrowLeft=c.x<0;keys.ArrowDown=c.z>0;keys.ArrowUp=c.z<0}
    direction()
    if(c.pull){
     const reward=salvageOpen()?S.salvage:0
     doPulse()
     if(reward&&!salvageOpen()){taken++;recovered+=reward}
    }
    if(c.wave)doWave()
    for(let j=0;j<steps&&S.alive&&!coreEaten;j++){
     // 2056번의 마지막 접근에서 첫 반응과 다음 정규 입력 한 번만 바꾼다.
     if(reaction&&!initialHunter&&S.intercept&&S.t>=64.25+reaction.delay/1000-1e-6){
      initialHunter=S.intercept
      firstDir=S.escapeDir
      c=steer()
      direction()
     }
     ms+=25
     // 초행 감속 중에도 입력 간격은 벽시계 기준으로 유지한다.
     const dt=guide?flightDelta(.025):.025
     const crashes=S.crashCount||0
     update(dt)
     // update는 피격 때 잔여 시간을 .3으로 채운 뒤 같은 프레임에 dt를 뺀다.
     const stripped=S.tidalT>=.3-dt-1e-8,crashed=(S.crashCount||0)>crashes
     if(salvageOpen()&&S.salvageUntil!==lastOffer){offers++;lastOffer=S.salvageUntil}
     if(S.intercept){
      if(!previous){
       if(S.intercept.g.userData.halo.material.opacity!==1)throw Error('현재 포식자 경보가 흐려짐')
       for(const o of objects){
        if(o!==S.intercept&&o.type==='rival'&&!o.eaten&&!o.wasFood){
         const alpha=o.g.userData.halo.material.opacity
         if(!(alpha>=.6&&alpha<1))throw Error('보조 포식자 식별 실패')
        }
       }
      }
      const dir=escapeHeading(S.intercept)
      if((seed===2065&&S.t>=58.37&&S.t<=58.53)||(seed===2064&&S.t>=56.57&&S.t<=56.79)){
       corridor.push(dir);charge.push([S.energy,waveCost(),S.counterSince])
      }
      if(last===null){
       alerts++
       if(previousThreat===S.intercept&&S.t-endedAt<.2)reappeared++
       startedAt=S.t
       waveAtStart=S.waveCount||0;saveAtStart=S.saves||0
       tidal=collision=false
      }
      else if(last!==dir){
       changes++
       if(prior===dir&&S.t<until)flips++
       prior=last;until=S.t+.15
      }
      tidal||=stripped;collision||=crashed
      last=dir
      previousThreat=S.intercept
      endedAt=S.t
     }else{
      if(last!==null&&S.t-startedAt<=.1+1e-7){
       brief++
       if((S.waveCount||0)>waveAtStart)shortWave++
       if((S.saves||0)>saveAtStart)shortSave++
       if(tidal||stripped)shortTidal++
       if(collision||crashed)shortCrash++
      }
      last=prior=null
     }
     if(reaction&&S.t>=64.25&&S.t<65){
      hud()
      if($('bearing').classList.contains('flank')){
       const angle=Number($('flankArc').getAttribute('transform').slice(7,-1))
       if(S.intercept||waveCost()!==1||S.escapeDir!=null)throw Error('접근 표시가 반격 조건을 변경함')
       const p=S.flank.g.position
       const expected=Math.atan2(p.z-hole.position.z,p.x-hole.position.x)*180/Math.PI
       if(Math.abs(angle-expected)>.501)throw Error('접근 방위 오차')
       flanks.push([+S.t.toFixed(3),angle])
      }
     }
     updateCore(dt);updateCamera(dt);cam.updateMatrixWorld()
     if(choiceOpen){
      const cards=window.__choicePick,card=cards[(slot??0)%cards.length]
      picks.push({time:S.t,card:card.id,options:cards.map(b=>b.id)})
      takeBoon(card)
      // 기존 패배 세 경로에서만 선택 직후 같은 방향을 다시 누른다. 일반 경로는 다음 입력까지 중립이다.
      if(resume)direction()
     }
    }
   }
   return {flanks,firstDir,follow,exits,capture,shortWave,shortSave,shortTidal,shortCrash,brief,reappeared,corridor,charge,wall:(ms-5000)/1000,tip:document.querySelector('#overMsg .result-note')?.textContent,inputs,picks,alerts,changes,flips,goal:coreEaten,time:S.t,mass:S.mass,offers,taken,recovered,waves:S.waveCount,saves:S.saves}
  },{previous:!!previous,seed,commands,policy,slot,guide,interval,resume,exit,reaction})
 }finally{await page.close()}
}
// 5ee6417에서 2064·2065 입력을 재생한 뒤 syncRings 직후 기록한 연속 25ms 장면.
// 생성 순서가 달라지면 이전 입력만으로는 교대 전에 사망한다. 상대 좌표와 관측 속도만
// 재생하고 경보 대상, 반격 여부, 회피 방향과 방향 유지 시간은 현재 빌드에서 계산한다.
async function checkCrossings(){
 const frames=JSON.parse(readFileSync(new URL('./pursuit-crossings.json',import.meta.url),'utf8'))
 assert.deepEqual(Object.keys(frames),['2064','2065'])
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 try{
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
  await page.goto(base+'?dev=1&lang=ko')
  for(const [seed,sequence] of Object.entries(frames)){
   const rows=await page.evaluate(sequence=>{
    AU.muted=true;writeRecord('acc_runs',3)
    __acc.begin();__acc.hideOnboard();__acc.clearField();__acc.setSpawn(false)
    S.formIdx=2;S.invT=0;S.shield=0;S.bhAt=0;S.steerDt=.025
    hole.position.set(0,0,0);galCore.visible=true
    const byId=new Map()
    return sequence.map((snap,i)=>{
     const {t,mass,tierIdx,vx,vz,energy,boost}=snap
     Object.assign(S,{t,mass,tierIdx,vx,vz,energy,boost})
     S.feeds=snap.feeds.map(([t,given])=>({t,given}))
     S.boons=[{spd:snap.spd}]
     if(Math.abs(flightSpeed()-snap.speed)>.001)throw Error('속도 불일치 '+t)
     galCore.position.set(snap.core[0],0,snap.core[1])
     // 개체 번호, 상대 x·z, 질량, 속도 x·z, 네메시스 여부, 추격 정지, 접근 시작 시각
     for(const [id,x,z,m,vx,vz,nemesis,jetStun,approachAt] of snap.rivals){
      if(!byId.has(id)){__acc.spawnTagged(m,x,z,'rival');byId.set(id,__accTag)}
      const o=byId.get(id)
      o.g.position.set(x,0,z)
      Object.assign(o,{mass:m,r:rad(m),vx,vz,nemesis,jetStun,approachAt})
     }
     if(i===0){
      S.escapeDir=snap.prior;S.escapeAt=snap.escapeAt
      if(snap.prior!=null){S.intercept=byId.get(snap.current);S.alertAt=snap.alertAt}
     }
     syncRings()
     if(!S.intercept||byId.get(snap.current)!==S.intercept)throw Error('추격자 교대 누락 '+t)
     return [escapeHeading(S.intercept),S.energy,waveCost(),S.counterSince]
    })
   },sequence)
   const course=rows.map(r=>r[0])
   console.log('추격자 교대',seed,course)
   assert(sequence.length>=7&&new Set(sequence.map(f=>f.current)).size>=2)
   assert.deepEqual(course,Array(sequence.length).fill(seed==='2064'?'↓':'↘'),'교대 중 잘못된 퇴로 또는 반전')
   if(seed==='2064')assert(rows.every(([,energy,cost,since])=>energy<cost&&cost===.5&&since==null),'충전 미달을 반격 기회로 기록')
   if(seed==='2065')assert(!course.includes('←'),'추격자 교대 중 포식 경로로 유도')
  }
 }finally{await page.close()}
}
try{
 const previous=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
 if(process.argv.includes('--flank')){
  for(const delay of [0,25]){
   const r=await fly(2056,previous,null,'save',null,false,300,false,true,{delay,read:true})
   console.log('측면 접근',delay,r.flanks,r.follow,r.time,r.goal)
   assert(r.flanks.filter(([t])=>t<=64.5).length>=4)
   assert(r.flanks.every(([,a])=>Math.abs(a)>90))
   assert.deepEqual(r.follow,[0,1])
   assert(r.time>65)
  }
  assert.deepEqual(errors,[])
 }else if(process.argv.includes('--reaction')){
  for(const delay of [0,25,50,75]){
   for(const hold of [false,true]){
    const r=await fly(2056,previous,null,'save',null,false,300,false,true,{delay,hold})
    console.log('반응',delay,hold,r.firstDir,r.follow,r.capture?.changed,r.time,r.tip)
    assert.equal(r.firstDir,2)
    // 후반의 다른 조우에서 패배할 수 있다. 최초 접근을 벗어난 사실만 확인한다.
    if(hold||delay>=50)assert(r.time>65)
    else if(!r.goal&&r.time<=65){
     assert.deepEqual(r.follow,[-1,-1])
     assert(r.capture.changed&&r.capture.energy<.5)
     if(!previous)assert(r.tip.includes('추격자가 바뀌었습니다'))
    }
   }
  }
  assert.deepEqual(errors,[])
 }else{
 await checkCrossings()
 if(process.argv.includes('--core')){
  let before=0,after=0
  const totals=[0,0,0,0,0,0]
  for(let seed=2044;seed<2068;seed++){
   const saved=await fly(seed,null,null,'save')
   const guided=await fly(seed,null,null,'save',null,false,300,false,true)
   if(previous){
    const prior=await fly(seed,previous,null,'save',null,false,300,false,true)
    const fixed=await fly(seed,null,prior.inputs,'save')
    for(const key of ['goal','time','waves','saves','mass'])assert.equal(fixed[key],prior[key],seed+' 중심 퇴로 입력 '+key)
    for(const [i,k] of ['alerts','brief','reappeared'].entries()){
     totals[i*2]+=prior[k];totals[i*2+1]+=fixed[k]
    }
    if(prior.goal)assert(guided.goal,'기존 중심 이탈 성공 경로 손실 '+seed)
    if(seed===2054)assert(guided.goal,'근접 재접근 시 반격 누락')
   }
   if(saved.goal)before++
   if(guided.goal)after++
   if(guided.exits.length||!saved.goal)console.log('중심 이탈',seed,guided.exits.slice(0,4),guided.exits.length,
    saved.capture?.source||'도달',+saved.time.toFixed(3),guided.capture?.source||'도달',+guided.time.toFixed(3))
   if(saved.capture?.source==='core')assert(guided.exits.length&&guided.goal,'중심 이탈 실패 '+seed)
   if(saved.goal)assert(guided.goal,'기존 성공 경로 손실 '+seed)
  }
  console.log('구제 우선 24경로 전후',before,after)
  if(previous){
   console.log('300ms 고정 조작 경보·짧은 경보·재등장 전후',totals)
   for(let i=0;i<6;i+=2)assert(totals[i]>=totals[i+1])
  }
 }
 if(process.argv.includes('--losses')){
  const cases=[[2049,'core'],[2054,'rival'],[2056,'rival'],[2058,'core']]
  for(const [seed,source] of cases){
   const saved=await fly(seed,null,null,'save')
   const wave=await fly(seed,null,null,'wave')
   console.log('구제 우선',seed,saved.capture??'도달',saved.tip??'', '중력파 우선 도달',wave.goal)
   // 생존 경로가 새로 생겨도 허용한다. 다른 원인으로 패배하면 다시 분석한다.
   assert(wave.goal)
   if(!saved.goal){
    assert.equal(saved.capture?.source,source)
    if(saved.tip?.includes('쓸 수 있었습니다'))assert(saved.capture.ready>=150)
   }
  }
 }
 const results=[],old=[]
 const from=Number(process.env.SEED||2044),runs=Number(process.env.RUNS||72)
 for(let seed=from;seed<from+runs;seed++){
  const prior=previous?await fly(seed,previous):null
  const next=await fly(seed,null,prior?.inputs)
  if(prior){
   old.push(prior)
   // 교대 시험에서는 짧은 경보 두 개가 하나로 이어질 수 있다. 실제 진행과 소비한 파동은 동일해야 한다.
   const same=process.argv.includes('--handover')?['goal','time','mass','waves','saves']:['alerts','goal','time','mass']
   for(const k of same)assert.equal(next[k],prior[k],seed+' 동일 입력 '+k)
  }
  if(seed===2065){
   console.log('추격자 교대 25ms',prior?.corridor,next.corridor)
   if(next.corridor.length)assert(!next.corridor.includes('←'),'추격자 교대 중 포식 경로로 유도')
   if(process.argv.includes('--handover')){
    const live=previous?await fly(seed):next
    for(const row of [prior,live].filter(Boolean)){
     const {time,goal,alerts,brief,reappeared,flips}=row
     console.log('화살표를 따라간 판',seed,{time,goal,alerts,brief,reappeared,flips})
    }
    assert(live.goal&&live.flips===0)
   }
  }
  results.push(next)
 }
 function summary(rows){
  const total=k=>rows.reduce((n,r)=>n+Number(r[k]),0)
  return {brief:total('brief'),wave:total('shortWave'),save:total('shortSave'),tidal:total('shortTidal'),crash:total('shortCrash'),goals:total('goal'),alerts:total('alerts'),changes:total('changes'),flips:total('flips')}
 }
 const now=summary(results)
 if(previous){
  console.log('기존',summary(old))
  if(process.argv.includes('--handover')){
   const total=(rows,k)=>rows.reduce((n,row)=>n+row[k],0)
   for(const key of ['alerts','brief','reappeared','flips']){
    console.log(key,total(old,key),total(results,key))
    assert(total(results,key)<=total(old,key),'추격자 교대 후 증가 '+key)
   }
  }
 }
 console.log('네 번째 판',runs,'경로',now)
 assert.ok(now.alerts>100&&now.goals>=runs*.9)
 // 실제 빈도는 100회당 0.8~1.2회다. 표본이 작으면 우연히 넘으므로 72판을 모아 1.5회를 넘을 때만 나빠진 것으로 본다.
 assert.ok(now.flips<=now.alerts*.015,'150ms 안에 같은 방향으로 돌아온 횟수가 경보 100회당 1.5회 초과')
 // 300ms마다 조작한다. 구제권이 있을 때 중력파를 아끼는 경로와 회수만 포기하는 경로를 비교한다.
 if(process.argv.includes('--recoil')){
  for(const policy of ['wave','save','skip']){
   const rows=[]
   for(let seed=2044;seed<2068;seed++)rows.push(await fly(seed,null,null,policy))
   const sum=key=>rows.reduce((n,r)=>n+Number(r[key]),0)
   console.log('짧은 경보',policy,summary(rows))
   console.log('300ms',policy,{goals:sum('goal'),waves:sum('waves'),saves:sum('saves'),
    offers:sum('offers'),taken:sum('taken'),recovered:Math.round(sum('recovered'))})
   assert(sum('goal')>=20)
   if(policy==='save')assert(sum('taken')>0&&sum('recovered')>0)
   if(policy==='skip')assert.equal(sum('taken'),0)
  }
 }
 // 초행 설정에서 400ms 간격으로 조작하고, 같은 판에서 다른 위치의 카드를 계속 골라 본다.
 if(process.argv.includes('--feedback')){
  for(const [seed,slot,tip] of [[2049,1,'다음엔'],[2057,0,'남기고'],[2064,0,'쓸 수']]){
   const fixed=await fly(seed,null,null,null,slot,false,400,true)
   assert(!fixed.goal&&fixed.tip?.includes(tip),seed+' '+fixed.tip)
   const guided=await fly(seed,null,null,null,slot,true,400,true)
   console.log('초행 감속',seed,guided.goal?'도달':guided.tip)
   assert(guided.goal||guided.tip?.includes('50%'))
  }
 }
 // --guided는 실제 초행 감속을 반영하고 입력 간격만 바꿔 시간과 실패 경로를 기록한다.
 const guided=process.argv.includes('--guided')
 for(const interval of guided?[300,400]:process.argv.includes('--draft')?[400]:[]){
  const groups=[[],[],[]]
  for(let seed=2044;seed<2068;seed++){
   const choices=[]
   for(const slot of [0,1,2]){
    const row=await fly(seed,null,null,null,slot,guided,interval)
    if(!row.goal)console.log('미도달',interval,seed,slot,row.tip)
    groups[slot].push(row)
    assert(row.picks.length>0)
    const first=row.picks[0]
    if(slot)assert.deepEqual(first.options,choices[0].options)
    choices.push(first)
    const picked=new Set()
    for(const step of row.picks){
     assert(!step.options.some(id=>picked.has(id)))
     picked.add(step.card)
    }
   }
   assert.equal(new Set(choices.map(c=>c.card)).size,3)
  }
  const median=a=>{a.sort((x,y)=>x-y);return (a[11]+a[12])/2}
  for(const [i,rows] of groups.entries()){
   const goals=rows.filter(r=>r.goal).length
   console.log('초행',interval,i+1,{goals,wall:median(rows.map(r=>r.wall)),first:median(rows.map(r=>r.picks[0].time)),end:median(rows.map(r=>r.time))})
   assert(goals>=20)
  }
 }
 assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
