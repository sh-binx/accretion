// 포털 패키지의 실제 프레임과 재도전. 조향·진화 선택만 자동화한다.
// --fixture는 같은 조작을 오프라인 단말의 검수 전용 복사본에 주입하기 위한 스크립트를 출력한다.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

function pilot(seconds){
 const A=window.__acc, log=(...fields)=>console.log('TEST '+fields.join(' '))
 const stats=sample=>{
  sample.sort((a,b)=>a-b)
  const at=p=>sample[Math.ceil(sample.length*p)-1]?.toFixed(2)
  return 'n='+sample.length+' p50='+at(.5)+' p95='+at(.95)+' p99='+at(.99)+' max='+at(1)
 }
 let last=0,elapsed=0,report=0,next=0,phase='',runs=0,cores=0,picks=0,chunk=[]
 // 간격은 직전 화면의 단계에 붙인다. 선택·사망 등으로 끊긴 두 화면 사이는 제외한다.
 const all=[], groups=new Map()
 let lastGroup=''
 // 첫 rAF 시각은 콜백 실행보다 한참 앞설 수 있다. 전투 통계는 그대로 두고 시작 구간만 별도로 기록한다.
 let previousCallback=0
 const opening={ready:A.portal().loadingDone,frames:[]}
 const ms=n=>Math.round(n*10)/10
 const earlyFrames=12
 let tap

 const frame=now=>{
  const s=A.state
  const mode=!s.alive?'over':A.choiceOn()?'choice':A.pauseState().gp?'play':
    document.querySelector('#coreResult:not(.off):not([inert])')?'core':'paused'
  if(mode!==phase){
   phase=mode
   last=0
   next=now+(mode==='core'?1600:mode==='over'?1700:mode==='choice'?480:0)
   if(mode==='over')runs++
   log('state',mode,runs,s.t,s.peak,s.score,JSON.stringify(A.mem()))
  }
  if(mode==='play'){
   if(opening.frames.length<earlyFrames){
    const callback=performance.now()
    // rAF 시각 간격과 실제 콜백 진입 간격, 시각 대비 콜백 지연을 함께 본다.
    opening.frames.push([last?ms(now-last):null,ms(callback-(previousCallback||tap)),ms(callback-now)])
    previousCallback=callback
    if(opening.frames.length===earlyFrames)log('opening',JSON.stringify(opening))
   }
   if(last){
    const dt=now-last
    elapsed+=dt
    if(!groups.has(lastGroup))groups.set(lastGroup,[])
    groups.get(lastGroup).push(dt)
    all.push(dt)
    chunk.push(dt)
   }
   lastGroup=[s.tier,A.feedCount()?'feed':'travel',S.intercept?'danger':'safe'].join('.')
   last=now
   if(elapsed-report>=15000){
    log('sample',Math.round(elapsed/1000),runs,s.t,s.tier,s.mass,stats(chunk),JSON.stringify(A.mem()))
    chunk=[]
    report=elapsed
   }
   if(elapsed>=seconds*1000){
    window.sessionReport={seconds:elapsed/1000,runs,picks,cores,frames:stats(all)}
    let counted=0
    for(const [name,frames] of groups){
     counted+=frames.length
     // 연속된 두 시각의 뺄셈 오차로 33.400000000001ms를 초과로 세지 않는다.
     const over=frames.filter(dt=>Math.round(dt*1000)>33400).length
     log('phase',name,stats(frames),'over33.4='+over)
    }
    if(counted!==all.length||groups.has(''))throw Error('상태별 프레임 수 불일치')
    log('DONE',JSON.stringify(window.sessionReport))
    return
   }
  }
  if(now>=next){
   next=now+140
   if(mode==='choice'){
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(1+(picks++%3))}))
   }else if(mode==='core'){
    document.querySelector('#coreContinue').click()
    cores++
    next=now+1600
   }else if(mode==='over'){
    document.querySelector('#retryBtn').click()
    A.hideOnboard()
    next=now+2500
   }else if(mode==='play'){
    const pos=A.pos(),objs=A.objInfo().filter(o=>!o.eaten)
    const hunter=objs.filter(o=>!o.edible&&o.t==='rival'&&o.d<35).sort((a,b)=>a.d-b.d)[0]
    const food=objs.filter(o=>o.edible).sort((a,b)=>a.d/(1+a.mass)-b.d/(1+b.mass))[0]
    if(hunter)A.setTarget(pos.x+3*(pos.x-hunter.x),pos.z+3*(pos.z-hunter.z))
    else if(food)A.setTarget(food.x,food.z)
    else A.setTarget(0,0)
   }
  }
  requestAnimationFrame(frame)
 }
 log('start',innerWidth,innerHeight,devicePixelRatio)
 tap=performance.now()
 document.querySelector('#startBtn').click()
 opening.clickMs=ms(performance.now()-tap)
 A.hideOnboard()
 requestAnimationFrame(frame)
}
const option=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null
if(option('--fixture')){
 writeFileSync(option('--fixture'),"window.addEventListener('load',()=>("+pilot+")(Number(new URLSearchParams(location.search).get('seconds'))||60))")
}else{
 const {webkit}=createRequire(import.meta.url)('playwright')
 const seconds=Number(option('--seconds')||60)
 assert(seconds>=1&&seconds<=3600)
 const root=new URL('../dist/portal/',import.meta.url)
 const browser=await webkit.launch()
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
   if(m.type()==='error')errors.push(m.text().slice(0,150))
   if(m.text().startsWith('TEST '))console.log(m.text())
  })
  await page.route(/^https?:/,route=>{
   const u=new URL(route.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/','/three.min.js'].includes(u.pathname))return route.abort()
   return route.fulfill({path:fileURLToPath(new URL(u.pathname==='/'?'index.html':'three.min.js',root))})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang=ko')
  await page.evaluate(pilot,seconds)
  await page.waitForFunction(()=>window.sessionReport,null,{polling:1000,timeout:(seconds*1.25+30)*1000})
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
