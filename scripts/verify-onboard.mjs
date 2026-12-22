// 출시 정리(2026-09-26) — 시작 카드 단순화 · 동사 이름 통일(PULL) · 동사는 풀릴 때 가르친다 · 후반 중앙 정리.
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { webkit } = require('playwright')
const URL = 'http://127.0.0.1:3040/?dev=1&lang=en'
const results = []
const ok = (n,c,x='') => { results.push([c,n,x]); console.log(`${c?'✓':'✗'} ${n}${x?'  '+x:''}`) }
const sleep = ms => new Promise(r=>setTimeout(r,ms))
const browser = await webkit.launch()
const page = await browser.newPage({ viewport:{ width:1280, height:720 } })
const errors = []
page.on('pageerror', e => errors.push('PAGEERR: '+e.message))
page.on('console', m => { if (m.type()==='error') errors.push('CONSOLE: '+m.text()) })
try {
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:3040/')?r.continue():r.abort())
  await page.goto(URL, { waitUntil:'networkidle', timeout:30000 })
  await page.waitForFunction(() => window.__acc && window.__acc.state, { timeout:15000 })
  await page.evaluate(() => window.__acc.resetVerbs())

  // ── 시작 카드: 조종 + 대시 두 줄, 링 색 한 줄 ──
  await page.click('#startBtn'); await sleep(450)
  const card = await page.evaluate(() => ({ rows: document.querySelectorAll('#onb .ob-r').length, txt: document.getElementById('onb').innerText.replace(/\s+/g,' ') }))
  ok('start card: exactly two control rows (steer · dash)', card.rows===2, card.txt)
  ok('start card: no advanced verbs (pull/wave/hold)', !/SHIFT|PULL|WAVE|HOLD|FRAME|ORBIT|\bE\b|\bC\b/.test(card.txt), card.txt)
  ok('start card: halo legend kept in one row', /Absorb it.*It eats you.*It shatters you/i.test(card.txt))
  // 안내는 저절로 닫히지 않고, 단추로 시작한다. 두 번째 판부터는 한 줄만 남긴다.
  const seen=()=>page.evaluate(()=>({on:document.getElementById('onb').classList.contains('on'),t:S.t,
   card:document.getElementById('obGo').getClientRects().length>0,line:document.getElementById('obAgain').getClientRects().length>0}))
  await sleep(9600)
  const held=await seen()
  ok('start card waits for the player instead of closing itself', held.on&&held.t===0&&held.card&&!held.line, JSON.stringify(held))
  await page.click('#obGo'); await sleep(200)
  const gone=await seen()
  ok('start button begins the run', !gone.on&&gone.t>0, JSON.stringify(gone))
  await page.evaluate(()=>window.__acc.begin()); await sleep(200)
  const brief=await seen()
  ok('second run shows one line only', brief.on&&brief.line&&!brief.card, JSON.stringify(brief))
  await page.keyboard.press('KeyD'); await sleep(150)

  // ── 동사 이름 통일: SHIFT = PULL (버튼 · 배너) ──
  ok('ability button reads PULL', await page.evaluate(() => document.querySelector('#actPulse span').textContent.trim())==='Pull')
  const pullBanner = await page.evaluate(() => { const A=window.__acc; A.setEnergy(1); A.doPulse(); return A.msgList().map(m=>m.main).join('|') })
  ok('PULL fires a banner with the same name', /◉ PULL/.test(pullBanner), pullBanner)
  ok('no stray SPIN / COLLAPSE PULSE naming in the page source', await page.evaluate(() => !/◉ SPIN|COLLAPSE PULSE|frame drag<\/i>/.test(document.documentElement.innerHTML)))

  // 색 없이도 실제 게임의 텍스처가 범례와 일치하는지 원주를 따라 측정한다.
  const arcs = await page.evaluate(() => {
    const A = window.__acc
    A.begin(); A.hideOnboard()
    const {mass} = A.step(.02)
    return [[mass / 2, 'planet'], [mass * 3, 'rival'], [mass * 2, 'planet']].map(([m, type], i) => {
      // 앞 표본인 라이벌이 다음 행성을 삼키면 화면에서 사라진 고리를 검사하게 된다.
      A.clearField(); A.setSpawn(false)
      A.spawnTagged(m, 9 + i, 2 + i, type); A.step(.02)
      if(A.tagEaten() || window.__accTag.g.userData.halo.material.opacity<=0) return 0
      const ctx = window.__accTag.g.userData.halo.material.map.image.getContext('2d')
      const size=ctx.canvas.width, mid=size/2
      const pixels=ctx.getImageData(0,0,size,size).data
      const alpha=(x,y)=>pixels[(size*Math.floor(mid+y)+Math.floor(mid+x))*4+3]
      const visible=Array.from({length:360},(_,deg)=>{
        const angle=deg*Math.PI/180
        return alpha(mid*.8125*Math.cos(angle),mid*.8125*Math.sin(angle))>127
      })
      const segments=visible.filter((on,n)=>on&&!visible[(n+359)%360]).length
      const legend=document.querySelectorAll('#onb .ob-body')[i]
      const same=legend.style.getPropertyValue('--mark').includes(ctx.canvas.toDataURL())
      return [segments,visible[90],visible[270],alpha(0,-mid*.9375)>127,same,alpha(0,0)]
    })
  })
  ok('색 없이 아래 초승달·닫힌 고리·위 이중선과 안내 그림 일치',
    JSON.stringify(arcs)===JSON.stringify([[1,true,false,false,true,0],[0,true,true,false,true,0],[1,false,true,true,true,0]]),JSON.stringify(arcs))

  // ── 동사는 풀릴 때 가르친다: 에너지가 처음 차면 한 번 ──
  const hint = await page.evaluate(() => { const A=window.__acc; A.begin(); A.hideOnboard(); A.resetVerbs(); A.setEnergy(1); A.step(0.1); return A.msgList().map(m=>m.main) })
  ok('first full charge teaches the three abilities', hint.some(m=>/CHARGED/.test(m)), hint.join('|'))
  const again = await page.evaluate(() => { const A=window.__acc; A.setEnergy(0); A.step(0.1); A.setEnergy(1); A.step(0.1); return A.msgList().filter(m=>/CHARGED/.test(m.main)).length })
  ok('…only once per run', again<=1, String(again))
  const learned = await page.evaluate(() => { const A=window.__acc; A.setEnergy(1); A.doSurge(); A.step(1.2); A.setEnergy(1); A.doPulse(); A.step(0.3); A.setEnergy(1); A.doWave(); A.step(0.3)
    A.begin(); A.hideOnboard(); A.setEnergy(1); A.step(0.1); return { verbs:A.verbs(), hint:A.msgList().some(m=>/CHARGED/.test(m.main)) } })
  ok('once all three are used, the hint stops', learned.verbs.length===3 && !learned.hint, JSON.stringify(learned))

  // ── 후반 중앙 정리 ──
  const boon = await page.evaluate(() => { const A=window.__acc; A.begin(); A.hideOnboard(); A.setMass(3000); A.step(0.2); A.setCombo(40); A.noteBoon(); return { q:A.msgList().map(m=>m.main), flash:document.getElementById('combo').classList.contains('up') } })
  ok('combo stage-up flashes the counter instead of a duplicate banner', boon.flash && !boon.q.some(m=>/HYPERACCRETION|RELATIVISTIC BEAM|BLAZAR|SUPER-EDDINGTON|DISK FLARE|MAGNETOSPHERE/.test(m)), JSON.stringify(boon))
  const apex = await page.evaluate(async () => { const A=window.__acc; A.spawnNemesis(); A.setCombo(30); A.step(0.3)
    for(let i=0;i<20&&!document.getElementById('apex').classList.contains('on');i++)await new Promise(r=>setTimeout(r,100))   // 고정 0.4초 대기는 SwiftShader 부하에서 가끔 모자랐다(글꼴 적용 전 빌드도 1/4 실패) — 켜질 때까지 최대 2초
    const box=id=>{const r=document.getElementById(id).getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom}}
    return { apex:box('apex'), combo:box('combo'), banner:box('banner'), on:document.getElementById('apex').classList.contains('on'), w:innerWidth } })
  const overlap=(a,b)=>a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b
  ok('APEX badge lives in the left column, not the centre stack', apex.on && apex.apex.r < apex.w*0.4, JSON.stringify(apex.apex))
  ok('APEX badge overlaps neither combo nor banner', !overlap(apex.apex,apex.combo) && !overlap(apex.apex,apex.banner))
  const ach = await page.evaluate(() => { const A=window.__acc, log=[], orig=window.banner
    window.banner=(m,s,p)=>{log.push([L(m),p||2]);return orig(m,s,p)}
    A.resetAwards(); A.begin(); A.hideOnboard(); A.setMass(150); A.step(0.2)
    window.banner=orig; return log.filter(x=>/^★/.test(x[0])&&!/SUPERNOVA/.test(x[0])) })
  ok('award toasts queue at the lowest priority', ach.length>0 && ach.every(x=>x[1]===1), JSON.stringify(ach))
  const cover = await page.evaluate(() => { const A=window.__acc; return { small:A.coverDamp(20,10), big:A.coverDamp(40,10), huge:A.coverDamp(200,10) } })
  ok('cover damping: normal bodies untouched, screen-filling ones fade to ≥0.5', cover.small===1 && cover.big<1 && cover.huge===0.5, JSON.stringify(cover))

  // ── 버전 표기: 플레이 중엔 숨김, 메뉴엔 v1.1.1 ──
  const ver = await page.evaluate(() => { const c=document.getElementById('credit'); return { txt:c.textContent, playing:getComputedStyle(c).display, proto:/prototype \d/i.test(document.body.innerText) } })
  ok('in-play HUD shows no version / prototype label', ver.playing==='none' && !ver.proto, JSON.stringify(ver))
  await page.evaluate(() => window.__acc.gameOver()); await sleep(300)
  ok('menu/results keep a small release label v1.1.1', await page.evaluate(() => { const c=document.getElementById('credit'); return c.textContent==='v1.1.1' && getComputedStyle(c).display!=='none' }))
  ok('no JS/console errors', errors.length===0, errors.slice(0,3).join(' | '))
} catch (e) { console.error('FATAL', e); results.push([false,'fatal',String(e)]) }
finally { await browser.close() }
const passed = results.filter(r=>r[0]).length
console.log(`\n${passed}/${results.length} passed`)
process.exit(passed===results.length ? 0 : 1)
