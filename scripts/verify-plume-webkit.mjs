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
  if(process.env.ACC_SHOTS&&width>height){
   for(const x of [120,175,230]){
    await page.evaluate(x=>{
     joyStart({clientX:x,clientY:view.h-114,identifier:15})
     hideMsgs();msgPri=msgUntil=0;MSGQ.length=0
     pushMsg({kind:'c',type:'rival',pri:1,key:'entry'});hud()
     $('feedwrap').classList.add('on')
     $('feedlbl').textContent=trk('DEVOURING')+' ×3'+trk(' · CLOSER = FASTER')
    },x)
    await page.waitForFunction(()=>getComputedStyle($('codex')).opacity==='1')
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
