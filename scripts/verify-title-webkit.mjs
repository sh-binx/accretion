// Safari 회귀 검증. 실행 전 3040–3044의 로컬 게임 서버를 준비한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base=process.argv[2]||'http://127.0.0.1:3040/'
assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):304[0-4]\/$/)
const browser=await webkit.launch()
const errors=[]
try{
 for(const touch of [true,false]){
  const page=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:{width:844,height:390}})
  page.setDefaultTimeout(3500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.goto(base+'?dev=1&lang=ko')
  await page.evaluate(()=>Promise.all([$('diskPlate').decode(),document.fonts.ready]))
  await page.waitForFunction(()=>PORTAL.loadingDone)
  // 오늘의 도전 이름은 날마다 바뀐다. 가장 긴 이름(DARK FOREST)으로 고정해 날짜와 무관하게 배치를 본다.
  await page.evaluate(()=>{const long=DAILY_MODS.reduce((m,d,i)=>d.name.length>DAILY_MODS[m].name.length?i:m,0);dayIndex=()=>long;setLang('ko')})
  const draw=await page.evaluate(()=>{
   let n=0
   const draw=renderer.render.bind(renderer)
   renderer.render=(...args)=>{n++;return draw(...args)}
   window.drawCount=()=>n
   return performance.now()
  })
  await page.waitForTimeout(500)
  console.log('준비(ms), 대기 500ms 추가 렌더',draw,await page.evaluate(()=>drawCount()))
  assert.equal(await page.evaluate(()=>drawCount()),0)
  const hit=id=>touch?page.locator('#'+id).tap():page.locator('#'+id).click()
  for(const [width,height] of [[320,568],[390,844],[430,932],[568,320],[667,274],[720,375],[844,390],[768,1024],[1024,768],[1440,900]]){
   await page.setViewportSize({width,height})
   await page.waitForFunction(w=>view.w===w,width)
   for(let i=0;i<2;i++){
    const report=await page.evaluate(()=>{
     const r=$('diskPlate').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,radius=r.width/12
     const items=[...document.querySelectorAll('#start button,#start h1,#start .tl,#chips .stat,#startFullscreenStatus,#mute')]
      .filter(e=>e.getClientRects().length&&e.offsetWidth&&e.offsetHeight)
     const overlaps=[],misses=[]
     const gaps=items.map((e,i)=>{
      const b=e.getBoundingClientRect(),name=e.id||e.className
      for(const other of items.slice(i+1)){
       const a=other.getBoundingClientRect()
       if(b.left<a.right&&b.right>a.left&&b.top<a.bottom&&b.bottom>a.top)overlaps.push([name,other.id||other.className])
      }
      if(b.left<0||b.right>innerWidth+.1||b.top<0||b.bottom>innerHeight+.1||
       (e.tagName==='BUTTON'&&(b.height<46||b.width<46||!e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))))misses.push(name)
      return Math.floor(Math.hypot(Math.max(b.left-x,0,x-b.right),Math.max(b.top-y,0,y-b.bottom))-radius)
     })
     return {minGap:Math.min(...gaps),overlaps,misses,lang:LANG}
    })
    console.log(width,height,touch,JSON.stringify(report))
    if(report.minGap<=0||report.overlaps.length||report.misses.length)errors.push({width,height,touch,report})
    await hit('startLang')
    assert.equal(await page.evaluate(()=>LANG),i?'ko':'en')
   }
  }
  if(touch)await page.setViewportSize({width:844,height:390})
  for(const [button,close] of [['startCodex','codexClose'],['startAwards','codexClose'],['startUp','upClose']]){
   await hit(button);await hit(close)
  }
  const mute=()=>page.locator('#mute').getAttribute('aria-pressed')
  const original=await mute()
  await hit('mute');assert.notEqual(await mute(),original)
  await hit('mute');assert.equal(await mute(),original)
  if(!touch&&await page.locator('#startFullscreen').isVisible()){
   await hit('startFullscreen');await page.waitForFunction(()=>document.fullscreenElement||document.webkitFullscreenElement)
   await hit('startFullscreen');await page.waitForFunction(()=>!document.fullscreenElement&&!document.webkitFullscreenElement)
  }
  await hit(touch?'ribbon':'startBtn')
  await page.waitForFunction(()=>S.alive&&drawCount()>0&&onbT)
  assert.equal(await page.evaluate(()=>!!S.daily),touch)
  if(touch)await page.touchscreen.tap(410,190)
  else await page.keyboard.press('KeyD')
  await page.waitForFunction(()=>!onbT&&S.t>0)
  await hit('pauseBtn');await hit('resumeBtn')
  await page.waitForFunction(()=>!PAUSE.on)
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('시작·도전·언어·도감·업적·강화·음소거·정지·재개 통과')
}finally{await browser.close()}
