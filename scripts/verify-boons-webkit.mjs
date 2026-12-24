// 선택지는 고정하고 실제 숫자 키와 일시정지 버튼으로 누적 배율과 다음 판 초기화를 검사한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
try{
 for(const lang of ['ko','en']){
  const page=await browser.newPage({viewport:{width:844,height:390}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  })
  await page.goto(base+'?dev=1&lang='+lang)
  const start=()=>page.evaluate(()=>{AU.muted=true;__acc.begin();__acc.hideOnboard()})
  await start()
  for(const id of ['spin','cold','thick','mad']){
   await page.evaluate(id=>{
    const available=EVO_BOONS.filter(b=>!S.boons.includes(b))
    const index=available.findIndex(b=>b.id===id)
    const order=[index,...available.map((_,i)=>i).filter(i=>i!==index)]
    const rand=Math.random
    try{
     Math.random=()=>order.length?(order.shift()+.5)/available.length:rand()
     openChoice('TEST')
    }finally{Math.random=rand}
   },id)
   assert.equal(await page.evaluate(()=>__acc.choiceOpts()[0]),id)
   if(id==='spin'&&process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+lang+'-choice.png'})
   await page.keyboard.press('1')
   assert.equal(await page.evaluate(()=>__acc.boons().at(-1)),id)
  }
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#runBuild:visible li').count(),4)
  assert.deepEqual(await page.locator('#runBuild dd').allTextContents(),['+9%','−1%','−8%','+28%','+60%'])
  for(const [width,height] of [[1280,720],[844,390],[568,320]]){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(160)
   if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+lang+'-'+width+'.png'})
   const fit=await page.evaluate(()=>{
    const area=document.querySelector('#pause')
    const list=[...document.querySelectorAll('#runBuild dl>div')]
    const sheet=area.querySelector('.sheet').getBoundingClientRect()
    return [sheet.left>=0&&sheet.right<=innerWidth,area.scrollWidth<=area.clientWidth,list.every(el=>el.scrollWidth<=el.clientWidth),
     document.querySelector('#resumeBtn').getBoundingClientRect().bottom<=innerHeight]
   })
   console.log(lang,width,fit)
   assert(fit.every(Boolean))
  }
  await page.keyboard.press('Escape')
  await start()
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#runBuild').isVisible(),false)
  assert(await page.locator('#pause .msg').isVisible())
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
