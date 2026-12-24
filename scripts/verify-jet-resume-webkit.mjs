// 원반을 잃은 적은 실제로 언제부터 추격하고 먹이를 가져가는가.
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  let seed=2046
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  const raf=requestAnimationFrame
  window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
 })
 await page.goto('http://127.0.0.1:3040/?dev=1&lang=ko')
 const rows=await page.evaluate(()=>{
  const a=__acc,rows=[]
  let hits=[],resumes=[]
  const fire=AU.jet,resume=AU.resumeHunt
  AU.jet=function(hit){hits.push(hit);fire.call(this,hit)}
  AU.resumeHunt=function(){resumes.push(S.t);resume?.call(this)}
  AU.muted=true;writeRecord('acc_runs',4)
  for(const ms of [16,25,50])for(const loaded of [0,1,6])for(const second of [0,.5,1.9])for(const apex of [false,true]){
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+20
   S.invT=50;S.energy=1;S.vx=S.vz=0
   const {x,z}=hole.position,hr=rad(S.mass)
   for(let i=0;i<loaded;i++)captureBody(spawnObj('planet',900,x+hr,z))
   const target=spawnObj('rival',S.mass*1.25,x+hr*6,z)
   target.vx=target.vz=0
   if(apex){nemPending=0;target.nemesis=true;nemesis=target}
   const mass=target.mass;hits=[];resumes=[]
   doFlare()
   const start=S.t
   let chase=null,ate=null,drift=0,claimed=0,repeat=0,previous=0
   for(let n=0;n<700&&S.t-start<7;n++){
    const t=S.t-start
    if(second&&!repeat&&t>=second){
     S.energy=1;previous=target.jetStun;doFlare();repeat=t
    }
    // 매 틱 같은 자리에 새 먹이가 있어도 차단된 라이벌이 낚아채면 안 된다.
    const food=spawnObj('rock',100,target.g.position.x+hr*.25,target.g.position.z)
    food.vx=food.vz=0
    a.step(ms/1000,ms)
    if(chase==null&&target.vx<-.01)chase=S.t-start
    if(ate==null&&food.eatBy===target)ate=S.t-start
    if(target.jetStun>0){
     drift=Math.max(drift,Math.abs(target.mass-mass))
     if(food.eatBy===target||food.domA===target)claimed++
    }
    if(objects.includes(food))releaseObj(food)
    if(chase!=null&&ate!=null)break
   }
   rows.push({ms,loaded,second,apex,chase,ate,drift,claimed,repeat,previous,hits,resumes:resumes.map(t=>t-start),held:objects.includes(target)})
  }
  AU.jet=fire;AU.resumeHunt=resume
  return rows
 })
 console.log('검사',rows.length,'선점',rows.reduce((n,r)=>n+r.claimed,0),'질량변동 최대',Math.max(...rows.map(r=>r.drift)))
 console.log(rows.filter(r=>r.ms===25&&r.loaded===6&&r.apex))
 // 빗나감, 양극 동시 명중, 역전으로 먹이가 된 사냥꾼.
 const signals=await page.evaluate(()=>{
  const a=__acc,hits=[]
  const fire=AU.jet,resume=AU.resumeHunt
  let resumes=0
  AU.jet=hit=>hits.push(hit)
  AU.resumeHunt=()=>resumes++
  for(const count of [0,2,1]){
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+20
   S.invT=50;S.energy=1;S.vx=S.vz=0
   const {x,z}=hole.position
   for(let j=0;j<count;j++){
    const rival=spawnObj('rival',S.mass*1.25,x+(j?-6:6)*rad(S.mass),z)
    rival.vx=rival.vz=0
    if(!j){nemPending=0;rival.nemesis=true;nemesis=rival}
   }
   doFlare()
   if(count===1)nemesis.mass=S.mass*.75
   a.step(3.1,25)
  }
  AU.jet=fire;AU.resumeHunt=resume
  return {hits,resumes}
 })
 console.log('빗나감·양극·역전',signals)
 assert.deepEqual(signals,{hits:[false,true,true],resumes:1})
 const levels=await page.evaluate(async exportAudio=>{
  if(exportAudio)window.jetClips={}
  const renders={}
  for(const kind of ['miss','hit','hunt','mute']){
   const ac=AU.ac=new OfflineAudioContext(1,28800,48000)
   AU.master=ac.createGain();AU.master.gain.value=.85;AU.master.connect(ac.destination)
   AU.muted=kind==='mute'
   if(kind!=='hunt')AU.jet(kind!=='miss')
   if(kind==='hunt'||kind==='mute')AU.resumeHunt?.()
   const pcm=(await ac.startRendering()).getChannelData(0)
   if(exportAudio)window.jetClips[kind]=Array.from(pcm)
   const db=n=>Math.round(200*Math.log10(Math.max(1e-6,n)))/10
   const rms=(a,b)=>db(Math.sqrt(pcm.slice(a*48,b*48).reduce((sum,x)=>sum+x*x,0)/((b-a)*48)))
   renders[kind]={peak:db(pcm.reduce((m,x)=>Math.max(m,Math.abs(x)),0)),body:rms(20,80),tail:rms(125,265),end:rms(530,600)}
  }
  AU.ac=AU.master=null;AU.muted=true
  return renders
 },!!process.env.ACC_SHOTS)
 if(process.env.ACC_SHOTS){
  const clips=await page.evaluate(()=>window.jetClips)
  for(const [kind,samples] of Object.entries(clips)){
   const buf=Buffer.alloc(samples.length*2+44)
   buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8)
   buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22)
   buf.writeUInt32LE(48000,24);buf.writeUInt32LE(96000,28);buf.writeUInt16LE(2,32)
   buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(buf.length-44,40)
   samples.forEach((x,i)=>buf.writeInt16LE(Math.round(32767*x),44+2*i))
   await writeFile(process.env.ACC_SHOTS+'/jet-'+kind+'.wav',buf)
  }
 }
 console.log('제트 출력 dBFS',levels,'명중·재개 신호',rows[1].hits,rows[1].resumes)
 for(const [kind,r] of Object.entries(levels)){
  if(kind==='mute')assert.equal(r.peak,-120)
  else assert(r.peak< -6&&r.body> -48&&r.end<r.body-22,kind) // 공통 잔향의 꼬리는 남되 본음보다 충분히 작아야 한다
 }
 assert(levels.hit.tail>levels.miss.tail+10&&levels.hunt.tail> -45)
 for(const r of rows){
  const due=r.second?r.repeat+Math.max(3,r.previous):3+r.loaded*.25
  assert(r.held&&r.chase!=null&&r.ate!=null&&r.claimed===0&&r.drift<.001,JSON.stringify(r))
  assert.equal(r.chase,r.ate)
  // 차단 종료 후 처음으로 시작하는 틱이 끝난 시각을 관찰한다.
  const resumed=(Math.ceil(due*1000/r.ms-1e-8)+1)*r.ms/1000
  assert.deepEqual(r.hits,r.second?[true,true]:[true])
  assert.equal(r.resumes.length,r.apex?1:0)
  if(r.apex)assert(Math.abs(r.resumes[0]+r.ms/1000-r.chase)<1e-6)
  assert(Math.abs(r.chase-resumed)<1e-6,JSON.stringify(r))
 }
 // 같은 각도와 거리에서 충돌을 피할 시간을 번 만큼 원반 성장 기회를 잃는지 확인한다.
 const trade=await page.evaluate(()=>{
  const a=__acc
  const results=[]
  for(const launch of [false,true])for(const loaded of [false,true]){
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+30
   S.invT=0;S.shield=0;S.energy=1;S.vx=S.vz=0
   const {x,z}=hole.position,hr=rad(S.mass)
   if(loaded)for(let i=0;i<6;i++)captureBody(spawnObj('planet',900,x+hr,z))
   const target=spawnObj('rival',S.mass*1.75,x+hr*6,z)
   target.vx=target.vz=0
   const start=S.t
   if(launch)doFlare()
   a.step(1,25)
   const mass=S.mass
   let danger=null
   for(let i=0;i<700&&S.alive;i++){
    a.step(.025,25)
    if(S.intercept&&danger==null)danger=S.t-start
   }
   results.push({launch,loaded,mass,danger,alive:S.alive,time:S.t-start})
  }
  return results
 })
 console.log('회피 유예와 성장',trade)
 assert(trade[1].mass>trade[3].mass)
 assert(trade[3].danger>trade[2].danger+1&&trade[2].danger>trade[0].danger)
 const core=await page.evaluate(()=>{
  const a=__acc
  a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
  a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+20
  S.invT=0;S.vx=S.vz=0;S.escapeDir=null
  const {x,z}=hole.position
  galCore.position.set(x+180,0,z)
  const rival=spawnObj('rival',22000,x-100,z)
  rival.vx=rival.vz=0
  escapeHeading(rival)
  const ready=S.escapeDir
  a.setMass(10700);updateTier();S.escapeDir=null
  escapeHeading(rival);hud();render()
  const warning=$('cval').textContent
  const retreat=S.escapeDir
  const angle=retreat*Math.PI/4
  keys.ArrowRight=Math.cos(angle)>.4;keys.ArrowLeft=Math.cos(angle)<-.4
  keys.ArrowDown=Math.sin(angle)>.4;keys.ArrowUp=Math.sin(angle)<-.4
  a.step(.85,25)
  return {ready,retreat,warning,alive:S.alive,dist:galCore.position.distanceTo(hole.position)}
 })
 console.log('티어 하락 뒤 중심 접근',core)
 assert(core.ready===0&&core.retreat!==0&&core.warning.includes('위험')&&core.alive&&core.dist>160)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
