// 자판으로 옮겨 간 초점이 언제나 눈에 보이는 단추에 놓이는지, 조작법이 미리 그려지는지 확인한다.
import {createRequire} from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const {webkit}=createRequire(import.meta.url)('playwright')
const root=path.resolve(process.argv[2]||'dist/portal')
const kinds={'.html':'text/html','.js':'text/javascript','.mp3':'audio/mpeg'}
const server=http.createServer((q,s)=>{
 const file=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname))
 fs.readFile(file,(e,data)=>{s.writeHead(e?404:200,{'content-type':kinds[path.extname(file)]||'application/octet-stream'});s.end(data)})
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await webkit.launch(),errors=[]
try{
 for(const [name,viewport,touch] of [['PC',{width:1280,height:720},false],['휴대폰',{width:880,height:411},true]]){
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch}),page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?dev=1')
  await page.waitForFunction(()=>window.__acc&&!document.querySelector('#start').inert)
  const walk=async where=>{
   const seen=[]
   for(let i=0;i<40;i++){
    await page.keyboard.press('Alt+Tab')
    const at=await page.evaluate(()=>{
     const el=document.activeElement
     if(!el||el===document.body||el.tagName==='CANVAS')return null
     let alpha=1
     for(let n=el;n&&n.nodeType===1;n=n.parentElement)alpha*=+getComputedStyle(n).opacity
     const b=el.getBoundingClientRect()
     return {id:el.id||el.className||el.tagName,alpha,shown:getComputedStyle(el).visibility==='visible'&&b.width>4&&b.height>4&&b.right>0&&b.bottom>0&&b.left<innerWidth&&b.top<innerHeight}
    })
    if(!at){if(seen.length)break;continue}
    if(seen.some(s=>s.id===at.id))break
    seen.push(at)
   }
   console.log(name,where,seen.map(s=>s.id).join(' ')||'없음')
   assert.deepEqual(seen.filter(s=>!s.shown||s.alpha<.05).map(s=>s.id),[],name+' '+where+': 보이지 않는 단추에 초점')
   return seen
  }
  await page.waitForFunction(()=>document.querySelector('#onb').classList.contains('near'),null,{timeout:5000})
  const ready=await page.evaluate(()=>{const el=document.querySelector('#onb'),c=getComputedStyle(el);return {alpha:+c.opacity,shown:c.visibility,inert:el.inert,pics:el.querySelectorAll('[data-sight]:empty').length,on:el.classList.contains('on')}})
  assert.deepEqual(ready,{alpha:.004,shown:'visible',inert:true,pics:0,on:false},name+': 제목에서 조작법을 보이지 않게 준비')
  assert((await walk('제목')).length>=5)
  await page.evaluate(()=>{__acc.setSpawn(false);document.querySelector('#startBtn').click()})
  await page.waitForTimeout(450)
  const guide=await page.evaluate(()=>{const el=document.querySelector('#onb');return {alpha:+getComputedStyle(el).opacity,inert:el.inert,near:el.classList.contains('near'),brief:el.classList.contains('brief')}})
  assert.deepEqual(guide,{alpha:1,inert:false,near:false,brief:false},name+': 시작하면 조작법이 보임')
  assert((await walk('조작법')).some(s=>s.id==='obGo'))
  await page.evaluate(()=>{__acc.hideOnboard();__acc.clearField()})
  await page.waitForTimeout(450)
  assert(await page.evaluate(()=>document.querySelector('#onb').inert&&!document.querySelector('#onb').classList.contains('near')),name+': 닫은 조작법은 초점을 받지 않음')
  await walk('비행')
  // 정지 메뉴가 열리면 초점이 그 안에서만 돈다.
  if(!await page.evaluate(()=>PAUSE.on))await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  assert.deepEqual(await page.evaluate(()=>{document.querySelector('#resumeBtn').focus();return [PAUSE.manual,document.activeElement.id]}),[true,'resumeBtn'],name+': 정지 메뉴')
  const menu=(await walk('정지')).map(s=>s.id)
  assert(menu.every(id=>id==='resumeBtn'||id==='pauseFullscreen'),name+': 정지 메뉴 밖으로 나간 초점 '+menu)
  await context.close()
 }
 // 조작법을 이미 익힌 사람에게는 한 줄만 보이므로 준비하지 않는다.
 const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage()
 await page.addInitScript(()=>localStorage.setItem('acc_onboard','1'))
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?dev=1');await page.waitForTimeout(2500)
 assert.equal(await page.evaluate(()=>document.querySelector('#onb').classList.contains('near')),false)
 assert.deepEqual(errors,[])
 console.log('초점 순서와 조작법 준비 통과')
}finally{await browser.close();server.close()}
