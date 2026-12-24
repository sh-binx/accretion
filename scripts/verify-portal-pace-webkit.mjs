// CrazyGames SDK(2026-12-21 배포본)는 gameplayStart와 gameplayStop을 각각 1초에 한 번만 전하고 그 사이 호출을 버린다.
// 압축 해제한 제출판에서 재개 직후 다시 멈출 때 포털이 아는 상태가 게임과 같은지 대조한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const origin='http://127.0.0.1:3040'
const browser=await webkit.launch()
const failures=[]
const cases=[
 // [포털, 이름, 시작 직후 여부, 동작, 1.3초 뒤 상태, 허용하는 호출]
 ['cg','repause',false,['Escape','resume','Escape'],'stop'],
 ['cg','quickResume',true,['Escape','resume'],'start'],
 ['cg','burst',false,['Escape','resume','Escape','resume','Escape','resume'],'start'],
 ['cg','steady',false,['Escape','wait','resume','wait','Escape'],'stop'],
 ['poki','repause',false,['Escape','resume','Escape'],'stop'],
]
try{
 await Promise.all(cases.map(async([kind,name,fresh,steps,want])=>{
  const page=await browser.newPage({viewport:{width:844,height:390}})
  const errors=[]
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,r=>{
   const u=new URL(r.request().url())
   if(u.origin===origin&&['/index.html','/three.min.js'].includes(u.pathname))return r.fulfill({path:root+u.pathname})
   const sdk=kind==='cg'?'https://sdk.crazygames.com/crazygames-sdk-v3.js':'https://game-cdn.poki.com/scripts/v2/poki-sdk.js'
   if(u.href!==sdk)return r.abort()
   return r.fulfill({contentType:'application/javascript',body:`
    window.calls=[];window.dropped=[]
    const paced=(name,limit)=>{let last=0;return()=>{const now=Date.now()
     if(now-last>limit){last=now;calls.push(name)}else dropped.push(name)}}
    const cg={gameplayStart:paced('start',1000),gameplayStop:paced('stop',1000),loadingStop(){},happytime(){}}
    window.CrazyGames={SDK:{init:async()=>{},game:cg}}
    window.PokiSDK={init:async()=>{},gameplayStart:paced('start',-1),gameplayStop:paced('stop',-1),gameLoadingFinished(){},happyTime(){}}
   `})
  })
  try{
   await page.goto(origin+'/index.html?lang=en&portal='+kind)
   await page.waitForFunction(()=>window.calls&&PORTAL.loadingSent)
   await page.click('#startBtn')
   await page.keyboard.press('ArrowRight')
   await page.waitForFunction(()=>S.alive&&S.t>0&&calls.at(-1)==='start')
   if(!fresh)await page.waitForTimeout(1200)
   for(const step of steps){
    if(step==='wait')await page.waitForTimeout(1200)
    else if(step==='resume'){await page.click('#resumeBtn');await page.waitForFunction(()=>gpActive)}
    else{await page.keyboard.press(step);await page.waitForFunction(()=>!gpActive)}
   }
   await page.waitForTimeout(1300)
   const seen=await page.evaluate(()=>({alive:S.alive,active:gpActive,calls,dropped}))
   const ok=seen.alive&&seen.calls.at(-1)===want&&seen.active===(want==='start')&&!seen.dropped.length&&!errors.length&&
    seen.calls.every((c,i)=>!i||c!==seen.calls[i-1])
   console.log(JSON.stringify({kind,name,ok,...seen,errors}))
   if(!ok)failures.push(kind+' '+name)
  }catch(e){failures.push(kind+' '+name+' '+e.message.slice(0,160))}
  finally{await page.close()}
 }))
 assert.deepEqual(failures,[])
}finally{await browser.close()}
