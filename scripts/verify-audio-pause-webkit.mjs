// 두 동작을 같은 이벤트 루프에서 보내 오디오 완료 전 반대 입력을 재현한다.
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)
   ?r.fulfill({path:root+u.pathname}):r.abort()
 })
 await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
 await page.evaluate(()=>{AU.muted=true})
 await page.tap('#startBtn')
 await page.keyboard.press('ArrowRight')
 await page.waitForFunction(()=>S.alive&&!PAUSE.on&&AU.ac?.state==='running',null,{timeout:5000})
 const output=await page.evaluate(async()=>{
  let changes=[]
  AU.ac.onstatechange=()=>changes.push(AU.ac.state)
  dispatchEvent(new Event('blur'))
  const prompt=PAUSE.manual
  $('resumeBtn').click()
  await new Promise(done=>setTimeout(done,350))
  return {prompt,live:S.alive&&!PAUSE.on,state:AU.ac.state,changes}
 })
 console.log(output)
 assert(output.prompt&&output.live)
 assert.equal(output.state,'running')
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>PAUSE.manual&&AU.ac.state==='suspended',null,{timeout:2500})
 const stopped=await page.evaluate(async()=>{
  $('resumeBtn').click()
  dispatchEvent(new Event('blur'))
  await new Promise(done=>setTimeout(done,350))
  return [PAUSE.manual,AU.ac.state,AU.muted]
 })
 assert.deepEqual(stopped,[true,'suspended',true])
 await page.tap('#resumeBtn')
 await page.waitForFunction(()=>!PAUSE.on&&AU.ac.state==='running',null,{timeout:2500})
 assert(await page.evaluate(()=>AU.muted&&AU.master.gain.value===0))
 console.log('빠른 재정지와 터치 복귀, 개인 음소거 유지')
 // A51 두 손가락의 정상 입력에 더해, 버튼 이탈과 취소, 회전 직후 남은 손가락을 합성한다.
 const chord=await page.evaluate(()=>{
  const first={identifier:1,target:renderer.domElement,clientX:250,clientY:180}
  const send=(name,t,rest)=>t.target.dispatchEvent(Object.assign(new Event('touch'+name,{bubbles:true,cancelable:true}),
   {changedTouches:[t],touches:name==='start'||name==='move'?[...rest,t]:rest}))
  const states=[]
  for(const action of ['move','cancel','turn','press']){
   send('start',first,[])
   for(const id of ['mute','pauseBtn']){
    const target=$(id),r=target.getBoundingClientRect()
    const t={identifier:2,target,clientX:r.x+r.width/2,clientY:r.y+r.height/2}
    send('start',t,[first])
    if(action==='move')send('move',{...t,clientX:t.clientX+35},[first])
    if(action==='turn')cancelRotatedTouches()
    send(action==='cancel'?'cancel':'end',t,[first])
    states.push([AU.muted,PAUSE.manual,joyOn])
   }
   send('end',first,[])
  }
  return states
 })
 assert.deepEqual(chord,[
  [true,false,true],[true,false,true],[true,false,true],[true,false,true],
  [true,false,false],[true,false,false],[false,false,true],[false,true,false]
 ])
 await page.tap('#resumeBtn')
 await page.tap('#mute')
 assert(await page.evaluate(()=>AU.muted&&!PAUSE.on&&!joyOn))
 console.log('두 손 조향, 취소, 회전, 음소거, 일시정지, 한 손 복귀 통과')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
