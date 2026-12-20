// 제출 후보를 가상 출처로 열고, 실제 계정 없이 같은 탭의 모의 포털 기록을 재접속까지 유지한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const site='http://127.0.0.1:3040'
try{
 for(const mode of ['reject','mirror','existing','denied','empty','disabled','late','wait','localDenied']){
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(8500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.addInitScript(mode=>{
   window.caseName=mode
   if(!sessionStorage.seeded){
    sessionStorage.seeded='1'
    if(['reject','mirror','existing','denied','wait','late'].includes(mode)){
     Object.assign(sessionStorage,{acc_scorever:'2',acc_best:'900',acc_dust:'85',acc_up:'{"head":1}',
      acc_codex:'rock,planet',acc_ach:'ignite',acc_runs:'5',acc_onboard:'1'})
    }
    Object.assign(localStorage,{acc_scorever:'2',acc_best:'100',acc_dust:'42',acc_codex:'star',acc_skin:'solar'})
   }
   if(mode==='denied'||mode==='localDenied')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})
  },mode)
  await page.route(/^https?:/,route=>{
   const url=new URL(route.request().url())
   if(url.href==='https://sdk.crazygames.com/crazygames-sdk-v3.js')return route.fulfill({
    contentType:'application/javascript',body:`
     window.CrazyGames={SDK:{init:()=>new Promise(r=>window.finishInit=r),game:{loadingStop(){}},data:{
      getItem(k){if(caseName==='disabled')throw Error('dataModuleDisabled');return sessionStorage.getItem(k)},
      setItem(k,v){if((caseName==='reject'&&k==='acc_up')||(caseName==='mirror'&&k==='acc_dust'))throw Error('QuotaExceededError');if(caseName==='disabled')throw Error('dataModuleDisabled');sessionStorage.setItem(k,v)},
      removeItem(k){sessionStorage.removeItem(k)}
     }}}
    `})
   if(url.origin!==site||!['/index.html','/three.min.js'].includes(url.pathname))return route.abort()
   return route.fulfill({path:root+url.pathname})
  })
  const open=async(reopen=false)=>{
   await page.goto(site+'/index.html?lang=ko'+(mode==='localDenied'?'':'&portal=cg'))
   if(mode!=='localDenied'){
    await page.waitForFunction(()=>!!window.finishInit)
    if(mode==='late'||(mode==='wait'&&!reopen))await page.waitForSelector('#bootStatus button')
    assert(await page.evaluate(()=>document.querySelector('#start').inert))
    if(mode==='late')await page.tap('#bootStatus button')
    await page.evaluate(()=>finishInit())
    await page.waitForFunction(()=>!!PORTAL.sdk)
   }
   await page.waitForFunction(()=>!document.querySelector('#start').inert)
  }
  const state=()=>page.evaluate(()=>({balance:dustBal(),head:metaLv('head'),dust:document.querySelector('#chipDust').textContent,
   best:STATS.best,codex:[...CODEX.seen].sort(),awards:[...AWARDS.got].sort(),onboarded}))
  const remote=['reject','mirror','existing','denied','wait'].includes(mode)
  const expected=remote?{balance:85,head:1,dust:'✧ 85',best:900,codex:['planet','rock'],awards:['ignite'],onboarded:true}:
   {balance:42,head:0,dust:'✧ 42',best:100,codex:['star'],awards:[],onboarded:false}
  await open()
  if(mode==='localDenied'){
   await page.tap('#startBtn')
   await page.waitForSelector('body.playing.intro')
   await page.touchscreen.tap(422,195)
   await page.waitForFunction(()=>S.t>0)
   assert.equal(await page.evaluate(()=>{STATS.best=927;return STATS.best}),927)
   assert.deepEqual(errors,[])
   console.log('로컬 저장소 거부 시 비행과 세션 기록 확인')
   await page.close()
   continue
  }
  assert.deepEqual(await state(),expected,mode+' 시작 기록')
  await page.tap('#startUp')
  await page.tap('[data-up=head]')
  if(mode==='reject'){
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),'85','강화 기록을 쓸 수 없으면 별먼지를 차감하지 않는다')
   assert.deepEqual(await state(),expected)
   assert.match(await page.textContent('#upStreak'),/저장/)
   await open(true)
   assert.deepEqual(await state(),expected)
   assert.deepEqual(errors,[])
   console.log('기록 거부 시 잔액 유지와 재접속 확인')
   await page.close()
   continue
  }
  const balance=remote?25:17
  assert.equal((await state()).balance,balance)
  if(mode==='late'){
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),'85')
   assert.equal(await page.evaluate(()=>localStorage.getItem('acc_dust')),'17')
   assert.deepEqual(errors,[])
   console.log('대기 만료 후 연결된 SDK에 로컬 구매 기록을 덮어쓰지 않음')
   await page.close()
   continue
  }
  if(mode==='mirror')assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),'85')
  else if(mode!=='disabled')assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_dust')),String(balance))
  if(remote)assert.equal(await page.evaluate(()=>sessionStorage.getItem('acc_skin')),null,'다른 기기 선택을 기존 계정에 복사하지 않음')
  await open(true)
  assert.deepEqual(await state(),{...expected,balance,head:expected.head+1,dust:'✧ '+balance},mode+' 재접속')
  assert.deepEqual(errors,[])
  console.log(mode,'강화와 재접속 확인',expected.balance,balance)
  await page.close()
 }
}finally{await browser.close()}
