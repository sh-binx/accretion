// 로컬 포털판에서 강화 설명과 다음 판 적용값을 대조한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const out=process.argv[3]
if(out)await mkdir(out,{recursive:true})
const browser=await webkit.launch()
try{
 for(const [lang,width,height] of [['ko',320,568],['en',568,320],['ko',844,390],['en',390,844],['ko',1440,900]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(url.pathname))return r.abort()
   return r.fulfill({path:root+url.pathname})
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
   localStorage.setItem('acc_up',JSON.stringify({head:1,evap:2,charge:2,shield:1}))
   localStorage.setItem('acc_dust','390')
  })
  page.setDefaultTimeout(3500)
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang)
  await page.tap('#startUp')
  const shot=async key=>{if(out)await page.screenshot({path:out+'/'+width+'-'+key+'.png'})}
  await shot('shop')
  console.log(width,await page.locator('.uprow .ds').allTextContents())
  if(process.argv.includes('--before')){await page.close();continue}
  const rows=page.locator('.uprow')
  assert(await page.evaluate(()=>document.getElementById('upClose').getBoundingClientRect().bottom<=innerHeight))
  if(width===844)await page.evaluate(()=>{S.daily=DAILY_MODS.find(m=>m.id==='FAMINE')})
  const check=async expected=>{
   for(const [i,nums] of expected.entries()){
    const row=rows.nth(i)
    const text=await row.locator('.ds').innerText()
    for(const v of nums)assert(text.includes(v),text)
   }
   assert(await page.evaluate(()=>[...document.querySelectorAll('.uprow,.uprow button,.uprow .ds,.uprow .nm,#upList')].every(e=>{
    const rect=e.getBoundingClientRect()
    return rect.left>=0&&rect.right<=innerWidth+.1&&e.scrollWidth<=e.clientWidth+1&&(!e.matches('button')||rect.height>=44)
   })))
  }
  await check([['25%','55%'],['16%','24%'],['24%','36%'],['2','3']])
  for(let i=0;i<4;i++)await rows.nth(i).locator('button').tap()
  await shot('spent')
  await check([['55%','90%'],['24%','32%'],['36%','48%'],['3']])
  assert.equal(await page.locator('.uprow button:enabled').count(),0)
  assert.equal(await page.evaluate(()=>dustBal()),0)
  await page.tap('#upPlay')
  const actual=await page.evaluate(()=>({mass:S.mass,drain:S.modEvap,charge:S.chargeMul,shield:S.shield,alive:S.alive}))
  console.log(width,actual)
  assert(Math.abs(actual.mass-1.86)<.00001&&Math.abs(actual.drain-.76*(width===844?1.7:1))<.00001&&Math.abs(actual.charge-1.36)<.00001&&actual.shield===3&&actual.alive)
  const limits=await page.evaluate(()=>{
   writeRecord('acc_up',JSON.stringify({head:3,evap:5,charge:4,shield:2}))
   writeRecord('acc_dust',999)
   renderUp()
   const capped=META_UP.every(u=>!buyUp(u.id))&&dustBal()===999
   // 플레이 중 들어온 잘못된 단계는 적용하지 않는다. 0단계로 낮추면 다음 구매가 원본을 덮으므로 마지막 정상 단계를 쓴다.
   const invalid=JSON.stringify({head:99,evap:-1,charge:.5,shield:900})
   writeRecord('acc_up',invalid)
   renderUp()
   const kept=META_UP.every(u=>!buyUp(u.id))&&localStorage.getItem('acc_up')===invalid
   return [capped,kept,...META_UP.map(u=>metaEffect(u.id))]
  })
  assert.deepEqual(limits,[true,true,90,-40,48,3])
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
