// 포털 SDK가 없는 로컬 저장 모드. 두 탭의 결제 금액과 발견 내역을 대조한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const site='http://127.0.0.1:3040'
try{
 const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url())
  return u.origin===site&&['/index.html','/three.min.js'].includes(u.pathname)
   ?route.fulfill({path:root+u.pathname}):route.abort()
 })
 async function open(){
  const page=await ctx.newPage()
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{if(!localStorage.acc_up)localStorage.acc_up='{"_dust":150}'})
  await page.goto(site+'/index.html?lang=ko')
  await page.tap('#startUp')
  return page
 }
 const a=await open(),b=await open(),head='[data-up=head]'
 await a.tap(head)
 assert.match(await b.textContent(head),/25/)
 await b.tap(head)
 const economy=()=>b.evaluate(()=>JSON.parse(localStorage.acc_up))
 const old=await economy()
 await a.evaluate(()=>{CODEX.discover('rock');AWARDS.unlock('ignite',true);learnVerb('dash')})
 await b.evaluate(()=>{CODEX.discover('planet');AWARDS.unlock('collapse',true);learnVerb('wave')})
 const records=()=>b.evaluate(()=>['acc_codex','acc_ach','acc_verbs'].map(k=>localStorage[k].split(',').sort()))
 console.log('중복 입력 직후',old,await records())
 assert.deepEqual(old,{head:1,_dust:125})
 assert.deepEqual(await records(),[['planet','rock'],['collapse','ignite'],['dash','wave']])
 assert.match(await b.textContent(head),/60/)
 assert.match(await b.textContent('#upBal'),/125/)
 await b.tap(head)
 assert.deepEqual(await economy(),{head:2,_dust:65})
 await a.tap('#upClose')
 await a.tap('#startUp')
 assert.match(await a.textContent('#upBal'),/65/)
 await a.tap('#upPlay')
 await a.waitForFunction(()=>S.alive)
 await b.evaluate(()=>CODEX.discover('neutron'))
 const bonus=await a.evaluate(()=>{
  const before=CODEX.count()-S.codexAtStart
  const duplicate=CODEX.discover('neutron')
  const own=CODEX.discover('pulsar')
  return [duplicate,own,settleRun().disc-before*2]
 })
 assert.deepEqual(bonus,[false,true,2])
 assert.deepEqual(errors,[])
 console.log('정산 후',await economy(),'중복·신규·보너스',bonus)
}finally{await browser.close()}
