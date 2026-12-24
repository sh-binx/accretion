// 제출 ZIP을 풀어 로컬 WebKit에서 실행한다. SDK는 지연 응답만 모사한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const origin='http://127.0.0.1:3040'
const browser=await webkit.launch()
try{
 for(const kind of ['cg','poki'])for(const away of [true,false]){
  const page=await browser.newPage({hasTouch:kind==='poki',viewport:{width:844,height:390}})
  page.setDefaultTimeout(7500)
  // CrazyGames 시작 신호는 1초에 한 번만 나간다. 횟수를 세는 검사이므로 전환마다 그만큼 기다린다.
  const beat=()=>page.waitForTimeout(1150)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,route=>{
   const u=new URL(route.request().url())
   if(u.origin===origin&&['/index.html','/three.min.js','/sound.mp3'].includes(u.pathname))return route.fulfill({path:root+u.pathname})
   const sdk=kind==='cg'?'https://sdk.crazygames.com/crazygames-sdk-v3.js':'https://game-cdn.poki.com/scripts/v2/poki-sdk.js'
   if(u.href!==sdk){errors.push(u.hostname);return route.abort()}
   return route.fulfill({contentType:'application/javascript',body:`
    window.starts=0;window.adCount=0
    const init=async()=>{}
    const game={loadingStop(){},gameplayStart(){starts++},gameplayStop(){}}
    window.CrazyGames={SDK:{init,game,ad:{requestAd(type,o){adCount++;window.events=o}}}}
    window.PokiSDK={init,gameLoadingFinished(){},...game,commercialBreak(start){
     adCount++;return new Promise(done=>window.events={adStarted:start,adFinished:done})
    }}
   `})
  })
  await page.goto(origin+'/index.html?dev=1&lang=en&portal='+kind)
  await page.waitForFunction(()=>PORTAL.loadingSent && window.__acc)
  await page.click('#startBtn')
  if(!away){
   await page.keyboard.press('Shift')
   await page.keyboard.press('Control+KeyD')
   assert.deepEqual(await page.evaluate(()=>[!!onbT,!!pendingPullShift,S.t]),[true,false,0])
  }
  await page.keyboard.press(away?'ArrowRight':'Enter')
  await page.waitForFunction(()=>S.alive && S.t>0 && gpActive)
  await page.evaluate(()=>window.__acc.gameOver())
  await page.locator('#retryBtn').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>!!window.events)
  await page.evaluate(()=>events.adStarted())
  await page.keyboard.press('Enter')
  const mid=await page.evaluate(()=>[S.alive,document.body.classList.contains('adbreak'),starts,adCount])
  const leave=kind==='cg'?'pagehide':'blur'
  if(away)await page.evaluate(type=>dispatchEvent(new Event(type)),leave)
  // 포털 종료와 오류 양쪽에서 대기가 풀리고, 직후 재시도는 광고 대기 없이 작동해야 한다.
  await page.evaluate(()=>events.adError ? events.adError() : events.adFinished())
  await page.waitForFunction(()=>S.alive&&!document.body.classList.contains('adbreak'))
  if(away){
   const held=await page.evaluate(type=>{
    dispatchEvent(new Event(type))
    // 기본 9초 대기를 지나도 직접 조작하기 전에는 시작되지 않아야 한다.
    onbT=performance.now()-1
    hud()
    return [!!onbT,S.t,gpActive,starts]
   },leave==='blur'?'focus':'pageshow')
   assert.deepEqual(held,[true,0,false,1],kind+' 광고 중 이탈')
  }
  if(away){
   // 화면 복귀 후 포커스 이동·브라우저 단축키·음소거는 비행 재개가 아니다.
   const muted=await page.evaluate(()=>AU.muted)
   const states=[]
   for(const key of ['Shift+Tab','Alt','Control+KeyD','m']){
    await page.keyboard.press(key)
    states.push(await page.evaluate(()=>[!!onbT,!!gpActive,starts,!!pendingPullShift,AU.muted]))
   }
   console.log(kind,'복귀 직후',JSON.stringify(states))
   assert.deepEqual(states,[muted,muted,muted,!muted].map(m=>[true,false,1,false,m]))
  }
  await beat()
  await page.keyboard.down('ArrowRight')
  assert.equal(await page.evaluate(()=>keys.ArrowRight),1)
  await page.keyboard.up('ArrowRight')
  await page.waitForFunction(()=>gpActive&&S.t>0)
  const after=await page.evaluate(()=>[starts,adCount])
  await page.evaluate(()=>window.__acc.gameOver())
  await beat()
  await page.locator('#retryBtn').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>S.alive)
  assert.deepEqual(await page.evaluate(()=>[document.getElementById('over').inert,adCount]),[false,1])
  if(away){
   const held=await page.evaluate(type=>{
    dispatchEvent(new Event(type))
    onbT=performance.now()-1
    hud()
    return [!!onbT,gpActive,starts]
   },leave)
   assert.deepEqual(held,[true,false,3],kind+' 안내 중 이탈')
   await page.evaluate(type=>dispatchEvent(new Event(type)),leave==='blur'?'focus':'pageshow')
   await beat()
   if(kind==='poki'){
    await page.evaluate(()=>addEventListener('touchstart',()=>{
     window.firstDrag=[joyOn,!!onbT,gpActive]
    },{once:true}))
    await page.touchscreen.tap(250,220)
    assert.deepEqual(await page.evaluate(()=>firstDrag),[true,false,true])
   }else await page.mouse.click(422,195)
   await page.waitForFunction(()=>gpActive&&S.t>0)
   assert.equal(await page.evaluate(()=>starts),4)
  }
  console.log(kind,away,mid,after,errors)
  await page.close()
  assert.deepEqual(errors,[])
  assert.deepEqual(mid,[false,true,1,1])
  assert.deepEqual(after,[2,1])
 }
}finally{await browser.close()}
