// 전송을 끝내기 전 보이는 시작 단추, 엔진 누락 뒤 재시도, 첫 실제 탭으로의 진입을 확인한다.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {setTimeout as delay} from 'node:timers/promises'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const files=new Map(['index.html','three.min.js'].map(name=>{
 const body=readFileSync(resolve(root,name))
 return ['/'+name,{body,bytes:gzipSync(body).length}]
}))
const browser=await webkit.launch()
try{
 for(const [width,height,lang,fail] of [[880,411,'ko',false],[568,320,'en',true]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  let retry=false
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,async r=>{
   const url=new URL(r.request().url()), file=files.get(url.pathname)
   if(url.origin!=='http://127.0.0.1:3040'||!file)return r.abort()
   const html=url.pathname==='/index.html'
   if(fail&&!retry&&!html)return r.abort()
   // 모의 4Mbps, 요청당 90ms. 응답별로 묶어 전달하는 모델이며 실제 회선 측정과 구분한다.
   if(!fail)await delay(90+file.bytes/500)
   await r.fulfill({body:file.body,contentType:html?'text/html':'text/javascript'})
  })
  await page.addInitScript(()=>{
   let seed=637
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   const m=window.probe={taps:0,unbound:false}
   document.addEventListener('click',e=>{if(e.target.closest('#startBtn')){m.taps++;m.press=performance.now()}},true)
   function check(){
    const el=document.getElementById('startBtn')
    if(el&&el.getBoundingClientRect().width){
     m.first??=performance.now()
     if(getComputedStyle(el).visibility==='visible'){
      if(!el.onclick||el.disabled||el.closest('[inert]'))m.unbound=true
      m.shown??=performance.now()
     }
    }
    if(window.__acc?.state.alive){
     if(!m.started){m.started=true;__acc.hideOnboard();__acc.setTarget(12,0)}
     if(__acc.pos().x>0){m.move=performance.now();return}
    }
    requestAnimationFrame(check)
   }
   requestAnimationFrame(check)
  })
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang,{waitUntil:'commit'})
  if(fail){
   const button=page.getByRole('button',{name:'Retry',exact:true})
   await button.waitFor({timeout:5000})
   assert.equal(await page.locator('#startBtn').isVisible(),false)
   assert.equal(errors.length,1)
   assert.match(errors[0],/THREE/)
   errors.length=0
   retry=true
   await Promise.all([page.waitForEvent('domcontentloaded'),button.tap()])
  }
  await page.waitForFunction(()=>probe.shown)
  await page.locator('#startBtn').tap()
  await page.waitForFunction(()=>probe.move,undefined,{timeout:5000})
  const m=await page.evaluate(()=>probe)
  console.log(lang,JSON.stringify(m))
  assert.equal(m.unbound,false)
  assert.equal(m.taps,1)
  assert(m.move>=m.press)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
