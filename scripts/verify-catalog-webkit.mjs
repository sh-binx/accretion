// 포털 제출본을 WebKit에서 열어 목록·스킨·초점·재시작을 함께 확인한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),out=process.argv[3]
if(out)await mkdir(out,{recursive:true})
const browser=await webkit.launch()
try{
 for(const [width,height,lang,touch] of [[667,274,'en',true],[568,320,'en',true],[320,568,'en',true],[320,568,'ko',true],[390,844,'en',true],[844,390,'ko',true],[720,450,'en',false],[1440,900,'ko',false]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(3500)
  await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(url.pathname))return r.abort()
   return r.fulfill({path:root+url.pathname})
  })
  await page.goto('http://127.0.0.1:3040/index.html?lang='+lang+'&dev=1')
  await page.click('#startCodex')
  assert.equal(await page.locator('#codexGrid .got').count(),0)
  assert.match(await page.locator('.cdx .cf').first().textContent(),/첫 비행|Start your first run/)
  if(out&&width===844)await page.screenshot({path:out+'/first.png'})
  await page.click('#codexClose')
  await page.evaluate(()=>{
   localStorage.setItem('acc_codex','rock,planet,star,pulsar,rival,surge,tidal,devoured')
   localStorage.setItem('acc_ach','ignite')
   localStorage.setItem('acc_dust','1000')
  })
  await page.reload()
  await page.evaluate(()=>document.fonts.ready)
  const activate=selector=>touch?page.tap(selector):page.click(selector)
  const key=k=>page.keyboard.press(k)
  const focus=selector=>page.evaluate(sel=>document.activeElement.matches(sel),selector)
  const snap=label=>out&&page.screenshot({path:out+'/'+width+'-'+lang+'-'+label+'.png'})
  const inspect=async (tab,count)=>{
   const report=await page.evaluate(()=>{
    const d=document.querySelector('#codexScreen'),g=document.querySelector('#codexGrid'),bad=[]
    const bottom=g.getBoundingClientRect().bottom
    for(const b of d.querySelectorAll('button')){
     if(!b.getClientRects().length)continue
     const r=b.getBoundingClientRect()
     if(r.width<44||r.height<44||r.x<0||r.y<0||r.right>innerWidth+.1||r.bottom>innerHeight+.1||
       !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||b.scrollWidth>b.clientWidth+1)bad.push(b.id||b.textContent)
    }
    return {open:d.open,tab:d.querySelector('[data-ct][aria-pressed=true]')?.dataset.ct,
      count:g.children.length,visible:[...g.children].filter(el=>el.getBoundingClientRect().bottom<=bottom+.1).length,
      height:g.clientHeight,overflow:Math.max(g.scrollWidth-g.clientWidth,d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight),bad}
   })
   console.log(width,tab,JSON.stringify(report))
   assert(report.open&&report.tab===tab&&report.count===count)
   assert(report.height>=180&&report.visible>=2&&report.overflow<2)
   assert.deepEqual(report.bad,[])
   await snap(tab)
  }
  await activate('#startCodex')
  await inspect('codex',47)
  assert.equal(await page.locator('#codexGrid .got').count(),8)
  assert(await page.isDisabled('[data-skin=aurora]'))
  const top=()=>page.locator('#codexGrid').evaluate(g=>g.scrollTop)
  await page.locator('#codexGrid').evaluate(g=>g.scrollTop=g.scrollHeight)
  const end=await top()
  assert(end>0)
  assert(await page.locator('#codexGrid').evaluate(g=>g.lastElementChild.getBoundingClientRect().bottom<=g.getBoundingClientRect().bottom+1))
  await activate('[data-skin=solar]')
  assert.equal(await top(),end)
  assert.equal(await page.locator('[data-skin=solar]').getAttribute('aria-pressed'),'true')
  await activate('[data-ct=awards]')
  assert.equal(await top(),0)
  await inspect('awards',20)
  assert.equal(await page.locator('#codexGrid .got').count(),1)
  await key('Escape')
  assert(await focus('#startCodex'))
  await page.focus('#startAwards')
  await key('Enter')
  assert(await focus('[data-ct=awards]'))
  for(const k of ['Tab','Tab','Tab','Tab','Shift+Tab']){
   await key(k)
   assert(await focus('#codexScreen *'))
  }
  await activate('#codexClose')
  assert(await focus('#startAwards'))
  await activate('#startUp')
  await activate('#upList button:enabled')
  assert(await focus('#upScreen button'))
  await key('Escape')
  assert(await focus('#startUp'))
  await page.reload()
  assert.equal(await page.evaluate(()=>__acc.curSkin()),'solar')
  await activate('#startCodex')
  await activate('#codexPlay')
  assert(await page.evaluate(()=>__acc.state.alive&&!document.querySelector('dialog[open]')))
  assert(await focus('canvas'))
  await page.evaluate(()=>{__acc.hideOnboard();__acc.gameOver()})
  // 새로 본 것이 없는 판에는 도감을 권하지 않는다
  assert.equal(await page.locator('#overCodex').isVisible(),false)
  await page.evaluate(()=>{__acc.begin();__acc.hideOnboard();CODEX.discover('quasar');__acc.gameOver()})
  assert.match(await page.locator('#overCodex').textContent(),/ 1$/)
  await activate('#overCodex')
  await key('Escape')
  assert(await focus('#overCodex'))
  await activate('#overUp')
  await activate('#upClose')
  assert(await focus('#overUp'))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
