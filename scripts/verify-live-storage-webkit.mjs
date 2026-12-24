// 비행이나 강화실을 연 뒤에 생기는 저장 장애. 포털 SDK가 없는 기기 저장 모드에서 원본 보존과 단일 차감·지급을 확인한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),report=process.argv.includes('--report')
const site='http://127.0.0.1:3040',browser=await webkit.launch()
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
const last=day(-1)+'|3',today=day(0)+'|4'
const up=(head,evap,dust,streak=last)=>({head,evap,_streak:streak,_dust:dust,_req:{rank:0,ok:2,prog:[0,45,0]}})   // 45초 생존 임무는 이미 마친 기록
const seed={acc_scorever:'2',acc_up:JSON.stringify(up(2,1,150)),acc_dust:'150',acc_streak:last,acc_best:'5000',acc_runs:'7',acc_onboard:'1',acc_codex:'rock,planet'}
const keys=['acc_up','acc_dust','acc_best','acc_runs','acc_streak','acc_codex']
const broken='{"head":2,"evap":1,"_dust":1'
async function open(lang,viewport){
 const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true}),errors=[]
 await ctx.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin===site&&u.pathname==='/other')return r.fulfill({contentType:'text/html',body:'<title>other</title>'})
  return u.origin===site&&['/index.html','/three.min.js'].includes(u.pathname)?r.fulfill({path:root+u.pathname}):r.abort()
 })
 const other=await ctx.newPage()
 await other.goto(site+'/other')
 await other.evaluate(s=>{for(const k in s)localStorage.setItem(k,s[k])},seed)
 const page=await ctx.newPage()
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  window.fault={}
  const get=Storage.prototype.getItem,set=Storage.prototype.setItem
  Storage.prototype.getItem=function(k){
   if(this===localStorage&&(fault.read?.includes(k)||(k==='acc_up'&&fault.at&&++fault.n===fault.at)))throw new DOMException('interrupted','SecurityError')
   return get.call(this,k)
  }
  Storage.prototype.setItem=function(k,v){
   if(this===localStorage&&fault.write?.includes(k))throw new DOMException('full','QuotaExceededError')
   return set.call(this,k,v)
  }
 })
 await page.goto(site+'/index.html?lang='+lang)
 await page.waitForFunction(()=>!document.querySelector('#start').inert)
 const raw=()=>page.evaluate(ks=>{const f=fault;fault={};const r=Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)]));fault=f;return r},keys)
 // 다른 창의 저장은 프로세스 사이에서 늦게 보일 수 있다.
 const elsewhere=async values=>{
  await other.evaluate(s=>{for(const k in s)localStorage.setItem(k,s[k])},values)
  await page.waitForFunction(s=>{const f=fault;fault={};const ok=Object.keys(s).every(k=>localStorage.getItem(k)===s[k]);fault=f;return ok},values)
 }
 const fault=f=>page.evaluate(f=>{window.fault=f},f)
 const lose=(score=1200)=>page.evaluate(score=>{S.score=score;S.peak=40;S.t=65;gameOver('evaporated')},score)
 const start=()=>page.evaluate(()=>begin())
 const retry=()=>page.tap('#overDust button')
 return {ctx,page,raw,elsewhere,fault,lose,start,retry,errors}
}
const buy=async page=>{await page.tap('[data-up=evap]');return [await page.textContent('#upBal'),await page.textContent('#upStreak')]}
const econ=r=>JSON.parse(r.acc_up)
const cases={
 async 구매_읽기중단({page,raw,fault}){
  await page.tap('#startUp');await fault({read:['acc_up']})
  const notes=[]
  for(let i=0;i<3;i++)notes.push(await buy(page))
  assert.equal((await raw()).acc_up,seed.acc_up,'읽지 못한 동안 원본 변경')
  assert.match(notes[2][0],/150/);assert.match(notes[2][1],/차감되지 않았습니다|No stardust spent/)
  const fits=await page.evaluate(()=>{const e=$('upStreak'),b=$('upClose').getBoundingClientRect();return e.scrollWidth<=e.clientWidth&&b.bottom<=innerHeight})
  assert(fits,'안내 잘림')
  await fault({});await buy(page)
  assert.deepEqual(econ(await raw()),up(2,2,110))
 },
 async 구매_다른창손상({page,raw,elsewhere}){
  await page.tap('#startUp');await elsewhere({acc_up:broken})
  for(let i=0;i<3;i++)await buy(page)
  assert.equal((await raw()).acc_up,broken,'손상된 원본을 덮어씀')
  await elsewhere({acc_up:seed.acc_up});await buy(page)
  assert.deepEqual(econ(await raw()),up(2,2,110))
 },
 async 구매_한번끊김({page,raw}){
  const bad=[]
  for(let at=1;at<=24;at++){
   await page.evaluate(([s,at])=>{
    fault={};for(const k in s)localStorage.setItem(k,s[k])
    if($('upScreen').classList.contains('off'))openUp();else renderUp()
    fault={at,n:0};document.querySelector('[data-up=evap]').click();fault={}
   },[seed,at])
   const r=await raw()
   if(r.acc_up!==seed.acc_up&&r.acc_up!==JSON.stringify(up(2,2,110)))bad.push([at,r.acc_up])
  }
  assert.deepEqual(bad,[])
 },
 async 정산_읽기중단({page,raw,fault,lose,start,retry}){
  await start();await fault({read:['acc_up']});await lose()
  assert.equal((await raw()).acc_up,seed.acc_up,'읽지 못한 동안 원본 변경')
  await retry();assert.equal((await raw()).acc_up,seed.acc_up)
  await fault({});await retry()
  assert.deepEqual(econ(await raw()),up(2,1,186,today))
  assert.equal((await raw()).acc_runs,'8')
  assert.equal(await page.locator('#overDust button').count(),0)
 },
 async 정산_다른창손상({raw,elsewhere,lose,start,retry}){
  await start();await elsewhere({acc_up:broken});await lose()
  assert.equal((await raw()).acc_up,broken,'손상된 원본을 덮어씀')
  await retry();assert.equal((await raw()).acc_up,broken)
  await elsewhere({acc_up:seed.acc_up});await retry()
  assert.deepEqual(econ(await raw()),up(2,1,186,today))
 },
 async 정산_저장소차단({page,raw,fault,lose,start,retry}){
  await start();await fault({read:keys,write:keys});await lose()
  await page.evaluate(()=>{begin()});await lose(1300)
  await fault({});await retry()
  const r=await raw()
  assert.deepEqual(econ(r),up(2,1,200,today),'두 판 14씩과 출석 22 한 번')
  assert.deepEqual([r.acc_best,r.acc_runs,r.acc_dust],['5000','9','200'])
 },
 async 최고점_읽기중단({page,raw,fault,lose,start}){
  await start();await fault({read:['acc_best','acc_runs']});await lose()
  let r=await raw()
  assert.deepEqual([r.acc_best,r.acc_runs],['5000','7'])
  await fault({});await page.tap('#overDust button')
  r=await raw();assert.deepEqual([r.acc_best,r.acc_runs],['5000','8'])
 },
 async 보관중_다른창구매({raw,elsewhere,fault,lose,start,retry}){
  await start();await fault({write:['acc_up','acc_best']});await lose(6000);await fault({})
  await elsewhere({acc_up:JSON.stringify(up(3,1,30)),acc_dust:'30',acc_best:'7000'});await retry()
  const r=await raw()
  assert.deepEqual(econ(r),up(3,1,66,today));assert.equal(r.acc_best,'7000')
 },
 async 보관중_다른창출석({raw,elsewhere,fault,lose,start,retry}){
  await start();await fault({write:['acc_up']});await lose();await fault({})
  await elsewhere({acc_up:JSON.stringify(up(2,1,186,today)),acc_dust:'186',acc_streak:today});await retry()
  assert.deepEqual(econ(await raw()),up(2,1,200,today),'같은 날 출석 보너스 중복')
 },
 async 보관중_강화구매({page,raw,fault,lose,start}){
  await start();await fault({write:['acc_up']});await lose();await fault({})
  await page.tap('#overUp');await buy(page)
  assert.deepEqual(econ(await raw()),up(2,2,146,today))
  assert.equal(await page.locator('#overDust button').count(),0)
 },
 async 정상({page,raw,lose,start}){
  await page.tap('#startUp');await buy(page);await page.tap('#upClose')
  await start();await lose(6000)
  const r=await raw()
  assert.deepEqual(econ(r),up(2,2,146,today))
  assert.deepEqual([r.acc_best,r.acc_runs,r.acc_dust,r.acc_streak],['6000','8','146',today])
 }
}
try{
 const runs=Object.entries(cases).map(async([name,fn],i)=>{
  const lang=i%2?'en':'ko',view=i%2?{width:568,height:320}:{width:844,height:390}
  const t=await open(lang,view)
  try{await fn(t);assert.deepEqual(t.errors,[]);return [name,'통과']}
  catch(e){return [name,'실패',String(e.message).split('\n').slice(0,14).join(' ')]}
  finally{await t.ctx.close()}
 })
 const result=await Promise.all(runs)
 for(const r of result)console.log(...r)
 if(!report)assert(result.every(r=>r[1]==='통과'),'저장 장애 검사 실패')
}finally{await browser.close()}
