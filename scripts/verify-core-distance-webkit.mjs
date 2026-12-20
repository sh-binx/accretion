// 나침반의 남은 거리가 실제 합체 경계와 일치하는지, 등급 하락 때 잠기는지 확인한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 for(const [width,height] of [[568,320],[320,568],[844,390],[1280,720]])for(const lang of ['ko','en']){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(u.pathname))return r.abort()
   return r.fulfill({path:root+u.pathname})
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false)
   applyForm(2);S.formIdx=2;S.highTier=4;S.invT=0
   window.approach=(mass,gap,x,z)=>{
    S.mass=mass;updateTier()
    const d=coreBoundary(rad(mass))+gap,c=galCore.position
    hole.position.set(c.x-x*d,0,c.z-z*d)
    updateCore(.016);hud();render()
    const box=id=>$(id).getBoundingClientRect()
    const row=box('coreRow'),bar=box('massbar'),left=box('hud')
    const clear=b=>row.left>=b.right||row.top>=b.bottom||row.bottom<=b.top
    return {text:$('cval').textContent,label:$('coreRow').querySelector('.lab').textContent,
     visible:row.width>0,clear:clear(bar)&&clear(left)&&row.right<=innerWidth+1,
     alive:S.alive,eaten:coreEaten}
   }
  })
  const go=(mass,gap,x=1,z=0)=>page.evaluate(args=>window.approach(...args),[mass,gap,x,z])
  const ready=await go(40000,25)
  console.log(width,height,lang,ready.text)
  assert.equal(ready.text,'→ 25')
  assert(ready.visible&&ready.clear&&ready.alive&&!ready.eaten)
  const locked=await go(11500,900,0,-1)
  assert.match(locked.label,/잠김|locked/)
  assert.equal(locked.text,'↑ 900')
  assert(locked.clear)
  const warning=await go(11500,3)
  assert.match(warning.text,/위험|Keep out/)
  assert(warning.clear)
  const near=await go(15000,.02,-1,0)
  assert.equal(near.text,'← <1')
  assert.equal(near.label,ready.label)
  assert(!near.eaten)
  const finish=await go(15000,-.02)
  assert(finish.alive&&finish.eaten&&!finish.visible)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
