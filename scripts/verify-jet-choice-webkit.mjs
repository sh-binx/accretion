// 제트가 열리는 순간 포획과 이동을 누르고 있다가 능력을 선택한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
const base='http://127.0.0.1:3040/'
try{
 for(const [width,height,touch,lang] of [[844,390,false,'en'],[320,568,true,'ko'],[568,320,true,'en'],[390,844,true,'ko']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  })
  await page.goto(base+'?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true
   __acc.begin();__acc.hideOnboard();__acc.clearField();__acc.setSpawn(false)
   __acc.setMass(10500);S.invT=100;__acc.step(.1)
   S.energy=1;hud()
  })
  assert.equal(await page.isVisible('#actFlare'),false)
  await page.keyboard.down('d')
  if(touch){
   const r=await page.locator('#actHold').boundingBox()
   await page.mouse.move(r.x+r.width/2,r.y+r.height/2)
   await page.mouse.down()
  }else await page.keyboard.down('c')
  assert.deepEqual(await page.evaluate(()=>[steer().mag,holdCap]),[1,true])
  await page.evaluate(()=>{
   __acc.choiceReal(true);__acc.setMass(12800);__acc.step(.1)
   hud();render()
  })
  await page.waitForSelector('#choice.on',{timeout:3000})
  await page.evaluate(()=>document.fonts.ready.then(()=>true))
  const last=await page.locator('#choice .cc').last().boundingBox()
  assert(last.y+last.height<=height,JSON.stringify({width,last}))
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+width+'-evolve.png'})
  if(touch){
   await page.mouse.up()
   await page.locator('#choice .cc').first().tap()
  }else await page.keyboard.press('1')
  await page.waitForSelector('#choice.on',{state:'hidden',timeout:3000})
  const after=await page.evaluate(()=>{
   for(const code of ['KeyD','KeyC','KeyF'])dispatchEvent(new KeyboardEvent('keydown',{code,repeat:true}))
   hud();render()
   return [steer().mag,holdCap,S.flareCount,S.energy,jetsReady,$('actHold').getAttribute('aria-pressed')]
  })
  console.log(width,after)
  assert.deepEqual(after,[0,false,0,1,true,'false'])
  await page.keyboard.up('c');await page.keyboard.up('d')
  await page.keyboard.down('c')
  assert.equal(await page.evaluate(()=>holdCap),true)
  await page.keyboard.up('c')
  assert.equal(await page.locator('#actFlare.first-jet').count(),1)
  await page.waitForTimeout(420)
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+width+'-jet.png'})
  if(touch)await page.tap('#actFlare')
  else await page.keyboard.press('f')
  assert.deepEqual(await page.evaluate(()=>[S.flareCount,S.energy,S.jetFire>0]),[1,0,true])
  assert.equal(await page.evaluate(()=>{hud();return $('actFlare').classList.contains('first-jet')}),false)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
