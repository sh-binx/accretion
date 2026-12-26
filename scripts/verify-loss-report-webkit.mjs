// 천체와 질량만 배치하고 실제 이동, 질량 손실과 충돌 판정으로 끝낸다.
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)
   ?r.fulfill({path:root+u.pathname}):r.abort()
 })
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  let seed=2056
  Math.random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 })
 await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
 await page.evaluate(()=>{
  AU.muted=true
  const cues=[]
  for(const key of ['boom','crash','evap','devour']){
   const f=AU[key]
   AU[key]=function(...args){cues.push(key);return f.apply(this,args)}
  }
  window.lose=(kind,lang)=>{
   setLang(lang,false)
   const a=__acc
   a.begin();a.hideOnboard();a.setSpawn(false);a.clearField()
   const core=kind==='core'||kind==='threshold'
   if(kind==='apex'||core){
    a.setMass(80)
    a.step(2,25);a.clearField();nemesis=null;nemPending=999
   }
   a.setMass({collision:.49,evap:.401,tidal:.407,core:80,threshold:11999.99,rival:1.2,apex:1200}[kind])
   S.invT=0;S.shield=0;S.energy=.2;S.peak=Math.max(S.peak,S.mass)
   const p=hole.position
   if(kind==='threshold'){
    S.formIdx=2;applyForm(2);S.highTier=2;updateTier();hud()
   }
   if(core)p.copy(galCore.position).x+=1
   else if(kind!=='evap'){
    const m=kind==='apex'?3500:2.4
    const x={collision:2,tidal:1.03,rival:4,apex:4}[kind]*rad(m)
    a.spawnTagged(m,p.x+x,p.z,kind==='collision'?'planet':'rival')
    __accTag.nemesis=kind==='apex'
    __accTag.vx=-3*rad(m)
   }
   cues.length=0
   keys.ArrowRight=!core
   let at=null
   for(let i=0;i<100&&S.alive;i++){
    a.step(.025,25)
    if(S.intercept&&at===null)at=S.t
   }
   keys.ArrowRight=false
   // step은 화면 갱신을 생략한다. 실제 패배 프레임과 같이 조작부를 갱신한 뒤 캡처한다.
   hud();render()
   return {kind,cues,prey:!!ending?.prey,alive:S.alive,t:S.t,at,mass:S.mass,crashes:S.crashCount,peak:S.peak,
    stat:$('overStat').querySelectorAll('dd')[1].textContent,
    title:$('overTitle').textContent,message:$('overMsg').textContent,text:document.querySelector('#over .sheet').innerText,
    tip:$('overMsg').querySelector('.result-note')?.textContent,goal:$('retryGoal').textContent}
  }
 })
 const checks={
  threshold:['포식당함','DEVOURED','12,000','12,000'],
  collision:['충돌','COLLISION','두 줄','twin arcs'],
  evap:['증발','EVAPORATED','성운','nebula'],
  tidal:['조석 파괴','TORN APART','조석력','stripped'],
  rival:['포식당함','DEVOURED','붉은 고리','red ring'],
  apex:['포식당함','DEVOURED','최상위 포식자','apex hunter'],
  core:['포식당함','DEVOURED','12,000','12,000']
 }
 for(const lang of ['ko','en'])for(const [kind,expected] of Object.entries(checks)){
  const row=await page.evaluate(([k,l])=>lose(k,l),[kind,lang])
  const i=lang==='ko'?0:1
  console.log(lang,kind,row.title,row.cues,row.tip)
  // 결과는 한눈에 읽혀야 한다. 같은 값을 두 번 적거나 설명을 늘어놓지 않는다.
  assert(row.text.replace(/\s/g,'').length<=(lang==='ko'?150:290),kind+' 글이 너무 많음 '+row.text.replace(/\s/g,'').length)
  assert(!/마지막 질량|남은 충전|Final |Charge \d/.test(row.text),kind+' 겹치는 값')
  assert(!row.alive && row.title===expected[i] && row.message.includes(expected[i+2]),JSON.stringify(row))
  if(kind==='threshold'){
   console.log('승급 직전 최고·재도전',row.stat,row.goal)
   assert(row.peak<12000&&row.mass>=11999)
   for(const field of [row.stat,row.goal])assert.match(field,/11,999 M☉/)
  }
  if(kind==='collision')assert(row.crashes===1)
  if(kind==='tidal')assert(row.mass<=.4 && !row.crashes)
  if(kind==='apex')assert(row.at!==null)
  // 감겨 떨어지는 끝은 삼켜지는 소리, 그 자리에서 부서지는 끝은 폭발음이다.
  assert.deepEqual(row.cues,[{evap:'evap',collision:'crash'}[kind]||(row.prey?'devour':'boom')],kind)
  assert(await page.locator('#over').isVisible())
  assert(!await page.locator('#surge').isVisible(),'결과창 뒤 기술 버튼 잔류')
  assert.equal(await page.locator('.pop').count(),0,'마지막 질량 수치가 결과 위에 남음')
  await page.evaluate(()=>document.fonts.ready.then(()=>true))
  for(const [width,height] of [[568,320],[320,568],[844,390]]){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
   const clipped=await page.evaluate(()=>['over','overMsg','overTitle','retryGoal','retryBtn'].filter(id=>{
    const el=$(id)
    return el.scrollWidth>el.clientWidth+1||!el.getBoundingClientRect().width
   }))
   assert.deepEqual(clipped,[],lang+' '+kind+' '+width+' '+clipped)
   if(process.env.SHOTS && ['collision','tidal','threshold'].includes(kind))
    await page.screenshot({path:process.env.SHOTS+'/'+lang+'-'+kind+'-'+width+'.png'})
  }
  await page.locator('#retryBtn').tap({timeout:3500})
  assert(await page.evaluate(peak=>S.alive&&S.retryMass===peak&&S.intercept==null&&S.tidalT===0&&$('over').classList.contains('off'),row.peak))
  if(kind==='threshold'){
   const record=await page.evaluate(()=>{
    __acc.hideOnboard();__acc.clearField();__acc.setSpawn(false)
    // 한 번에 키우면 초신성 글이 먼저 나온다. 변신을 마치고 글을 비운 뒤 지난 최고 질량만 넘긴다.
    __acc.setMass(S.retryMass-1);__acc.step(.05,25);resetRunMessages()
    __acc.setMass(S.retryMass+1);__acc.step(.05,25)
    pumpMsg(performance.now())
    return [S.beatLast,$('bmain').textContent,$('bsub').textContent]
   })
   assert.deepEqual(record,[true,lang==='ko'?'직전 최고 질량 돌파':'Last peak beaten','11,999 M☉'])
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
