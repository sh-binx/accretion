// 초행 감속과 무관하게 조석 경계 도달 시간이 알려진 직선 접근을 만든다.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin!==new URL(base).origin||!['/','/three.min.js'].includes(u.pathname))return r.abort()
  return r.fulfill({path:fileURLToPath(new URL(u.pathname==='/'?'../index.html':'../three.min.js',import.meta.url))})
 })
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame
  window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
 })
 await page.goto(base+'?dev=1&lang=ko')
 await page.evaluate(()=>{
  AU.muted=true
  writeRecord('acc_runs',4)
  window.pursuit=(mass,lang)=>{
   setLang(lang,false)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(mass)
   a.step(2,25);a.clearField();nemesis=null;nemPending=0
   S.shield=S.invT=S.vx=S.vz=0;S.energy=.6
   a.spawnTagged(mass*13/9,6*rad(S.mass),0,'rival')
   window.approach=(eta,side=1)=>{
    const o=__accTag
    o.g.position.x=hole.position.x+side*(1.55*rad(o.mass)+eta*rad(S.mass)*3)
    o.g.position.z=hole.position.z
    o.vx=-side*3*rad(S.mass);o.vz=0
    o.approachAt=S.t-.2
    syncRings();hud()
    const r=$('bearing').getBoundingClientRect()
    const controls=[...document.querySelectorAll('#surge .act')].filter(e=>e.offsetWidth)
    const gap=Math.min(...controls.map(el=>{
      const b=el.getBoundingClientRect()
      return Math.max(b.left-r.right,b.top-r.bottom,r.left-b.right,r.top-b.bottom)
    }))
    const bounds=controls.concat($('pauseBtn'),$('mute')).map(el=>el.getBoundingClientRect())
    const inside=b=>b.left>=0&&b.top>=0&&b.right<=view.w&&b.bottom<=view.h
    // 단추는 모두 원이다. 네모 경계 대신 중심 사이 거리로 겹침을 본다.
    const separate=(b,i)=>bounds.slice(i+1).every(d=>Math.hypot(b.x+b.width/2-d.x-d.width/2,b.y+b.height/2-d.y-d.height/2)>=(b.width+d.width)/2)
    return {inside:bounds.every(inside),separate:bounds.every(separate),active:!!S.intercept,angle:$('escapeArc').getAttribute('transform'),level:$('escapeArc').dataset.closing,gap,
      // 원반은 단추 밖으로 번지는 그림이다. 이름표가 고리 안쪽 구멍에 들어가는지를 글자 폭으로 본다.
      fits:controls.every(el=>{const name=document.createRange();name.selectNodeContents(el.querySelector('span'));return name.getBoundingClientRect().width<=el.offsetWidth*.74&&el.offsetHeight>=44})&&controls.length===(mass>12000?5:4)}
   }
  }
 })
 for(const [width,height] of [[320,568],[360,740],[390,844],[430,932],[568,320],[667,375],[740,360],[844,390]]){
  await page.setViewportSize({width,height})
  await page.waitForFunction(w=>view.w===w,width)
  for(const lang of ['ko','en'])for(const mass of [600,18000]){
   await page.evaluate(([m,l])=>window.pursuit(m,l),[mass,lang])
   for(const [eta,level] of [[.95,'0'],[.45,'1'],[.15,'2']]){
    const d=await page.evaluate(t=>{const d=window.approach(t);render();return d},eta)
    assert(d.inside&&d.separate&&d.active&&d.fits&&d.gap>=0,JSON.stringify({width,lang,mass,...d}))
    assert.equal(d.level,level)
    assert.equal(d.angle,'rotate(180)')
    if(process.env.ACC_SHOTS&&lang==="ko"&&eta===.15) {
      await page.waitForFunction(()=>+getComputedStyle(document.getElementById("massbar")).opacity>.98)
      await page.screenshot({path:process.env.ACC_SHOTS+'/'+width+'-'+mass+'.png'})
    }
   }
   const angle=await page.evaluate(()=>window.approach(.15,-1).angle)
   assert.equal(angle,'rotate(0)')
   // 접근 중 조향으로 충돌 예측이 잠깐 끊어진다. 멀어지면 해제하고 빗나가는 새 경보는 켜지 않는다.
   const crossing=await page.evaluate(()=>{
    const o=__accTag,id=pursuitId
    o.g.position.x=hole.position.x-1.78*o.r
    o.vx=.2*o.r;o.vz=2*o.r
    const miss=approachTime(o,1.59)===Infinity
    syncRings()
    const kept=S.intercept===o&&pursuitId===id
    o.vx*=-1;syncRings()
    const cleared=!S.intercept
    o.vx*=-1;syncRings()
    return [miss,kept,cleared,!S.intercept]
   })
   assert.deepEqual(crossing,[true,true,true,true])
   const swap=await page.evaluate(()=>{
    window.approach(.15,-1)
    __accTag.eaten=true
    syncRings()
    S.t+=.1
    __acc.spawnTagged(S.mass*13/9,6*rad(S.mass),0,'rival')
    const d=window.approach(.15,1)
    render()
    const label=$('drain')
    return {active:d.active,angle:d.angle,dir:S.escapeDir,tip:$('escapeTip').getAttribute('transform'),
     changed:$('bearing').classList.contains('changed'),line:label.textContent,
     fits:label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1}
   })
   assert(swap.active&&swap.changed&&swap.fits,JSON.stringify({width,lang,mass,swap}))
   assert.equal(swap.angle,'rotate(180)')
   assert.equal(swap.tip,'rotate('+swap.dir*45+')')
   assert(swap.line.startsWith(lang==='ko'?'새 위협':'New threat'),swap.line)
   if(process.env.ACC_SHOTS&&mass===600&&[320,844].includes(width))
    await page.screenshot({path:process.env.ACC_SHOTS+'/swap-'+width+'-'+lang+'.png'})
   assert.deepEqual(await page.evaluate(()=>{
    S.t+=.51
    window.approach(.15,1)
    const expired=!$('bearing').classList.contains('changed')&&!!S.intercept
    __accTag.eaten=true
    syncRings();hud()
    return [expired,!$('bearing').classList.contains('on')]
   }),[true,true])
   const flank=await page.evaluate(()=>{
    // 방금 피한 천체가 사라지고 다른 천체가 비스듬히 스쳐 간다.
    __acc.spawnTagged(S.mass*13/9,0,0,'rival')
    const o=__accTag
    o.g.position.x=hole.position.x-2.4*o.r
    o.g.position.z=hole.position.z
    o.vx=.4*o.r;o.vz=2*o.r
    syncRings();hud();render()
    const label=$('drain')
    return {shown:$('bearing').classList.contains('flank'),angle:$('flankArc').getAttribute('transform'),
     line:label.textContent,fits:label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1,
     passive:!S.intercept&&waveCost()===1&&getComputedStyle($('escapeTip')).display==='none'&&
      getComputedStyle($('escapeArc')).display==='none'&&getComputedStyle($('flankArc')).display!=='none'}
   })
   assert(flank.shown&&flank.fits&&flank.passive&&flank.angle==='rotate(180)',JSON.stringify({width,lang,flank}))
   if(process.env.ACC_SHOTS&&mass===600&&[320,844].includes(width))
    await page.screenshot({path:process.env.ACC_SHOTS+'/flank-'+width+'-'+lang+'.png'})
   assert(await page.evaluate(()=>{
    __accTag.vx*=-1;syncRings();hud()
    const cleared=!$('bearing').classList.contains('on')
    __accTag.vx*=-1;S.t+=.41;syncRings();hud()
    return cleared&&!$('bearing').classList.contains('on')
   }))
  }
  console.log(width,'한영 4·5버튼과 경보 3단계 통과')
 }
 // 이전 판 진화 직후 재시작해도 화면과 지연 안내가 새 판에 섞이지 않아야 한다.
 await page.evaluate(()=>{
  window.pursuit(600,'ko')
  banner('OLD','OLD',9)
  pumpMsg(performance.now()+5000)
  __acc.begin()
  __acc.hideOnboard()
 })
 assert.equal(await page.evaluate(()=>$('banner').style.opacity),'0')
 assert.equal(await page.evaluate(()=>new Promise(resolve=>setTimeout(()=>
  resolve(MSGQ.some(m=>m.main===T(HOLD_TIP.m))),1700))),false)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
