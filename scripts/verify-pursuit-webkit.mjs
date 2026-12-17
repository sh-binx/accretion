// 4판째 일반 생성 경로. 100ms마다 조작하고 25ms마다 퇴로를 읽는다.
// 이전 index.html 경로를 주면 그 판의 입력을 현재 판에 그대로 재생한다.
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
// 7624124의 자동 조향을 100ms 단위 입력으로 고정한다. 안내가 개선되면 새 조향은 같은 교대 지점을 지나지 않는다.
// 한 자리마다 가로 3방향, 세로 3방향, 흡인과 파동 두 비트를 담는다.
const crossings={
 2064:'55555566111155885865555558777221121202222120030a11111101333333333305113333333333337877077776551111188887h777776788336361188875858778c3333333366666866677655588222222225252525555555572g78788787782666663366363633c25252525252566666776676767888222272222222222b52222800013330322133c66666777777773370777611066666000003778878777777600000333666777557822276667555555222222111155552525033351112120800032201113368885110663333066373077701011112000333222000000333355l5555333333377776683055l5251111012222111135511111111111p11111p11111717181111111q111111p111116111p111117222161726172372',
 2065:'555555661111558858666663633333311110336b22225533330300303112000000355555555111102222777887875555522h5555527776677666767688h885550000000001010010100022211h22155a58858857777278768777773655h6666333666611112122255211112252332221122211110311001112333002235533022366363636300066671112000002338888885i5551111888552220022588557711277i7776652776667787717777583366111333362222222221o22888i88888j855555857666678222222255111111p111111111q11111771717177171p111117777338303555555555588888855322111o111118171711775555558665k558850117171555558558555577766677711p11111p1111171717171717171717717177738383'
}
async function checkCrossings(){
 for(const seed of [2064,2065]){
  const commands=Array.from(crossings[seed],letter=>{
   const k=parseInt(letter,36)
   return {x:k%3-1,z:Math.floor(k/3)%3-1,pull:!!(Math.floor(k/9)&1),wave:k>=18}
  })
  const run=await fly(seed,null,commands)
  console.log('고정 입력 교대',seed,run.corridor,run.flips)
  assert(run.corridor.length>=4&&run.flips===0,'교대 중 경보 재반전 또는 경로 누락 '+seed)
  if(seed===2064){
   assert(run.charge.every(([energy,cost,since])=>energy<cost&&cost===.5&&since==null),'충전 미달을 반격 기회로 기록')
   console.log('2064 충전',run.charge.map(([energy])=>Math.round(energy*100)))
  }
  if(seed===2065)assert(!run.corridor.includes('←'),'추격자 교대 중 포식 경로로 유도')
 }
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
 for(let seed=2044;seed<2068;seed++){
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
 console.log('네 번째 판 24경로',now)
 assert.ok(now.alerts>100&&now.goals>=22)
 assert.ok(now.flips<=now.alerts*.01,'150ms 안에 같은 방향으로 돌아온 횟수가 경보 100회당 1회 초과')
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
