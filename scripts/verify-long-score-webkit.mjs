// 끝없이 키운 판의 긴 점수가 두 결과 화면에서 한 줄에 들어가는지, 고른 진화가 없으면 빈 제목이 남지 않는지 본다
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),origin='http://127.0.0.1:3040'
const browser=await webkit.launch(),faults=[]
try{
 await Promise.all([[1280,720],[844,390],[667,375],[390,844],[320,568]].flatMap(([width,height])=>['ko','en'].map(async lang=>{
  const phone=width<1000,context=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone})
  const page=await context.newPage()
  page.on('pageerror',e=>faults.push(`${width} ${lang} ${e.message}`))
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url())
   if(url.origin!==origin)return route.abort()
   const name=url.pathname==='/'?'index.html':url.pathname.slice(1)
   try{await route.fulfill({body:await readFile(resolve(root,name)),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html':'application/octet-stream'})}
   catch{await route.fulfill({status:404,body:''})}
  })
  await page.goto(`${origin}/?dev=1&lang=${lang}`)
  await page.waitForFunction(()=>window.__acc,null,{timeout:30000})
  for(const score of [1234567,1876802418700,98765432109876])for(const boon of [false,true]){
   const seen=await page.evaluate(({score,boon})=>{
    AU.muted=true
    const a=__acc
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(40000)
    if(boon)a.giveBoon('spin')
    Object.assign(S,{t:67,score,peak:score/1.6,comboMax:97})
    const look=(box,first)=>{
     const list=[...box.querySelectorAll('dd')],r=box.getBoundingClientRect()
     return list.map(d=>{
      const range=document.createRange();range.selectNodeContents(d);const t=range.getBoundingClientRect(),cs=getComputedStyle(d)
      return {text:d.textContent,size:parseFloat(cs.fontSize),lines:Math.round(t.height/parseFloat(cs.lineHeight)),over:Math.round(Math.max(t.right-r.right,t.right-innerWidth+8))}
     })
    }
    // 이웃 칸의 글자와 닿는지
    const near=box=>{
     const t=[...box.querySelectorAll('dd')].map(d=>{const g=document.createRange();g.selectNodeContents(d);return g.getBoundingClientRect()})
     let gap=99;for(let i=0;i<t.length;i++)for(let j=0;j<t.length;j++)if(t[j].left>t[i].left&&Math.min(t[i].bottom,t[j].bottom)-Math.max(t[i].top,t[j].top)>2)gap=Math.min(gap,t[j].left-t[i].right)
     return Math.round(gap)
    }
    // 합체 직후처럼 완료 화면을 연다. 질량 이정표의 선택 창은 닫고 다시 센다
    coreEaten=true;coreFinishTime=performance.now();coreFinishDelay=0
    checkMassMarks=()=>{};updateTier=()=>{};updateCoreCompletion(1)
    if($('coreResult').classList.contains('off'))return {closed:true}
    const core=$('coreResultStat'),head=$('coreResultBoons').previousElementSibling
    const out={core:look(core),coreGap:near(core),title:!head.hidden&&head.getBoundingClientRect().height>0}
    resetCoreResult();PAUSE.result=false
    a.gameOver('evaporated');const over=$('overStat')
    out.over=look(over);out.overGap=near(over)
    $('over').classList.add('off')
    return out
   },{score,boon})
   assert(!seen.closed,'완료 화면이 열리지 않음')
   const at=`${width}x${height} ${lang} ${score} 진화 ${boon}`
   for(const kind of ['core','over'])for(const d of seen[kind]){
    if(d.lines>1||d.over>0)faults.push(`${at} ${kind} 넘침 ${JSON.stringify(d)}`)
    if(d.size<11)faults.push(`${at} ${kind} 글자 ${d.size}px`)
   }
   if(seen.coreGap<6||seen.overGap<6)faults.push(`${at} 칸 사이 ${seen.coreGap}/${seen.overGap}px`)
   if(seen.title!==boon)faults.push(`${at} 진화 제목 ${seen.title}`)
  }
  await context.close()
 })))
 assert.deepEqual(faults,[])
 console.log('긴 점수 다섯 크기 두 언어 통과')
}finally{await browser.close()}
