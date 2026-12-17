// 4판째. 오른쪽으로 접근 중 150~450ms가 지나면 HUD가 가리킨 방향으로 가상 조이스틱을 1초간 민다.
// 뒤쪽 추격자의 위치·횡단 속도를 바꾸고 상하를 반전한다. 실제 이용자 생존율과 구분한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(base+'?dev=1&lang=ko')
const runs=await page.evaluate(()=>{
 const a=__acc, rows=[]
 AU.muted=true;writeRecord('acc_runs',3)
 for(const live of [false,true])for(const lag of [.15,.2,.25,.35,.45])for(const side of [-1,1])for(const dx of [-3,-4,-5,-6])for(const dz of [1,2,3])for(const cross of [0,3,6]){
  a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(600)
  a.step(2,25);a.clearField();nemesis=null;nemPending=999
  S.invT=0;S.shield=0;S.energy=0
  const h=rad(S.mass)
  a.spawnTagged(860,6*h,0,'rival');__accTag.vx=-3*h
  a.spawnTagged(860,dx*h,side*dz*h,'rival');__accTag.vz=-side*cross*h
  // 최초 한 번만 표시한 경우와 실제처럼 매 틱 표시한 경우를 각각 확인한다.
  keys.ArrowRight=1
  if(live){for(let n=0;n<Math.round(lag*40);n++){a.step(.025,25);hud()}}
  else{a.step(lag,25);hud()}
  keys.ArrowRight=0
  if(!S.intercept)throw Error('접근 경보 누락')
  const i=Number($('escapeTip').getAttribute('transform').match(/\d+/)[0])/45
  const canvas=renderer.domElement,angle=i*Math.PI/4
  function send(type,x,z){
   const point=document.createTouch(window,canvas,1,x,z,x,z)
   const changedTouches=document.createTouchList(point)
   const touches=type==='touchend'?document.createTouchList():changedTouches
   canvas.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches,changedTouches,targetTouches:touches}))
  }
  send('touchstart',160,190)
  send('touchmove',160+90*Math.cos(angle),190+90*Math.sin(angle))
  if(!joyOn||joyMag<.99)throw Error('조이스틱 입력 누락')
  a.step(1,25)
  send('touchend',160,190)
  rows.push({live,lag,side,dx,dz,cross,i,alive:S.alive,mass:Math.round(S.mass)})
 }
 return rows
})
assert.equal(runs.length,720)
assert.deepEqual(runs.filter(r=>!r.alive||(r.lag===.2&&r.mass<590)),[])
console.log('교차 추격 72경로 × 5개 입력 시점 × 단발·연속 표시 모두 생존, 200ms 입력 시 질량 유지 확인')
assert.deepEqual(errors,[])
}finally{await browser.close()}
