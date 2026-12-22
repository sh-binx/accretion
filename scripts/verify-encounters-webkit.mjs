// 조우 사건: 행성계·신호·초속도별·쌍둥이 블랙홀의 규칙과 보상, 정리, 이야기 이어짐, 안내 문구 배치.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),base='http://127.0.0.1:3040/index.html?dev=1&lang='
const browser=await webkit.launch(),errors=[]
const open=async(size=[844,390],lang='ko',save={})=>{
 const page=await browser.newPage({viewport:{width:size[0],height:size[1]},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)?r.fulfill({path:root+u.pathname}):r.abort()})
 await page.addInitScript(save=>{const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);for(const k in save)localStorage.setItem(k,save[k])},save)
 await page.goto(base+lang)
 await page.evaluate(()=>{
  AU.muted=true
  // 다른 천체·포식자 없이 사건 하나만 놓고 본다
  window.stage=(mass=90)=>{
   const A=__acc;A.begin();A.hideOnboard();A.setSpawn(false);A.setMass(mass)
   for(let i=0;i<12;i++){A.step(.05);A.clearField();A.setMass(mass)}
   nemesis=null;nemPending=1e9;S.evT=1e9;S.energy=0;S.shield=0;S.vx=S.vz=0;if(choiceOpen)closeChoice();resetRunMessages();mouseActive=true;target.copy(hole.position)
  }
  // 물체를 따라가되 keep 배 거리에서 멈춘다
  window.tick=(pick,keep=0,push=0)=>{
   const o=pick&&pick();mouseActive=true
   if(o){const p=o.g.position,dx=p.x-hole.position.x,dz=p.z-hole.position.z,d=Math.hypot(dx,dz)
    if(d>keep*rad(S.mass))target.set(p.x,0,p.z);else target.copy(hole.position)}
   else if(push){const v=hole.position.clone().sub(push).setY(0).setLength(400).add(hole.position);target.copy(v)} // push 자리에서 멀어진다
   else target.copy(hole.position)
   S.invT=9;S.evT=1e9;nemPending=1e9;if(choiceOpen)closeChoice();__acc.step(.0166)
  }
  window.alive=o=>objects.includes(o)&&!o.eaten
 })
 return page
}
try{
 const page=await open()
 // 1. 행성계: 별과 행성을 모두 삼키면 한 번만 채워 준다
 const whole=await page.evaluate(()=>{
  const out=[]
  for(const mass of [12,90,900]){
   stage(mass);__acc.fireEvent('system');const all=meet.all,score=S.score
   const near=Math.min(...all.map(o=>o.g.position.distanceTo(hole.position)/rad(S.mass)))
   let best=0,n=0
   while(meet&&n++<4000){tick(()=>all.filter(alive).sort((a,b)=>a.g.position.distanceTo(hole.position)-b.g.position.distanceTo(hole.position))[0]);best=Math.max(best,S.energy)}
   out.push({mass,near:+near.toFixed(1),systems:S.systems,left:all.filter(alive).length,best,gain:+(S.peak/mass).toFixed(2),score:S.score>score,loose:all.some(o=>o.path)})
  }
  return out
 })
 for(const r of whole){assert.equal(r.systems,1,JSON.stringify(r));assert.equal(r.left,0);assert.equal(r.best,1,JSON.stringify(r));assert(r.near>3,'머리 위에 나타나지 않는다 '+r.near);assert(r.score&&!r.loose);assert(r.gain<2.2,'한 번에 지나치게 커지지 않는다 '+JSON.stringify(r))}
 // 2. 별만 사라지면 남은 행성은 궤도를 떠난다. 궤도는 도는 동안 반지름이 변하지 않는다
 const loose=await page.evaluate(()=>{
  stage();__acc.fireEvent('system');const {sun,worlds}=meet
  const spread=worlds.map(()=>[])
  for(let i=0;i<60;i++){tick(null,0,sun.g.position);worlds.forEach((o,k)=>o.path&&alive(sun)&&spread[k].push(o.g.position.distanceTo(sun.g.position)))}
  const drift=Math.max(...spread.filter(a=>a.length>5).map(a=>(Math.max(...a)-Math.min(...a))/a[0]))
  releaseObj(sun);tick()
  return {drift,free:worlds.every(o=>!o.path),moving:worlds.filter(alive).every(o=>Math.hypot(o.vx,o.vz)>.5),over:!meet,systems:S.systems}
 })
 assert(loose.drift<.001,JSON.stringify(loose));assert(loose.free&&loose.moving&&loose.over);assert.equal(loose.systems,0)
 // 3. 신호: 머물면 교신, 생존 기회. 저절로 끌려오지 않고, 벗어나면 줄어든다
 const signal=await page.evaluate(()=>{
  stage();localStorage.removeItem('acc_hails');__acc.fireEvent('signal');const o=meet.o,from=S.mass
  let n=0;while(meet&&!meet.done&&n++<1500)tick(()=>o,5.2)
  const first={done:meet&&meet.done,hailed:S.hailed,shield:S.shield,pip:$('shieldPip').textContent,alive:alive(o),mass:S.mass<=from,saved:localStorage.getItem('acc_hails')}
  stage();S.shield=1;S.energy=0;__acc.fireEvent('signal');const q=meet.o;n=0
  while(meet&&meet.fill<.5&&n++<1500)tick(()=>q,5.2)
  const half=meet.fill;hole.position.x+=rad(S.mass)*14;for(let i=0;i<90;i++)tick()
  const fell=meet&&meet.fill<half;n=0
  while(meet&&!meet.done&&n++<2500)tick(()=>q,5.2)
  return {first,fell,second:[S.hailed,S.shield,S.energy],saved:localStorage.getItem('acc_hails')}
 })
 assert.deepEqual(signal.first,{done:true,hailed:1,shield:1,pip:'✦',alive:true,mass:true,saved:'1'})
 assert.equal(signal.fell,true);assert.deepEqual(signal.second,[1,1,1]);assert.equal(signal.saved,'2')
 // 4. 신호를 보내던 행성을 삼키면 질량을 얻고 기록에 남는다. 교신한 뒤 삼켜도 침묵으로 적힌다
 const hush=await page.evaluate(()=>{
  stage();__acc.fireEvent('signal');const o=meet.o,from=S.mass;let n=0
  while(meet&&n++<1500)tick(()=>o)
  __acc.gameOver();const quiet=document.querySelector('#overLog q')?.textContent
  stage();__acc.fireEvent('signal');const q=meet.o;n=0;while(meet&&!meet.done&&n++<1500)tick(()=>q,5.2)
  __acc.gameOver();const heard=document.querySelector('#overLog q')?.textContent
  return {grew:S.mass>0&&from>0,hushed:n>0,quiet,heard}
 })
 assert.match(hush.quiet,/대답하지 않는다/);assert.match(hush.heard,/이야기했다고/)
 // 5. 초속도별: 가만히 있으면 지나가고, 길을 막으면 잡힌다
 const dash=await page.evaluate(()=>{
  const run=chase=>{
   stage();S.boost=0;__acc.fireEvent('runaway');const o=meet.o;let n=0,near=1e9
   while(meet&&n++<900){near=Math.min(near,o.g.position.distanceTo(hole.position)/rad(S.mass))
    if(chase){const m=meet,ahead=(hole.position.x-m.mx)*m.cx+(hole.position.z-m.mz)*m.cz;mouseActive=true;target.set(m.mx+m.cx*ahead,0,m.mz+m.cz*ahead);S.invT=9;S.evT=1e9;nemPending=1e9;if(choiceOpen)closeChoice();__acc.step(.0166)}
    else tick()}
   return {caught:S.runaways,secs:+(n*.0166).toFixed(1),near:+near.toFixed(1),energy:S.energy,boost:S.boost>0,left:alive(o)}
  }
  return {idle:Array.from({length:6},()=>run(false)),cut:Array.from({length:6},()=>run(true))}
 })
 assert(dash.idle.every(r=>r.caught===0&&!r.left),'가만히 있으면 지나간다 '+JSON.stringify(dash.idle))
 assert(dash.cut.filter(r=>r.caught===1&&r.energy===1&&r.boost).length>=5,'길을 막으면 잡힌다 '+JSON.stringify(dash.cut))
 // 6. 쌍둥이: 둘 다 삼키면 보상, 내버려 두면 더 큰 포식자 하나
 const twins=await page.evaluate(()=>{
  stage();__acc.fireEvent('twins');const {a,b}=meet;let n=0
  const edible=[a,b].every(o=>o.mass<S.mass*.9)
  while(meet&&n++<3000)tick(()=>[a,b].filter(alive).sort((p,q)=>p.g.position.distanceTo(hole.position)-q.g.position.distanceTo(hole.position))[0])
  const both={twins:S.twins,left:[a,b].filter(alive).length,energy:S.energy}
  stage();__acc.fireEvent('twins');const x=meet.a,y=meet.b;n=0;while(meet&&n++<1200)tick()
  return {edible,both,secs:+(n*.0166).toFixed(1),one:alive(x)&&!alive(y),hunts:x.mass>S.mass*1.1,twins:S.twins,free:!x.twin,far:x.g.position.distanceTo(hole.position)/rad(S.mass)}
 })
 assert(twins.edible);assert.deepEqual(twins.both,{twins:1,left:0,energy:1});assert(twins.secs>12&&twins.secs<16,JSON.stringify(twins))
 assert(twins.one&&twins.hunts&&twins.free);assert.equal(twins.twins,0);assert(twins.far>5,'합쳐진 자리에서 바로 잡아먹지 않는다 '+twins.far)
 // 7. 사건 도중 다시 시작하거나 죽어도 남는 것이 없다
 const clean=await page.evaluate(()=>Object.keys(MEETS).filter(k=>!RIDDLES[k]).map(k=>{
  stage();__acc.fireEvent(k);for(let i=0;i<20;i++)tick();const shown=meetFx.visible||runFx.visible
  __acc.begin();const again=!meet&&!meetFx.visible&&!runFx.visible&&!objects.some(o=>o.path||o.twin||o.dash||o.signal)
  stage();__acc.fireEvent(k);for(let i=0;i<20;i++)tick();__acc.gameOver();const over=S.alive;__acc.begin()
  return [k,shown,again,over,!meet]
 }))
 for(const row of clean)assert.deepEqual(row.slice(1),[true,true,false,true],JSON.stringify(row))
 // 8. 나누는 차례: 같은 사건이 거푸 나오지 않고, 단계마다 어울리는 것만 나온다
 const deal=await page.evaluate(()=>{
  const seen=(mass,form,t)=>{stage(mass);S.formIdx=form;S.t=t;deck=[];lastMeet='';const out=[];for(let i=0;i<60;i++){const k=dealEvent();lastMeet=k;out.push(k)}return out}
  return {star:seen(12,1,30),hole:seen(200,2,80),early:seen(40,2,20)}
 })
 for(const list of Object.values(deal))assert(list.every((k,i)=>i===0||k!==list[i-1]),'거푸 나옴 '+list)
 assert(deal.star.every(k=>['system','signal','runaway','dark','gate','mirror'].includes(k)));assert.equal(new Set(deal.hole).size,11);assert(!deal.early.includes('twins'))
 // 9. 여덟 문장이 차례로 돌고, 단계 기록은 한 판에 한 번씩. 원정에서는 원정의 기록만 나온다
 const lines=await page.evaluate(()=>{
  stage();localStorage.setItem('acc_hails','0');const heard=[]
  for(let i=0;i<9;i++){resetRunMessages();hail();heard.push(MSGQ.find(m=>m.key==='hail').sub)}
  stage();S.observed=-1;const logs=[]
  for(let i=0;i<6;i++){for(let k=0;k<2;k++){resetRunMessages();observe(i);const m=MSGQ.find(m=>m.key==='observed');if(m)logs.push(m.sub)}}
  S.voyage={i:0};S.observed=-1;resetRunMessages();observe(0);const quiet=!MSGQ.length;S.voyage=null
  return {heard,logs,quiet}
 })
 assert.equal(new Set(lines.heard.slice(0,8)).size,8);assert.equal(lines.heard[8],lines.heard[0]);assert.equal(new Set(lines.logs).size,6);assert.equal(lines.logs.length,6);assert(lines.quiet)
 await page.close()
 // 10. 가장 긴 문장도 화면 안에서 잘리거나 버튼을 덮지 않는다
 const over=[]
 for(const lang of ['ko','en'])for(const size of [[844,390],[667,375],[568,320],[393,852],[360,640],[768,1024]]){
  const view=await open(size,lang)
  over.push(...await view.evaluate(async size=>{
   await document.fonts.ready
   const still=document.createElement('style');still.textContent='*{transition:none!important;animation:none!important}';document.head.append(still)
   stage();const bad=[],i=LANG==='ko'?0:1
   const DONE=[['행성계 완식','SYSTEM CLEARED'],['초속도별 포획','RUNAWAY CAUGHT'],['쌍둥이 완식','TWINS CLEARED'],['흩어지는 행성','PLANETS ADRIFT'],['끊긴 신호','SIGNAL LOST'],['쌍둥이 합체','TWINS MERGED']]
   const all=[...DONE.map(([ko,en])=>[{ko,en},['붙잡아 둘 별이 사라졌습니다','another black hole reached it first']]),...HAILS.map(l=>[{ko:'교신',en:'CONTACT'},l]),...OBSERVED.flat().map(l=>[{ko:'관측소의 기록',en:'OBSERVATORY LOG'},l]),...Object.keys(MEETS).map(k=>[k])]
   for(const [main,l] of all){
    resetRunMessages()
    if(l)pushMsg({kind:'b',pri:3,key:'x',main:L(main),sub:l[i]});else{MEETS[main]();endMeet();objects.slice().forEach(releaseObj);MSGQ.splice(0,MSGQ.length,...MSGQ.filter(m=>m.kind==='b'))}
    pumpMsg(performance.now()+1)
    const b=$('banner'),r=b.getBoundingClientRect(),name=size+' '+$('bsub').textContent.slice(0,24)
    if(b.style.opacity==='0'||!$('bsub').textContent){bad.push('안 보임 '+name);continue}
    if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)bad.push('화면 밖 '+name)
    for(const el of [$('bmain'),$('bsub')])if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+2)bad.push('잘림 '+name)
    const lines=el=>{const g=document.createRange();g.selectNodeContents(el);return new Set([...g.getClientRects()].map(q=>Math.round(q.top))).size}
    if(lines($('bmain'))>1||lines($('bsub'))>(innerWidth<400||innerHeight<340?3:2))bad.push('여러 줄 '+lines($('bmain'))+'/'+lines($('bsub'))+' '+name)
    for(const el of document.querySelectorAll('.act,#pauseBtn,#mute')){const q=el.getBoundingClientRect();if(q.width&&Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1)bad.push('단추 덮음 '+name+' '+(el.id||el.className))}
   }
   return bad
  },size).then(b=>b.map(x=>lang+' '+x)))
  await view.close()
 }
 assert.deepEqual(over,[])
 assert.deepEqual(errors,[])
 console.log('조우 사건 확인 통과',JSON.stringify({행성계:whole.map(r=>[r.mass,r.gain,r.near]),쌍둥이초:twins.secs,초속도별:dash.cut.map(r=>r.caught).join('')}))
}finally{await browser.close()}
