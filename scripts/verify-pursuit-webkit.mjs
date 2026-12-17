// 4판째 일반 생성 경로. 100ms마다 조작하고 25ms마다 퇴로를 읽는다.
// 이전 index.html 경로를 주면 그 판의 입력을 현재 판에 그대로 재생한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
const errors=[]
async function fly(seed,previous,commands,policy,slot,guide=false,interval=400,resume=false){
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
  return await page.evaluate(({seed,commands,policy,slot,guide,interval,resume})=>{
   let state=seed,ms=5000
   Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   Object.defineProperty(performance,'now',{value:()=>ms})
   AU.muted=true;writeRecord('acc_runs',slot==null?3:0);__acc.begin();__acc.hideOnboard()
   // 위험 천체 가까이를 피하면서 질량을 모으고 은하 중심으로 접근한다.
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
    const len=Math.hypot(x,z)||1
    const pull=S.energy>=1&&(salvageOpen()?policy!=='skip':S.peak<1200)
    const reserve=(policy==='save'||policy==='skip')&&S.shield>0
    return {x:Math.abs(x)/len>.41?Math.sign(x):0,z:Math.abs(z)/len>.41?Math.sign(z):0,
     pull,wave:!reserve&&!pull&&S.peak>=1200&&!!S.intercept&&S.energy>=.5}
   }
   const inputs=[]
   const steps=slot!=null?interval/25:policy?12:4
   const picks=[]
   let offers=0,taken=0,lastOffer=0,recovered=0
   const corridor=[]
   let previousThreat=null,endedAt=-1,startedAt=-1,brief=0,reappeared=0
   let alerts=0,changes=0,flips=0,last=null,prior=null,until=-1
   for(let i=0;i<(commands?.length??1000)&&S.alive&&!coreEaten;i++){
    const c=commands?commands[i]:steer()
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
     ms+=25
     // 초행 감속 중에도 입력 간격은 벽시계 기준으로 유지한다.
     const dt=guide?flightDelta(.025):.025
     update(dt)
     if(salvageOpen()&&S.salvageUntil!==lastOffer){offers++;lastOffer=S.salvageUntil}
     if(S.intercept){
      const dir=escapeHeading(S.intercept)
      if(seed===2065&&S.t>=58.37&&S.t<=58.53)corridor.push(dir)
      if(last===null){
       alerts++
       if(previousThreat===S.intercept&&S.t-endedAt<.2)reappeared++
       startedAt=S.t
      }
      else if(last!==dir){
       changes++
       if(prior===dir&&S.t<until)flips++
       prior=last;until=S.t+.15
      }
      last=dir
      previousThreat=S.intercept
      endedAt=S.t
     }else{
      if(last!==null&&S.t-startedAt<=.1+1e-7)brief++
      last=prior=null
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
   return {brief,reappeared,corridor,wall:(ms-5000)/1000,tip:document.querySelector('#overMsg .result-note')?.textContent,inputs,picks,alerts,changes,flips,goal:coreEaten,time:S.t,mass:S.mass,offers,taken,recovered,waves:S.waveCount,saves:S.saves}
  },{seed,commands,policy,slot,guide,interval,resume})
 }finally{await page.close()}
}
try{
 const previous=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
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
   assert(next.corridor.length>=4&&!next.corridor.includes('←'),'추격자 교대 중 포식 경로로 유도')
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
  return {goals:total('goal'),alerts:total('alerts'),changes:total('changes'),flips:total('flips')}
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
}finally{await browser.close()}
