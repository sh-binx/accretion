// 블랙홀로 변한 직후 일시정지와 진화 카드 뒤에서 조작 안내가 사라지지 않아야 한다.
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
  window.transition=lang=>{
   setLang(lang,false)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false)
   a.setMass(45);a.step(.03,1);hud()
   if(S.formIdx!==2)throw Error('블랙홀 전환 실패')
  }
  window.hasTip=()=>{
   hud()
   return $('banner').style.opacity==='1' && $('bmain').textContent===T(HOLD_TIP.m)
  }
  transition('ko')
  __acc.setCombo(5,250)
  S.grazeChain=2;S.grazeAt=performance.now()-250
  if(!showPause(true))throw Error('일시정지 실패')
 })
 // 실제 지연 안내가 도착하고 기존 배너 시간까지 흐르도록 HUD를 갱신한다.
 await page.waitForTimeout(1800)
 await page.evaluate(()=>hud())
 await page.waitForTimeout(1950)
 await page.evaluate(()=>hud())
 await page.tap('#resumeBtn')
 const shown=await page.evaluate(()=>{hud();return [$('bmain').textContent,hasTip(),PAUSE.on,comboOn(),Math.round(performance.now()-S.grazeAt)]})
 console.log('정지 후 재개',shown)
 assert.equal(shown[2],false)
 assert.ok(shown[3]&&shown[4]<1000,'일시정지 중 연쇄 기회가 만료됨')
 await page.waitForFunction(()=>hasTip(),null,{timeout:4200})
 const frame=async label=>{
  await page.evaluate(()=>{updateCamera(.016);render()})
  await page.waitForFunction(()=>Number(getComputedStyle($('banner')).opacity)>.95)
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+label+'.png'})
 }
 await frame('ko-hold')
 await page.evaluate(()=>{__acc.setCombo(8,200);__acc.choiceReal(true);openChoice('INTERMEDIATE');hud()})
 assert.equal(await page.evaluate(()=>choiceOpen),true)
 await page.waitForTimeout(2100)
 await page.evaluate(()=>hud())
 await page.tap('#choiceWrap .cc:first-child')
 assert.equal(await page.evaluate(()=>comboOn()),true,'진화 선택 중 콤보 만료')
 assert.equal(await page.evaluate(()=>hasTip()),true,'카드 뒤에서 읽고 있던 안내가 만료됨')
 // 실제 플레이 시간이 흐르면 선택한 능력 안내로 넘어간다.
 await page.waitForFunction(()=>!hasTip()&&$('banner').style.opacity==='1',null,{timeout:5000})
 assert.equal(await page.evaluate(()=>S.boons.length),1)
 // 실제 중심 합체 연출과 결과창. 정지를 두 번 더하면 연쇄 시간이 미래가 된다.
 await page.evaluate(()=>{
  __acc.choiceReal(false)
  __acc.setMass(12001)
  S.tierIdx=S.highTier=3
  __acc.setCombo(7,160)
  hole.position.copy(galCore.position)
  updateCore(.016)
  if(!coreFinishing())throw Error('중심에 진입하지 못함')
  updateCoreCompletion(.9)
 })
 await page.waitForTimeout(1650)
 await page.tap('#coreContinue')
 const chain=await page.evaluate(()=>[comboOn(),performance.now()-S.comboAt])
 console.log('중심 합체 후 연쇄',chain)
 assert.ok(chain[0]&&chain[1]>=150&&chain[1]<800)
 await page.evaluate(()=>{transition('en');showPause(true)})
 await page.waitForTimeout(1700)
 await page.evaluate(()=>{hud();__acc.begin();__acc.hideOnboard();hud()})
 assert.equal(await page.evaluate(()=>hasTip()||MSGQ.some(m=>m.main===T(HOLD_TIP.m))),false)
 assert.deepEqual(errors,[])
 console.log('조작 안내 복귀, 진화 카드, 선택 안내와 다음 판 분리 통과')
}finally{await browser.close()}
