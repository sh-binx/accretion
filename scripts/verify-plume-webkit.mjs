// 같은 질량에서 두 방향으로 분출한다. 화면 바깥쪽 절반만 읽어 중심부 광자 고리는 제외한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 const rows=[]
 for(const [width,height,lang] of [[844,390,'ko'],[568,320,'en'],[390,844,'ko'],[320,568,'en']]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.addInitScript(()=>{
   let state=2044
   Math.random=()=>((state=state*16807%2147483647)/2147483647)
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true;writeRecord('acc_runs',4)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=0
   S.invT=100;S.energy=1;S.vx=0;S.vz=0
   spawnNemesis();nemesis.g.position.set(hole.position.x+(view.w>view.h?300:0),0,hole.position.z+(view.w>view.h?0:300))
   hideMsgs();hud()
   for(let i=0;i<60;i++)updateCamera(.05)
   doFlare()
   a.step(.325,25)
   hideMsgs();hud()
   const r=$('apex').getBoundingClientRect()
   joyStart({clientX:r.x+r.width*.5,clientY:r.y+54,identifier:15})
   hud();render()
  })
  await page.waitForFunction(()=>getComputedStyle($('hud')).opacity==='1',null,{timeout:3000})
  const row=await page.evaluate(()=>{
   const r=$('apex').getBoundingClientRect(),j=$('joy').getBoundingClientRect()
   const overlap=r.left<j.right&&j.left<r.right&&r.top<j.bottom&&j.top<r.bottom
   const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   const raw=new Uint8Array(w*h*4)
   function grab(){
    render()
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw)
   }
   jets.visible=false;grab()
   const before=raw.slice()
   jets.visible=true;grab()
   let white=0,lit=0
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(Math.abs((w>h?x/w:y/h)-.5)<.25)continue
    const k=(y*w+x)*4
    if(raw[k+2]-before[k+2]>24)lit++
    if(Math.min(raw[k],raw[k+1],raw[k+2])>=250&&before[k]<245)white++
   }
   return {w,h,lit,white,overlap,visible:r.left>=0&&r.right<=view.w&&r.width>0&&r.bottom<=view.h}
  })
  rows.push(row)
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/plume-'+width+'.png'})
  const timer=await page.evaluate(()=>{
   nemesis.jetStun=3.25;hud()
   const a=$('apex'),r=a.getBoundingClientRect()
   return {text:a.textContent,box:r.toJSON(),cut:a.scrollWidth>a.clientWidth+1}
  })
  assert(timer.text.includes('3.3')&&!timer.cut,JSON.stringify(timer))
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/recover-'+width+'.png'})
  row.conflicts=await page.evaluate(()=>{
   const a=$('apex'),conflicts=[]
   function dock(id){
    const el=$(id),r=el.getBoundingClientRect()
    if(r.right>view.w||r.bottom>view.h||r.height<10||el.scrollWidth>el.clientWidth+1)conflicts.push(id+'-clip')
    for(const key of ['joy','surge','mute','pauseBtn','apex','feedwrap']){
     const b=$(key).getBoundingClientRect()
     if(r.left<b.right&&b.left<r.right&&r.top<b.bottom&&b.top<r.bottom)conflicts.push(id+'-'+key)
    }
   }
   // 첫 축척 전환이 조향과 겹칠 때 배너와 HUD 중 실제로 정보를 표시하는 쪽을 잰다.
   const scale=()=>{
    const b=$('banner'),d=$('drain')
    const visible=b.style.opacity==='1'&&b.textContent.includes('×10')
    const cue=visible?b:d
    if(!cue.textContent.includes('×10'))conflicts.push('missing-scale')
    const r=cue.getBoundingClientRect()
    for(const id of ['joy','apex','surge','hud','right']){
     const box=$(id).getBoundingClientRect()
     if(r.left<box.right&&box.left<r.right&&r.top<box.bottom&&box.top<r.bottom)conflicts.push('scale-'+id)
    }
    if(r.left<0||r.right>view.w||cue.scrollWidth>cue.clientWidth+1)conflicts.push('cut')
   }
   // 화면에 처음 보일 때와 실제로 엄지가 닿는 지점에서 다시 확인한다.
   gridStep=0;MSGQ.length=0;msgUntil=msgPri=0;hideMsgs()
   updateCamera(.05);hud();scale()
   if(view.w>view.h){
    joyStart({clientX:80,clientY:view.h-113,identifier:15})
    hud();scale()
   }
   S.intercept=nemesis;hud()
   if(!$('drain').classList.contains('intercept')||$('drain').textContent.includes('×10')||
      ($('banner').style.opacity==='1'&&$('banner').textContent.includes('×10')))conflicts.push('danger')
   S.intercept=null;hud();scale()
   S.t+=3.1;hud()
   if($('drain').textContent.includes('×10'))conflicts.push('expired-scale')
   if(view.w>view.h){
    for(const x of [72,120,160,175,190,205,215,230]){
     joyStart({clientX:x,clientY:view.h-114,identifier:15})
     const feed=$('feedwrap').getBoundingClientRect(),thumb=$('joy').getBoundingClientRect()
     if(feed.left<thumb.right&&feed.right>thumb.left&&feed.top<thumb.bottom&&feed.bottom>thumb.top)conflicts.push('feed-joy-'+x)
     // 직전에 떴던 제트 안내와 뒤이은 도감 모두 확인한다.
     hideMsgs();msgPri=msgUntil=0;MSGQ.length=0
     banner('Jet flare','Both poles blast — the axis is swept and you are kicked clear',3)
     hud();dock('banner')
     hideMsgs();msgPri=msgUntil=0
     pushMsg({kind:'c',type:'rival',pri:1,key:'entry'});hud();dock('codex')
     joyEnd()
     if($('codex').matches('.thumb-dock,.thumb-side')||$('feedwrap').classList.contains('steer'))conflicts.push('stuck')
    }
   }
   if(view.w>view.h)joyStart({clientX:72,clientY:150,identifier:15})
   hud()
   function check(){
    const r=a.getBoundingClientRect()
    for(const id of ['joy','right','surge','hud']){
     const b=$(id).getBoundingClientRect()
     if(r.left<b.right&&b.left<r.right&&r.top<b.bottom&&b.top<r.bottom)conflicts.push(id)
    }
   }
   check()
   nemesis.jetStun=0;hud();check()
   if(a.classList.contains('recover'))conflicts.push('expired')
   nemesis.mass=S.mass*.7;nemesis.supplyUntil=S.t+12;hud();check()
   pendingBlast={at:S.t+3};hud();check()
   pendingBlast=null;nemesis=null;nemPending=S.t+10;hud();check()
   joyEnd();hud()
   if(a.getBoundingClientRect().left>=view.w/2)conflicts.push('release')
   return conflicts
  })
  if(width>height)for(const x of [72,120,160,175,230]){
   const report=await page.evaluate(x=>{
    S.intercept=null;S.feeds=[];hideMsgs();msgPri=msgUntil=0;MSGQ.length=0
    joyStart({clientX:x,clientY:view.h-114,identifier:15})
    const long=Object.keys(FACTS).sort((a,b)=>cFact(b).length-cFact(a).length)[0]
    pushMsg({kind:'c',type:long,pri:1,key:'entry'});hud()
    S.feeds=Array.from({length:3},()=>({t:1,dur:2,deep:.16}))
    hud()
    const feed=$('feedwrap'),codex=$('codex')
    const overlap=(a,b)=>a.right>b.left&&b.right>a.left&&a.top<b.bottom&&b.top<a.bottom
    const central=(el,r)=>{
     const b=el.getBoundingClientRect()
     return Math.hypot(Math.max(b.left-view.w/2,view.w/2-b.right,0),Math.max(b.top-view.h/2,view.h/2-b.bottom,0))<r
    }
    const clips=()=>['joy','surge','pauseBtn','mute','apex','right','hud'].filter(id=>overlap(feed.getBoundingClientRect(),$(id).getBoundingClientRect()))
    const blocked=central(feed,42)||(codex.classList.contains('on')&&central(codex,42))
    const hit=clips()
    const count=$('feedlbl')
    if(!count.textContent.includes('×3')||count.scrollWidth>count.clientWidth+1)hit.push('count')
    if(codex.classList.contains('on')&&overlap(feed.getBoundingClientRect(),codex.getBoundingClientRect()))hit.push('codex')
    // 8방위 어느 쪽으로 회피해도 비워둘 원 전체를 검사한다.
    S.intercept={g:{position:hole.position.clone().add(new THREE.Vector3(0,0,-130))},mass:S.mass*2,r:rad(S.mass*2),vx:0,vz:0}
    hud()
    const radius=$('bearing').getBoundingClientRect().width/2
    if(!radius||$('codex').classList.contains('on'))hit.push('obscured')
    if(Number(getComputedStyle($('bearing')).zIndex)<=Number(getComputedStyle($('joy')).zIndex))hit.push('behind-stick')
    for(let i=0;i<10;i++)hud()
    if(MSGQ.filter(m=>m.key==='entry').length!==1)hit.push('queue')
    const arc=central(feed,radius)
    const clash=clips()
    const warning=$('drain').classList.contains('intercept')
    S.intercept=null;S.feeds=[];hud();pumpMsg(performance.now()+400)
    const resumed=codex.classList.contains('on')&&codex.textContent.includes(cFact(long))
    joyEnd()
    return {x,long,hole:blocked,hit,arc,clash,resumed,warning}
   },x)
   console.log(width,report.x,report.long,JSON.stringify(report))
   if(report.hole||report.arc||report.hit.length||report.clash.length||!report.resumed||!report.warning)row.conflicts.push('focus-'+x)
  }
  // 도감이 열린 바로 그 프레임에 제트가 우선하면 단서를 잃거나 오래된 도움말이 남아서는 안 된다.
  if(width>height)for(const hit of [false,true])for(const x of [72,120,160,175,230]){
   const jet=await page.evaluate(([x,hit])=>{
    S.intercept=null;S.feeds=[];hideMsgs();msgPri=msgUntil=0;MSGQ.length=0
    joyStart({clientX:x,clientY:view.h-114,identifier:15})
    pushMsg({kind:'c',type:'disk',pri:1,key:'entry'});hud()
    if(!activeFact)throw Error('도감 진입 실패')
    const now=performance.now()
    S.feeds=Array.from({length:3},()=>({t:1,dur:2,deep:.16}))
    const rival=objects.find(o=>o.type==='rival'&&!o.eaten)
    if(!rival)throw Error('제트 표적 없음')
    rival.mass=S.mass*2;rival.jetStun=0
    rival.g.position.copy(hole.position);rival.g.position.x+=hit?20:2000
    S.energy=1;S.flareSeen=true;S.told.clear()   // 제트 설명은 한 판에 한 번이라 매번 처음으로 되돌린다
    banner('Jet unlocked','',2,'jetHelp')
    doFlare();hud();pumpMsg(now+400);hud()
    const notice=$('banner'),feed=$('feedwrap').getBoundingClientRect()
    const panel=notice.getBoundingClientRect()
    const overlaps=r=>r.left<panel.right&&r.right>panel.left&&r.top<panel.bottom&&r.bottom>panel.top
    const shown=hit===(rival.jetStun>0)&&msgPri===3&&notice.style.opacity==='1'&&!MSGQ.some(m=>m.key==='jetHelp')
    const clashes=['joy','surge','right','hud','pauseBtn'].filter(id=>overlaps($(id).getBoundingClientRect()))
    if(overlaps(feed))clashes.push('feed')
    if(feed.bottom>view.h/2-42&&feed.top<view.h/2+42&&feed.left<view.w/2+42&&feed.right>view.w/2-42)clashes.push('center')
    window.jetAt=now
    return {shown,clashes,hit}
   },[x,hit])
   if(process.env.ACC_SHOTS&&x===160){
    await page.waitForFunction(()=>Number(getComputedStyle($('banner')).opacity)>.97)
    await page.screenshot({path:process.env.ACC_SHOTS+(hit?'/jet-hit-':'/jet-')+width+'.png'})
   }
   jet.back=await page.evaluate(()=>{
    const now=window.jetAt
    // 제트 알림 직후에도 포식 경보가 유지되면 도감과 일반 알림은 가려야 한다.
    S.intercept={};S.feeds=[]
    banner('Feed','',2,'other')
    pumpMsg(now+2300)
    if($('banner').style.opacity==='1'||activeFact||MSGQ.filter(m=>m.key==='entry').length!==1)
     throw Error('포식 경보를 일반 알림이 가림')
    S.intercept=null
    pumpMsg(now+2400);pumpMsg(now+4300);pumpMsg(now+4700)
    const back=activeFact?.type==='disk'&&activeFact.resumed===true
    joyEnd()
    return back
   })
   console.log('제트',width,x,JSON.stringify(jet))
   if(!jet.shown||jet.clashes.length||!jet.back)row.conflicts.push('jet-'+x)
  }
  if(process.env.ACC_SHOTS&&width>height){
   for(const x of [120,175,230]){
    await page.evaluate(x=>{
     joyStart({clientX:x,clientY:view.h-114,identifier:15})
     hideMsgs();msgPri=msgUntil=0;MSGQ.length=0
     pushMsg({kind:'c',type:'rival',pri:1,key:'entry'});hud()
     S.feeds=Array.from({length:3},()=>({t:1,dur:2,deep:.16}))
     S.intercept={g:{position:hole.position.clone().add(new THREE.Vector3(0,0,-130))},mass:S.mass*2,r:rad(S.mass*2),vx:0,vz:0}
     hud()
    },x)
    await page.waitForFunction(()=>getComputedStyle($('feedwrap')).opacity==='1'&&getComputedStyle($('codex')).opacity==='0')
    await page.screenshot({path:process.env.ACC_SHOTS+'/escape-'+width+'-'+x+'.png'})
    const resume=await page.evaluate(()=>{
     S.intercept=null;S.feeds=[];hud()
     return {open:$('codex').classList.contains('on'),pending:MSGQ.map(m=>m.key),key:activeFact?.key}
    })
    assert.deepEqual(resume,{open:true,pending:[],key:'entry'})
    await page.waitForFunction(()=>$('codex').classList.contains('on')&&Number(getComputedStyle($('codex')).opacity)>.97,null,{polling:50,timeout:6000}).catch(async e=>{
     console.log('도감 전환 중단',width,x,await page.evaluate(()=>[$('codex').className,getComputedStyle($('codex')).opacity,document.visibilityState,$('codex').getAnimations().map(a=>[a.playState,a.currentTime])]))
     throw e
    })
    await page.screenshot({path:process.env.ACC_SHOTS+'/stick-'+width+'-'+x+'.png'})
   }
  }
  console.log(JSON.stringify(row))
  assert.deepEqual(errors,[])
  await page.close()
 }
 for(const r of rows){
  assert.deepEqual(r.conflicts,[])
  assert(r.visible&&!r.overlap,'조이스틱과 포식자 거리')
  assert(r.lit>80&&r.white<r.lit*.035,'외곽 제트 노출')
 }
}finally{await browser.close()}
