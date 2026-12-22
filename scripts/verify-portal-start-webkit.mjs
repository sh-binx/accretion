// 포털 초기화가 첫 입력보다 늦을 때 현재 판의 시작과 중지를 한 쌍으로 보낸다.
// 압축 해제한 제출판을 로컬 가상 주소에서 실행하고 두 SDK 응답만 대신한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const origin='http://127.0.0.1:3040'
const browser=await webkit.launch()
const failures=[]
try{
 for(const kind of ['poki','cg']){
  for(const timing of ['playing','paused','ready']){
   const page=await browser.newPage({viewport:{width:844,height:390}})
   const errors=[]
   page.setDefaultTimeout(8500)
   page.on('pageerror',e=>errors.push(e.message))
   await page.route(/^https?:/,r=>{
    const u=new URL(r.request().url())
    if(u.origin===origin&&['/index.html','/three.min.js','/sound.mp3'].includes(u.pathname))return r.fulfill({path:root+u.pathname})
    const sdk=kind==='cg'?'https://sdk.crazygames.com/crazygames-sdk-v3.js':'https://game-cdn.poki.com/scripts/v2/poki-sdk.js'
    if(u.href!==sdk){errors.push('예상하지 못한 요청');return r.abort()}
    return r.fulfill({contentType:'application/javascript',body:`
     window.calls=[]
     const logGame={gameplayStart:()=>calls.push('start'),gameplayStop:()=>calls.push('stop')}
     const finish=()=>calls.push('loaded')
     const init=()=>new Promise(resolve=>window.connect=resolve)
     window.CrazyGames={SDK:{init,game:{...logGame,loadingStop:finish}}}
     window.PokiSDK={init,...logGame,gameLoadingFinished:finish}
    `})
   })
   try{
    await page.goto(origin+'/index.html?lang=en&portal='+kind)
    await page.waitForFunction(()=>!!window.connect&&PORTAL.loadingDone)
    const connect=async()=>{
     await page.evaluate(()=>connect())
     await page.waitForFunction(()=>PORTAL.loadingSent)
    }
    if(timing==='ready')await connect()
    else if(kind==='cg')await page.click('#bootStatus button')
    await page.click('#startBtn')
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(()=>S.alive&&S.t>0&&gpActive)
    if(timing==='paused')await page.keyboard.press('Escape')
    if(timing!=='ready')await connect()
    if(timing==='paused'){
     assert.deepEqual(await page.evaluate(()=>calls),['loaded'])
     await page.click('#resumeBtn')
    }
    await page.evaluate(()=>{dispatchEvent(new Event('blur'));dispatchEvent(new Event('blur'))})
    // CrazyGames SDK의 1초 제한보다 짧은 전환은 verify-portal-pace-webkit.mjs에서 본다.
    await page.waitForTimeout(1150)
    await page.click('#resumeBtn')
    const actual=await page.evaluate(()=>calls)
    console.log(kind,timing,actual.join(' → '))
    assert.deepEqual(actual,['loaded','start','stop','start'])
    assert.deepEqual(errors,[])
   }catch(e){failures.push([kind,timing,e.message.slice(0,140)])}
   finally{await page.close()}
  }
 }
 assert.deepEqual(failures,[])
}finally{await browser.close()}
