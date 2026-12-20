// WebKit에서 조향과 제트를 동시에 누른 채 퀘이사 자격을 잃은 뒤 재승급하거나 패배한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 for(const [width,height] of [[568,320],[390,844]]){
  const lang=width===568?'ko':'en'
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(u.pathname))return r.abort()
   return r.fulfill({path:root+u.pathname})
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang)
  const run=route=>page.evaluate(route=>{
   AU.muted=true;writeRecord('acc_runs',4)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(route==='early'?10000:16900)
   a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+20
   S.shield=1;S.invT=S.vx=S.vz=0;S.energy=1
   const c=galCore.position,r=coreBoundary(rad(11830))-2
   hole.position.set(c.x-r,0,c.z)
   if(route==='early'){
    hole.position.set(c.x-1,0,c.z)
    updateCore(.025)
    return {alive:S.alive,reason:$('overMsg').textContent}
   }
   updateCamera(1);cam.updateMatrixWorld();hud()
   const canvas=renderer.domElement,jet=$('actFlare'),points=new Map()
   function send(type,id,target,x,y){
    const t=document.createTouch(window,target,id,x,y,x,y)
    if(type==='touchend')points.delete(id)
    else points.set(id,t)
    const list=[...points.values()]
    target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
     touches:document.createTouchList(...list),changedTouches:document.createTouchList(t),
     targetTouches:document.createTouchList(...list.filter(p=>p.target===target))}))
   }
   function press(type){
    if(route==='mouse'){
     jet.dispatchEvent(new MouseEvent(type==='touchstart'?'mousedown':'click',{bubbles:true,button:0}))
     return
    }
    const b=jet.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
    if(!jet.contains(document.elementFromPoint(x,y)))throw Error('제트 버튼 가려짐 '+[x,y,type])
    send(type,2,jet,x,y)
   }
   const drag=(x,type='touchmove')=>send(type,1,canvas,x,Math.round(innerHeight*.7))
   const held=()=>[joyOn,!joyEl.classList.contains('off'),chargeTouches.size,jet.classList.contains('armed')]
   drag(90,'touchstart');drag(146);press('touchstart')
   const start=held()
   if(S.tierIdx!==3||steer().x<.9||!trySave({g:{position:hole.position.clone().add(new THREE.Vector3(-1,0,0))}}))throw Error('반동 재현 실패')
   updateTier();a.step(.3,25);hud()
   const low={tier:S.tierIdx,line:$('drain').textContent,input:held()}
   if(route==='loss'||route==='pause'){
    const wave=$('actWave'),b=wave.getBoundingClientRect()
    send('touchstart',3,wave,b.x+b.width/2,b.y+b.height/2)
    if(!wave.classList.contains('armed'))throw Error('중력파 대기 실패')
   }
   if(route==='pause'){
    const t=S.invT
    showPause(true)
    const hint=$('pauseHint')
    const paused=PAUSE.on&&!hint.hidden&&hint.textContent===low.line
    showPause(false);drag(34)
    return {start,low,end:held(),same:paused&&!PAUSE.on&&t===S.invT}
   }
   if(route!=='loss')drag(34)
   else drag(90)
   a.step(2.2,25);hud()
   if(route==='loss'){
    render()
    return {start,low,end:held(),alive:S.alive,wave:$('actWave').classList.contains('armed'),reason:$('overMsg').textContent}
   }
   const prey=spawnObj('rival',7000,hole.position.x-3,hole.position.z)
   prey.vx=prey.vz=0
   for(let i=0;i<40&&!prey.eaten&&S.alive;i++){a.step(.025,25);hud()}
   const ready=held(),n=S.flareCount
   press('touchend')
   const fired=S.flareCount-n,energy=S.energy
   drag(34,'touchend');press('touchstart');press('touchend')
   return {start,low,ready,tier:S.tierIdx,alive:S.alive,fired,energy,total:S.flareCount-n,end:held()}
  },route)
  const early=await run('early')
  assert.equal(early.alive,false)
  assert.match(early.reason,/퀘이사가 되기 전에|before becoming a quasar/)
  for(const route of ['recover','mouse','pause','loss']){
   const r=await run(route)
   if(process.env.ACC_SHOTS&&route==='loss'){
    await page.locator('#over').waitFor({state:'visible',timeout:2000})
    await page.screenshot({path:resolve(process.env.ACC_SHOTS,width+'-loss.png')})
   }
   assert.deepEqual(r.start,route==='mouse'?[true,true,0,false]:[true,true,1,true])
   assert.deepEqual(r.low,{tier:2,line:lang==='ko'?'중심 이탈 ← · 보호 1.9초':'Exit core ← · Safe 1.9s',input:[true,true,0,false]})
   assert.deepEqual(r.end,[false,false,0,false])
   if(route==='loss'){
    assert.deepEqual([r.alive,r.wave],[false,false])
    assert.match(r.reason,/12,000 아래로.*벗어나|fell below 12,000.*Pull away/)
   }
   else if(route==='pause')assert.equal(r.same,true)
   else{
    assert.deepEqual(r.ready,[true,true,0,false])
    assert.deepEqual([r.alive,r.tier,r.fired,r.energy,r.total],[true,3,0,1,1])
   }
   console.log(width,route,'통과')
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
