// 제출 ZIP을 풀어 로컬 WebKit에서 실행한다. SDK는 지연 응답만 모사한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const origin='http://127.0.0.1:3040'
const browser=await webkit.launch()
try{
 for(const kind of ['cg','poki']){
  const page=await browser.newPage({viewport:{width:844,height:390}})
  page.setDefaultTimeout(7500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,route=>{
   const u=new URL(route.request().url())
   if(u.origin===origin&&['/index.html','/three.min.js'].includes(u.pathname))return route.fulfill({path:root+u.pathname})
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
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(()=>S.alive && S.t>0 && gpActive)
  await page.evaluate(()=>window.__acc.gameOver())
  await page.locator('#retryBtn').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>!!window.events)
  await page.evaluate(()=>events.adStarted())
  await page.keyboard.press('Enter')
  const mid=await page.evaluate(()=>[S.alive,document.body.classList.contains('adbreak'),starts,adCount])
  // 포털 종료와 오류 양쪽에서 대기가 풀리고, 직후 재시도는 광고 대기 없이 작동해야 한다.
  await page.evaluate(()=>events.adError ? events.adError() : events.adFinished())
  await page.waitForFunction(()=>S.alive&&!document.body.classList.contains('adbreak'))
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(()=>gpActive)
  const after=await page.evaluate(()=>[starts,adCount])
  await page.evaluate(()=>window.__acc.gameOver())
  await page.locator('#retryBtn').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>S.alive)
  assert.deepEqual(await page.evaluate(()=>[document.getElementById('over').inert,adCount]),[false,1])
  console.log(kind,mid,after,errors)
  await page.close()
  assert.deepEqual(errors,[])
  assert.deepEqual(mid,[false,true,1,1])
  assert.deepEqual(after,[2,1])
 }
}finally{await browser.close()}
