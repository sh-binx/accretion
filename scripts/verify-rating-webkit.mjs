// 한국 이용등급 표시 — 한국 접속에서만 첫 화면에 3초 넘게 보이고, 조작법과 플레이 화면의 글자와 단추를 가리지 않는다.
// 사용: node scripts/verify-rating-webkit.mjs [--ship]   --ship 은 등급분류번호가 비어 있으면 실패한다(제출 직전)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'; import path from 'node:path'
const { webkit } = createRequire(import.meta.url)('playwright')
const ROOT = fileURLToPath(new URL('..', import.meta.url)), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
const NO = html.match(/const RATING_NO='([^']*)'/)?.[1]
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${x ? '  ' + x : ''}`) }
if (process.argv.includes('--ship')) ok('등급분류번호가 들어 있다', !!NO)
const sdk = country => `window.CrazyGames={SDK:{init:async()=>{},user:{systemInfo:{countryCode:'${country}',locale:'en-US'}},game:{loadingStart(){},loadingStop(){},gameplayStart(){},gameplayStop(){},happytime(){}},data:{getItem:()=>null,setItem(){},removeItem(){}},ad:{requestAd(){}}}}`
const b = await webkit.launch()
const open = async ([w, h], { tz = 'Asia/Seoul', country } = {}) => {
  const touch = w < 1200, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, timezoneId: tz, locale: 'ko-KR' })).newPage()
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message))
  await p.route(/^https?:/, r => {
    const u = new URL(r.request().url()); if (u.hostname === 'sdk.crazygames.com') return r.fulfill({ contentType: 'text/javascript', body: sdk(country) })
    const name = u.pathname === '/' ? 'index.html' : u.pathname.slice(1), f = path.join(ROOT, name)
    if (u.port !== '3041' || !fs.existsSync(f)) return r.abort()
    // 번호가 가장 길 때의 자리까지 본다
    return name === 'index.html' ? r.fulfill({ contentType: 'text/html', body: html.replace(/const RATING_NO='[^']*'/, "const RATING_NO='GOOG-SG-261228-3952'") }) : r.fulfill({ path: f })
  })
  await p.goto('http://127.0.0.1:3041/?lang=ko' + (country ? '&portal=cg' : ''))
  await p.waitForFunction(() => document.getElementById('start')?.hasAttribute('inert') === false)
  return p
}
const under = p => p.evaluate(() => {
  const box = document.getElementById('rating'); if (!box) return ['표시 없음']
  const r = box.getBoundingClientRect(), out = []; if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push('화면 밖')
  const top = [...document.querySelectorAll('dialog[open]')].pop()
  for (const e of document.querySelectorAll('button,h1,h2,p,b,small,span')) {
    if (box.contains(e) || !e.innerText?.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || top && !top.contains(e)) continue
    if (!document.body.classList.contains('intro') && e.closest('#onb')) continue
    const q = e.getBoundingClientRect(); if (q.width > 1 && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) out.push((e.id || e.tagName) + ':' + e.innerText.slice(0, 12))
  }
  return [...new Set(out)]
})
try {
  await Promise.all([
    ...[[832, 331], [915, 412], [780, 360], [1085, 904], [1280, 720]].map(async size => {
      const p = await open(size), n = size.join('×'), t = Date.now()
      const text = await p.evaluate(() => document.getElementById('rating')?.innerText || '')
      ok(`${n} 이름, 상호, 등급, 번호, 날짜, 등록번호`, ['GROW DARK', '언디파인드 프로젝트', '전체이용가', 'GOOG-SG-261228-3952', '2026년 7월 23일', '제2026-000012호'].every(x => text.includes(x)))
      const a = await under(p); ok(`${n} 첫 화면을 가리지 않는다`, !a.length, a.join(' '))
      await p.evaluate(() => $('startBtn').click()); await p.waitForTimeout(400)
      const c = await under(p); ok(`${n} 조작법을 가리지 않는다`, !c.length, c.join(' '))
      await p.waitForTimeout(Math.max(0, 3200 - (Date.now() - t))); ok(`${n} 3초 넘게 보인다`, await p.evaluate(() => !!document.getElementById('rating')))
      await p.waitForFunction(() => !document.getElementById('rating'), null, { timeout: 5000 })
      await p.evaluate(() => { hideOnboard(); PAUSE.intro = false; syncPause(); showRating() }); await p.waitForTimeout(400)
      const d = (await under(p)).filter(x => size[0] > 800 || !/^(actDash|surge)/.test(x)); ok(`${n} 플레이 화면의 글자와 단추를 가리지 않는다`, !d.length, d.join(' '))
      ok(`${n} 오류 없음`, !p.errs.length, p.errs.join(' ')); await p.close()
    }),
    ...[['KR', 'America/New_York', true], ['US', 'Asia/Seoul', false]].map(async ([country, tz, want]) => {
      const p = await open([915, 412], { country, tz }); await p.waitForTimeout(400)
      ok(`포털이 알려 준 나라 ${country}: ${want ? '보인다' : '보이지 않는다'}`, await p.evaluate(() => !!document.getElementById('rating')) === want); await p.close()
    }),
    (async () => { const p = await open([915, 412], { tz: 'America/New_York' }); ok('한국이 아니면 보이지 않는다', await p.evaluate(() => !document.getElementById('rating'))); await p.close() })()
  ])
} catch (e) { ok('시험이 끝까지 돈다', false, e.message.slice(0, 300)) } finally { await b.close() }
process.exit(bad ? 1 : 0)
