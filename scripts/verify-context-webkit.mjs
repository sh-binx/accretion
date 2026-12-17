// 포털 묶음을 로컬에서만 열고 WebKit GPU 컨텍스트를 실제로 해제·복원한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=new URL('../dist/portal/',import.meta.url)
const browser=await webkit.launch()
try{
 for(const [width,height,lang] of [[320,568,'ko'],[844,390,'en']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,125))})
  await page.route(/^https?:/,route=>{
   const path=new URL(route.request().url()).pathname
   if(!['/','/three.min.js'].includes(path))return route.abort()
   return route.fulfill({path:fileURLToPath(new URL(path==='/'?'index.html':'three.min.js',root))})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.click('#startBtn')
  await page.evaluate(()=>__acc.hideOnboard())
  await page.waitForFunction(()=>__acc.state.t>.3)
  const status=()=>page.evaluate(()=>({t:__acc.state.t,mass:__acc.state.mass,...__acc.pauseState()}))
  const shot=async label=>{
   if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/graphics-'+lang+'-'+label+'.png'})
  }
  const loss=async(slow=false)=>{
   await page.evaluate(()=>{
    const canvas=document.querySelector('body>canvas')
    const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
    window.ext=gl.getExtension('WEBGL_lose_context')
    if(!window.ext)throw Error('컨텍스트 손실 확장 없음')
    window.ext.loseContext()
   })
   await page.waitForTimeout(180)
   const lost=await status()
   await page.keyboard.press('Escape')
   await page.waitForTimeout(500)
   console.log(lang,'중단',lost,await status())
   assert.equal(lost.gp,false)
   assert.deepEqual(await status(),lost)
   assert(await page.locator('#graphics').isVisible())
   assert(await page.evaluate(()=>{
    const el=document.querySelector('#graphics')
    return el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().bottom<=innerHeight
   }))
   if(slow){
    await page.locator('#graphicsReload').waitFor({timeout:8000})
    assert.equal((await status()).t,lost.t)
    await shot('retry')
   }
   await page.evaluate(()=>window.ext.restoreContext())
  }
  await loss(lang==='ko')
  await page.locator('#graphicsResume').waitFor({timeout:5000})
  const frozen=await status()
  await page.waitForTimeout(300)
  assert.deepEqual(await status(),frozen)
  await shot('ready')
  await page.click('#graphicsResume')
  await page.waitForFunction(t=>__acc.state.t>t,frozen.t,{timeout:5000})
  assert.equal((await status()).gp,true)
  await shot('restored')
  await page.click('#pauseBtn')
  await loss()
  await page.locator('#graphics').waitFor({state:'hidden',timeout:5000})
  assert.equal((await status()).manual,true)
  assert.equal((await status()).gp,false)
  await page.click('#resumeBtn')
  assert.equal((await status()).gp,true)
  assert.deepEqual(errors,[])
  // 전장 진입 전 최초 컨텍스트 생성 실패 시에도 다시 열 방법을 제공한다.
  await page.addInitScript(()=>{
   if(sessionStorage.getItem('failed-once'))return
   sessionStorage.setItem('failed-once','1')
   const get=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...args){
    if(type.includes('webgl'))return null
    return get.call(this,type,...args)
   }
  })
  await page.reload()
  await page.locator('#graphicsReload').waitFor({timeout:5000})
  await shot('unsupported')
  await page.click('#graphicsReload')
  await page.waitForFunction(()=>!!window.__acc,null,{timeout:5000})
  assert(!await page.locator('#graphics').isVisible())
  assert.deepEqual(errors.filter(e=>!/Error creating WebGL context/.test(e)),[])
  await page.close()
 }
}finally{await browser.close()}
