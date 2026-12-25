// 1920×1080 보다 큰 창에서 글자와 단추가 창에 맞춰 커지는지, 누르는 자리와 떠오르는 글자가 어긋나지 않는지 본다
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),origin='http://127.0.0.1:3040'
const browser=await webkit.launch(),faults=[]
const open=async(width,height)=>{
 const page=await(await browser.newContext({viewport:{width,height}})).newPage()
 page.on('pageerror',e=>faults.push(`${width} ${e.message}`))
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.origin!==origin)return route.abort()
  const name=url.pathname==='/'?'index.html':url.pathname.slice(1)
  try{await route.fulfill({body:await readFile(resolve(root,name)),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html':'application/octet-stream'})}
  catch{await route.fulfill({status:404,body:''})}
 })
 await page.goto(`${origin}/?dev=1&lang=ko`)
 await page.waitForFunction(()=>window.__acc,null,{timeout:30000})
 await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'})
 return page
}
const boxes=page=>page.evaluate(()=>[...document.querySelectorAll('#start button,#hud,#right,#massbar,#surge,#pause button,dialog[open] button')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return {id:e.id||e.textContent.trim().slice(0,12),at:[r.left,r.top,r.width,r.height]}}))
const scenes=async page=>{
 const seen={title:await boxes(page)}
 for(const [name,on,off] of [['codex','#startCodex','#codexClose'],['up','#startUp','#upClose'],['voyage','#startVoyage','#voyClose']]){
  await page.click(on);seen[name]=await boxes(page);await page.click(off)   // 실제 누르기: 자리가 어긋나면 여기서 멈춘다
 }
 await page.click('#startBtn');await page.evaluate(()=>{AU.muted=true;__acc.hideOnboard()})
 await page.waitForTimeout(200);await page.click('#pauseBtn');seen.pause=await boxes(page)
 return seen
}
try{
 const [base,...wide]=await Promise.all([[1920,1080],[2560,1440],[3360,1890],[3440,1440]].map(async([width,height])=>{
  const page=await open(width,height),seen=await scenes(page)
  const pops=await page.evaluate(async()=>{
   document.querySelector('#resumeBtn').click();await new Promise(r=>setTimeout(r,60))
   const out=[],ball=hole.position
   for(const [dx,dz] of [[0,0],[-900,0],[900,0],[0,-900],[0,900]]){
    const e=popup(new THREE.Vector3(ball.x+dx,0,ball.z+dz),'+1,234','#fff','t'+dx+dz);if(!e)continue
    const r=e.getBoundingClientRect();out.push([r.left,r.top,r.right,r.bottom])
   }
   const c=document.querySelector('body>canvas').getBoundingClientRect()
   return {out,canvas:[c.left,c.top,c.width,c.height],buffer:[renderer.domElement.width,renderer.domElement.height]}
  })
  return {width,height,k:Math.min(width/1920,height/1080),seen,pops}
 }))
 for(const {width,height,k,seen,pops} of [base,...wide]){
  assert.deepEqual(pops.canvas.map(Math.round),[0,0,width,height],`${width} 그림이 창을 채우지 않음`)
  assert(pops.buffer[0]>=width&&pops.buffer[1]>=height,`${width} 그림의 화소가 창보다 적음 ${pops.buffer}`)
  assert(pops.out.length>=4&&pops.out.every(([l,t,r,b])=>l>=0&&t>=0&&r<=width&&b<=height),`${width} 떠오르는 글자가 창 밖 ${JSON.stringify(pops.out)}`)
  for(const name in seen){
   assert.deepEqual(seen[name].map(b=>b.id),base.seen[name].map(b=>b.id),`${width} ${name} 요소가 다름`)
   seen[name].forEach((b,i)=>{
    const [l,t,w,h]=b.at,o=base.seen[name][i].at
    assert(l>=-1&&t>=-1&&l+w<=width+1&&t+h<=height+1,`${width} ${name} ${b.id} 창 밖`)
    assert(Math.abs(h/o[3]-k)<.03*k+1/o[3],`${width} ${name} ${b.id} 높이 배율 ${(h/o[3]).toFixed(2)} 기대 ${k.toFixed(2)}`)
   })
  }
 }
 assert.deepEqual(faults,[])
 console.log('통과: 큰 창 세 크기에서 글자와 단추가 같은 비율로 커짐')
}finally{await browser.close()}
