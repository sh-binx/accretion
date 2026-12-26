// 웹 공개판의 이용 집계 — 무엇을 언제 보내는지, 끄면 정말 안 보내는지.
// 실제 서버에는 닿지 않는다. 공개 주소로 가는 요청을 저장소 파일로 답하고, 집계 요청은 가로채 내용만 본다.
// 사용: node scripts/verify-tally-webkit.mjs   (SENT=<파일>이면 보낸 내용을, SHOTS=<폴더>면 화면을 남긴다)
import { createRequire } from 'module'
import { fileURLToPath } from 'node:url'
import fs from 'fs'; import path from 'path'
const { webkit } = createRequire(import.meta.url)('playwright')
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const HOME = 'https://undefined-labs.dev/games/grow-dark/index.html', PAGES = 'https://sh-binx.github.io/accretion/'
const results = [], all = []
const ok = (n,c,x='') => { results.push(!!c); console.log(`${c?'✓':'✗'} ${n}${x!==''?'  '+x:''}`) }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const browser = await webkit.launch()
const errors = []
async function session({ size={width:1280,height:720}, touch=false, seed={}, init='', referer, locale='ko-KR', address=HOME }={}) {
  const ctx = await browser.newContext({ viewport:size, hasTouch:touch, isMobile:touch, locale })
  const sent = []
  await ctx.addInitScript(({ seed }) => { window.__tallyTest = true
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded','1'); for (const k in seed) localStorage.setItem(k, seed[k]) } }, { seed })
  if (init) await ctx.addInitScript(init)
  await ctx.route(/^https?:/, route => {
    const u = new URL(route.request().url())
    if (u.href === 'https://undefined-labs.dev/api/play-stats') {
      sent.push({ ...JSON.parse(route.request().postData()), cookie: route.request().headers().cookie })
      return route.fulfill({ status:204 })
    }
    const base = new URL('.', address).href
    if (!u.href.startsWith(base)) return route.abort()
    const file = path.join(ROOT, u.pathname.slice(new URL(base).pathname.length) || 'index.html')
    if (!fs.existsSync(file)) return route.abort()
    return route.fulfill({ path:file })
  })
  const open = async () => {
    const page = await ctx.newPage()
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(address, { referer })
    await page.waitForFunction(() => PORTAL.loadingDone && !document.getElementById('start').hasAttribute('inert'))
    await sleep(150)
    return page
  }
  return { ctx, sent, open }
}
const hide = (page, on) => page.evaluate(on => {
  Object.defineProperty(document, 'hidden', { configurable:true, get:() => on })
  Object.defineProperty(document, 'visibilityState', { configurable:true, get:() => on ? 'hidden' : 'visible' })
  document.dispatchEvent(new Event('visibilitychange')) }, on)
const shiftDays = n => `{const now=Date.now.bind(Date);Date.now=()=>now()+${n}*864e5}`

try {
  { // 예전 주소로 들어와도 게임이 열리고 똑같이 센다
    const s = await session({ address:PAGES }); await s.open()
    ok('예전 주소에서도 열리고 한 번 보낸다', s.sent.length===1 && s.sent[0].seq===1)
    await s.ctx.close()
  }
  { // 처음 온 사람의 한 방문
    const s = await session({ referer:'https://undefined-labs.dev/play/grow-dark' }), page = await s.open()
    const [a] = s.sent
    ok('첫 화면이 뜨면 한 번 보낸다', s.sent.length===1 && a.seq===1 && a.n===0 && a.p===0, JSON.stringify(a))
    ok('처음 온 날은 0일째이고 오늘 첫 방문이다', a.d===0 && a.f===1)
    ok('불러온 시간과 들어온 곳을 적는다', a.ld>0 && a.ld<30000 && a.r==='home', `${a.ld}ms ${a.r}`)
    ok('정한 값만 보내고 쿠키는 싣지 않는다', Object.keys(a).sort().join()==='a,cookie,d,day,f,g,l,ld,n,p,r,s,seq,t,ver' && a.cookie===undefined)
    await page.click('#startBtn'); await sleep(300)
    ok('첫 판을 시작하면 한 번 더 보낸다', s.sent.length===2 && s.sent[1].n===1 && s.sent[1].s===a.s)
    await page.keyboard.down('KeyD'); await sleep(2400); await page.keyboard.up('KeyD')
    await page.evaluate(() => { PAUSE.manual = true; syncPause() }); await sleep(2000)
    await page.evaluate(() => { PAUSE.manual = false; syncPause() }); await sleep(600)
    await hide(page, true); await sleep(200)
    const c = s.sent.at(-1)
    ok('멈춘 시간은 플레이 시간에서 빠진다', c.p>=2 && c.p<=4 && c.a>=c.p+2, `플레이 ${c.p}초 · 화면 ${c.a}초`)
    ok('멈췄다 이어해도 새 판으로 세지 않는다', c.n===1)
    await sleep(1500); await hide(page, false); await hide(page, true); await sleep(200)
    const d = s.sent.at(-1)
    ok('가려진 동안은 세지 않는다', d.a-c.a<=1, `${c.a} 뒤 ${d.a}`)
    await hide(page, false)
    await page.evaluate(() => { PAUSE.manual = false; syncPause(); gameOver('evap') }); await sleep(1300)
    await page.evaluate(() => begin()); await sleep(300); await hide(page, true); await sleep(200)
    ok('다시 시작하면 두 번째 판이다', s.sent.at(-1).n===2, String(s.sent.at(-1).n))
    await hide(page, false); for (let i=0;i<20;i++) { await sleep(60); await page.evaluate(() => { S.t=5;PORTAL.gameplayStop();S.t=0;PORTAL.gameplayStart() }); await hide(page, true); await hide(page, false) }
    ok('한 방문에 열두 번까지만 보낸다', Math.max(...s.sent.map(x => x.seq))===12 && s.sent.length===12, String(s.sent.length))
    all.push(...s.sent)
    const again = await s.open()
    ok('같은 날 다시 열면 새 방문이지만 새 사람은 아니다', s.sent.at(-1).s!==a.s && s.sent.at(-1).f===0 && s.sent.at(-1).d===0)
    // 창을 닫지 않고 다음 날 돌아온다
    const n = s.sent.length
    await hide(again, true); await again.evaluate(shiftDays(1)); await hide(again, false); await sleep(200)
    const e = s.sent.at(-1)
    ok('열어 둔 창으로 다음 날 돌아오면 1일째 방문이다', s.sent.length>n && e.d===1 && e.f===1 && e.ld===0 && e.seq===1, JSON.stringify(e))
    all.push(...s.sent.slice(12)); await s.ctx.close()
  }
  for (const [name, since, days, want] of [['다음 날', 0, 1, 1], ['서른 날 넘어', 0, 45, 30]]) {
    const s = await session({ seed:{ acc_since:(d => d+'|'+d)(new Date(Date.now()+324e5).toISOString().slice(0,10)) }, init:shiftDays(days) })
    await s.open(); ok(`${name} 다시 오면 ${want}일째로 센다`, s.sent[0].d===want && s.sent[0].f===1, JSON.stringify([s.sent[0].d, s.sent[0].f])); await s.ctx.close()
  }
  { const s = await session({ seed:{ acc_runs:'12' } }); await s.open()
    ok('집계 전부터 하던 사람은 새 방문자로 세지 않는다', s.sent[0].d===99 && s.sent[0].f===1); all.push(...s.sent)
    await s.open(); ok('그 사람이 같은 날 또 와도 99로 남는다', s.sent[1].d===99 && s.sent[1].f===0); await s.ctx.close() }
  { const s = await session({ seed:{ acc_since:'<망가진 값>|x' } }); await s.open(); ok('저장값이 망가져도 처음부터 다시 센다', s.sent[0].d===0); await s.ctx.close() }
  { const s = await session({ init:`Storage.prototype.setItem=function(){throw new DOMException('막힘','QuotaExceededError')}` }); await s.open()
    ok('저장이 막힌 브라우저는 새 방문자로 부풀리지 않는다', s.sent[0].d===99 && s.sent[0].f===0); all.push(...s.sent); await s.ctx.close() }
  for (const [name, init] of [['Global Privacy Control', `Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})`], ['Do Not Track', `Object.defineProperty(navigator,'doNotTrack',{get:()=>'1'})`]]) {
    const s = await session({ init }), page = await s.open()
    await page.click('#startBtn'); await sleep(200); await hide(page, true); await sleep(200)
    ok(`${name}이면 보내지도 적지도 않는다`, s.sent.length===0 && await page.evaluate(() => localStorage.getItem('acc_since'))===null && await page.evaluate(() => getComputedStyle(document.querySelector('#tally button')).display==='none')); await s.ctx.close()
  }
  for (const [name, size, touch, locale] of [['PC', {width:1280,height:720}, false, 'ko-KR'], ['가로 폰', {width:667,height:375}, true, 'ko-KR'], ['작은 가로 폰', {width:568,height:320}, true, 'en-US'], ['세로 태블릿', {width:768,height:1024}, true, 'en-US']]) {
    const s = await session({ size, touch, locale }), page = await s.open()
    await page.evaluate(() => { begin(); PAUSE.manual = true; syncPause(); document.getElementById('pause').classList.remove('off'); document.body.classList.add('modal-paused') })
    await sleep(200)
    const button = page.locator('#tally button'); await button.scrollIntoViewIfNeeded()
    const box = await page.evaluate(() => { const r = e => { const b=e.getBoundingClientRect(); return { l:b.left,t:b.top,r:b.right,b:b.bottom } }
      const at = e => { const b=e.getBoundingClientRect(), x=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2); return x===e }
      const [flip, more] = [document.querySelector('#tally button'), document.querySelector('#tally a')]
      return { flip:r(flip), more:r(more), hit:at(flip)&&at(more), w:innerWidth, wide:document.querySelector('#pause').scrollWidth>document.querySelector('#pause').clientWidth, text:document.querySelector('#tally').innerText } })
    ok(`${name}: 끄기와 자세히가 화면 안에서 눌린다`, box.hit && !box.wide && box.flip.l>=0 && box.more.r<=box.w && box.flip.b-box.flip.t>=44, box.text)
    ok(`${name}: 화면 언어로 쓴다`, /[가-힣]/.test(box.text)===(locale==='ko-KR'))
    if (process.env.SHOTS) await page.screenshot({ path:path.join(process.env.SHOTS, `tally-${size.width}.png`) })
    const n = s.sent.length
    if (touch) await button.tap(); else { await button.focus(); await page.keyboard.press('Enter') }
    ok(`${name}: 끄면 판은 멈춘 채로 있고 첫 방문일도 지운다`, await page.evaluate(() => PAUSE.manual && localStorage.getItem('acc_tally')==='off' && localStorage.getItem('acc_since')===null))
    await hide(page, true); await hide(page, false); await sleep(150)
    const next = await s.open(); await next.click('#startBtn'); await sleep(200)
    ok(`${name}: 끈 뒤에는 다시 열어도 보내지 않는다`, s.sent.length===n, `${n}건 그대로`)
    await next.evaluate(() => document.querySelector('#tally button').click()); await hide(next, true); await sleep(200)
    ok(`${name}: 다시 켜면 보낸다`, s.sent.length===n+1)
    all.push(...s.sent); await s.ctx.close()
  }
  { const s = await session(), page = await s.open()
    await page.evaluate(() => setLang('en')); await sleep(50)
    ok('언어를 바꾸면 안내도 바뀐다', /never names/.test(await page.evaluate(() => document.querySelector('#tally').textContent))); await s.ctx.close() }
  { // 다른 주소에서는 존재하지 않는다
    const ctx = await browser.newContext(), page = await ctx.newPage(), out = []
    await ctx.route(/^https?:/, route => { const u = new URL(route.request().url()); if (u.hostname!=='localhost') { out.push(u.href); return route.abort() }
      return route.fulfill({ path:path.join(ROOT, u.pathname==='/'?'index.html':u.pathname) }) })
    await page.goto('http://localhost:3040/'); await page.waitForFunction(() => PORTAL.loadingDone); await page.evaluate(() => begin()); await sleep(200)
    ok('공개판이 아닌 주소에서는 집계도 안내도 없다', out.length===0 && await page.evaluate(() => !document.getElementById('tally') && localStorage.getItem('acc_since')===null)); await ctx.close() }
  ok('오류 0', errors.length===0, errors.slice(0,3).join(' | '))
} catch (e) { console.error(e); results.push(false) }
finally { await browser.close() }
if (process.env.SENT) fs.writeFileSync(process.env.SENT, JSON.stringify(all.map(({ cookie, ...x }) => x)))
const good = results.filter(Boolean).length
console.log(`\n${good}/${results.length} 통과`)
process.exit(good===results.length ? 0 : 1)
