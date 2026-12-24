// 밝은 천체가 글자 바로 뒤에 올 때를 재현한다. 그림자와 글씨만 지운 같은 출력에서
// 라벨 아래 바탕을 읽고 글자 원색과의 대비를 잰다. 안티앨리어싱 가장자리는 제외한다.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
const failures=[]
try{
 for(const lang of ['ko','en'])for(const [width,height] of [[880,411],[568,320],[390,844],[320,568],[1280,720]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,route=>{
   const u=new URL(route.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/','/three.min.js'].includes(u.pathname))return route.abort()
   return route.fulfill({path:fileURLToPath(new URL(u.pathname==='/'?'../index.html':'../three.min.js',import.meta.url))})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.waitForFunction(()=>PORTAL.loadingDone)
  await page.evaluate(()=>{
   __acc.begin()
   __acc.hideOnboard()
   __acc.setMass(2800)
   S.score=49369
   // 무작위 흡수 점수가 중앙의 흰색 기준점을 덮지 않도록 물리만 멈춘다.
   S.formIdx=formOf(S.mass)
   applyForm(S.formIdx)
   updateTier()
   holdCap=true
   PAUSE.manual=true
   S.invT=30
   hud()
  })
  await page.waitForTimeout(500)
  if(process.env.ACC_SHOTS){
   mkdirSync(process.env.ACC_SHOTS,{recursive:true})
   await page.screenshot({path:process.env.ACC_SHOTS+'/mass-'+lang+'-'+width+'.png'})
  }
  await page.addStyleTag({content:`
   body:before{content:"";position:fixed;inset:0;z-index:4;background:white;pointer-events:none}
   :is(#hud,#right,#massbar) *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}
  `})
  const labels=await page.evaluate(()=>{
   const results=[]
   for(const n of document.querySelectorAll('#hud .lab span:first-child,#mval,#tier,#right .lab,#sval,#tval,#pval,#cval,#diskCount,#diskMass,#objectiveName,#objectiveAt,#drain')){
    if(!n.innerText.trim()||!n.clientHeight&&!n.getClientRects().length)continue
    const r=document.createRange()
    r.selectNodeContents(n)
    const box=r.getBoundingClientRect()
    if(!box.width||!box.height)continue
    const rgb=getComputedStyle(n).color.match(/[\d.]+/g).map(Number)
    results.push({name:n.id||n.innerText,rgb,x:box.x,y:box.y,w:box.width,h:box.height})
   }
   return results
  })
  assert(labels.some(v=>v.name==='diskMass') && labels.some(v=>v.name==='cval'))
  if(width<height) assert(await page.evaluate(()=>document.querySelector('#massbar').getBoundingClientRect().top-
    document.querySelector('#right').getBoundingClientRect().bottom >= 4), '세로 화면의 은하 중심과 다음 목표 사이 간격')
  assert(labels.some(v=>v.name==='mval')&&labels.some(v=>v.name==='sval')&&labels.some(v=>v.name==='objectiveName'))
  const shot=await page.screenshot()
  // 위의 대비 검사만으로는 다른 표시의 가림막이 글자 위에 올라온 문제를 발견할 수 없다.
  await page.addStyleTag({content:`
   body:before{background:#000}
   :is(#hud,#right,#massbar) *{-webkit-text-fill-color:#fff!important}
  `})
  const foreground=await page.screenshot()
  const scores=await page.evaluate(async({labels,png,mask})=>{
   const img=new Image()
   img.src='data:image/png;base64,'+png
   await img.decode()
   const c=document.createElement('canvas')
   c.width=img.width;c.height=img.height
   const ctx=c.getContext('2d')
   ctx.drawImage(img,0,0)
   const lum=rgb=>[.2126,.7152,.0722].reduce((v,k,i)=>{
    const x=rgb[i]/255
    return v+k*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
   },.05)
   const l=(x,y)=>lum(ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data)
   if(l(innerWidth/2,innerHeight/2)<1)throw Error('밝은 바탕 누락')
   img.src='data:image/png;base64,'+mask
   await img.decode()
   const glyphs=document.createElement('canvas')
   glyphs.width=img.width;glyphs.height=img.height
   const ink=glyphs.getContext('2d')
   ink.drawImage(img,0,0)
   return labels.map(({name,rgb,x,y,w,h})=>{
    const fg=lum(rgb)
    const ratio=Math.min(...[.08,.5,.92].map(k=>{const bg=l(x+w*k,y+h/2);return Math.max(bg,fg)/Math.min(bg,fg)}))
    const pixels=ink.getImageData(x,y,w,h).data
    let peak=0
    for(let i=0;i<pixels.length;i+=4)peak=Math.max(peak,pixels[i])
    return {name,ratio,peak}
   })
  },{labels,png:shot.toString('base64'),mask:foreground.toString('base64')})
  console.log(lang,width,scores.length,Math.min(...scores.map(s=>s.ratio)).toFixed(2))
  for(const item of scores)if(item.ratio<4.5||item.peak<155)failures.push([lang,width,item.name,item.ratio.toFixed(2),item.peak])
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log('기준 미달',failures.length,failures.slice(0,4))
 assert.equal(failures.length,0)
}finally{await browser.close()}
