// 저장 46개에서 빠진 마지막 항목을 실제 당기기 입력으로 얻을 수 있는지 확인한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:844,height:390}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
  const url=new URL(r.request().url())
  if(url.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(url.pathname))return r.abort()
  return r.fulfill({path:root+url.pathname})
 })
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
 })
 await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
 const fixture=async old=>{
  await page.evaluate(old=>{
   const keys=__acc.codexKeys().filter(id=>id!=='framedrag')
   localStorage.setItem('acc_codex',keys.join(','))
   localStorage.setItem('acc_verbs',old?'dash,pull':'dash')
   localStorage.setItem('acc_ach','ignite')
  },old)
  await page.reload()
 }
 await fixture(false)
 await page.click('#startBtn')
 await page.evaluate(()=>{__acc.hideOnboard();__acc.setEnergy(0)})
 const status=()=>page.evaluate(()=>[__acc.pulseCount(),__acc.codex().count,__acc.awards().got.includes('codexall')])
 await page.keyboard.press('Shift')
 assert.deepEqual(await status(),[0,46,false])
 await page.evaluate(()=>__acc.setEnergy(1))
 await page.keyboard.press('Shift')
 await page.evaluate(()=>__acc.gameOver())
 console.log('당기기 횟수, 수집, 기록관',await status())
 assert.deepEqual(await status(),[1,47,true])
 const saved=()=>page.evaluate(()=>[__acc.codex().count,__acc.awards().got.includes('ignite'),
  localStorage.getItem('acc_ach').split(',').filter(id=>id==='codexall').length,
  localStorage.getItem('acc_codex').split(',').filter(id=>id==='framedrag').length])
 await page.reload()
 assert.deepEqual(await saved(),[47,true,1,1])
 await fixture(true)
 assert.deepEqual(await saved(),[47,true,1,1])
 await page.reload()
 assert.deepEqual(await saved(),[47,true,1,1])
 assert.deepEqual(errors,[])
 console.log('첫 해금·복원·구판 당기기 기록 보정 통과')
}finally{await browser.close()}
