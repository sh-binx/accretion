// CrazyGames 화면 조건: 자체 전체 화면 버튼이 없고, 가장 작은 창에서도 글자가 11px 이상이며 화면 밖으로 나가지 않는다.
// 제출판(dist/portal)을 로컬 가상 주소에서 열고 SDK 응답만 대신한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),origin='http://127.0.0.1:3040'
const bad=()=>{
 const rows=[],walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 for(let n;n=walk.nextNode();){
  const text=n.textContent.trim(),el=n.parentElement
  if(!text||/SCRIPT|STYLE/.test(el.tagName)||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
  const range=document.createRange();range.selectNodeContents(n);const box=range.getBoundingClientRect()
  if(!box.width||box.bottom<0||box.top>innerHeight)continue
  const size=parseFloat(getComputedStyle(el).fontSize)
  if(size<11||box.right>innerWidth+1||box.left<-1)rows.push([text.slice(0,20),size,Math.round(box.left),Math.round(box.right)])
 }
 return rows
}
const browser=await webkit.launch(),failures=[]
try{
 for(const portal of ['cg','local'])for(const lang of ['en','ko'])for(const [width,height] of [[800,450],[821,462],[907,510],[1366,768]]){
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>failures.push(e.message))
  await page.route(/^https?:/,r=>{
   const u=new URL(r.request().url())
   if(u.origin===origin&&['/index.html','/three.min.js','/sound.mp3'].includes(u.pathname))return r.fulfill({path:root+u.pathname})
   if(u.host!=='sdk.crazygames.com')return r.abort()
   return r.fulfill({contentType:'application/javascript',body:`window.CrazyGames={SDK:{init:async()=>{},user:{systemInfo:{locale:'${lang}'}},game:{gameplayStart(){},gameplayStop(){},loadingStart(){},loadingStop(){}}}}`})
  })
  await page.goto(`${origin}/index.html?portal=${portal}&lang=${lang}`)
  await page.waitForFunction(()=>PORTAL.loadingDone)
  await page.waitForTimeout(400)
  const buttons=async()=>page.evaluate(()=>['startFullscreen','pauseFullscreen'].filter(id=>!document.getElementById(id).hidden))
  const shown=await buttons(),rows=[...await page.evaluate(bad)]
  await page.click('#startBtn');await page.keyboard.press('ArrowRight')
  await page.waitForFunction(()=>S.alive&&S.t>.4);rows.push(...await page.evaluate(bad))
  await page.keyboard.press('Escape');await page.waitForTimeout(300);rows.push(...await page.evaluate(bad))
  const ok=!rows.length&&shown.length===(portal==='cg'?0:2)
  console.log(portal,lang,width+'x'+height,ok?'정상':'문제 '+JSON.stringify({shown,rows}))
  if(!ok)failures.push(portal+lang+width)
  await page.close()
 }
 assert.deepEqual(failures,[])
}finally{await browser.close()}
