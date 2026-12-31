// 폴더블 네 화면에서 글과 단추가 온전한지, 휴대폰을 세로로 들거나 PC 창을 세로로 좁히면 안내를 띄우고 멈추는지 본다.
// 사용: node scripts/verify-fold-webkit.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import http from 'node:http'
const { webkit } = createRequire(import.meta.url)('playwright')
const root = fileURLToPath(new URL('../', import.meta.url))
const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' }
const server = http.createServer(async (q, s) => {
  try { const name = decodeURIComponent(new URL(q.url, 'http://x').pathname), body = await readFile(path.join(root, name)); s.writeHead(200, { 'content-type': type[path.extname(name)] ?? 'application/octet-stream' }); s.end(body) }
  catch { s.writeHead(404); s.end() }
})
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
const origin = 'http://127.0.0.1:' + server.address().port
const browser = await webkit.launch(), faults = []
// 아이폰 듀오를 펼친 화면과 접은 화면, 안드로이드 폴더블 안쪽 화면을 눕혔을 때와 세웠을 때
const FOLDS = [[951, 669], [678, 466], [832, 749], [749, 832]], PHONES = [[390, 844], [360, 740], [669, 951], [669, 819]]
// PC에서 화면을 반으로 나눈 창은 그대로 두고, 그보다 좁은 창만 막는다
const HALVES = [[960, 970], [720, 789], [640, 640]], NARROWS = [[540, 960], [600, 900], [800, 1000]]
async function open([width, height], touch = true, lang = 'ko') {
  const page = await (await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch })).newPage()
  page.on('pageerror', e => faults.push(`${width}x${height} ${e.message}`))
  await page.route(u => u.origin !== origin, r => r.abort())
  await page.goto(origin + '/index.html?dev=1&lang=' + lang)
  await page.waitForFunction(() => window.__acc)
  await page.evaluate(() => { AU.muted = true })
  return page
}
const said = page => page.evaluate(() => [...document.querySelectorAll('#rotate .t,#rotate .s')].filter(e => e.checkVisibility()).map(e => e.textContent))
const guard = page => page.evaluate(() => ({ shown: document.getElementById('rotate').checkVisibility(), held: __acc.pauseState().orient }))
async function fold([width, height]) {
  const page = await open([width, height])
  // 기술 단추에 걸친 붙잡기(actHold)와 원정 지도의 점은 따로 보는 시험이 있다
  // 단추와 제목이 창 밖으로 나가거나 서로 덮으면 이름을 돌려준다
  const check = async name => {
    await page.waitForTimeout(500)
    const bad = await page.evaluate(parts => {
      const at = [...document.querySelectorAll(parts)].filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(e => ({ e, n: e.id || e.textContent.trim().slice(0, 14), r: e.getBoundingClientRect() }))
        .filter(({ e, r }) => { const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return r.width > 4 && (!hit || e.contains(hit) || hit.contains(e)) })
      const bad = at.filter(({ r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(a => a.n + ' 창 밖')
      at.forEach((a, i) => at.slice(i + 1).forEach(b => {
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
        if (w > 2 && h > 2 && !a.e.contains(b.e) && !b.e.contains(a.e)) bad.push(a.n + ' 겹침 ' + b.n)
      }))
      return at.length ? bad : ['보이는 것이 없음']
    }, 'button:not(#actHold,.voyStop),h1,h2')
    if (bad.length) faults.push(`${width}x${height} ${name}: ${bad.join(', ')}`)
  }
  assert.deepEqual(await guard(page), { shown: false, held: false }, `${width}x${height} 폴더블을 막음`)
  await check('첫 화면')
  for (const [button, close] of [['#startCodex', '#codexClose'], ['#startUp', '#upClose'], ['#startVoyage', '#voyClose']]) { await page.tap(button); await check(button); await page.tap(close); await page.waitForTimeout(400) }
  await page.tap('#startBtn')
  await page.evaluate(() => { __acc.hideOnboard(); S.mass = 60; S.formIdx = 2; applyForm(2); S.energy = 1; S.invT = 99 })
  await page.waitForTimeout(1500); await check('비행')
  await page.tap('#pauseBtn'); await check('일시정지')
  await page.context().close()
}
async function phone([width, height]) {
  const page = await open([width, height])
  assert.deepEqual(await guard(page), { shown: true, held: true }, `${width}x${height} 세로를 막지 않음`)
  await page.setViewportSize({ width: height, height: width })
  await page.waitForFunction(() => !__acc.pauseState().orient)
  await page.tap('#startBtn')
  await page.evaluate(() => { __acc.hideOnboard(); S.invT = 99 })
  await page.setViewportSize({ width, height })
  await page.waitForFunction(() => __acc.pauseState().orient)
  const t = await page.evaluate(() => S.t); await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => S.t), t, `${width}x${height} 세로에서 판이 흐름`)
  await page.setViewportSize({ width: height, height: width })
  await page.waitForFunction(t => S.t > t, t)
  assert.equal((await guard(page)).shown, false)
  await page.context().close()
}
async function half(size) {
  const page = await open(size, false)
  assert.deepEqual(await guard(page), { shown: false, held: false }, `${size.join('x')} 반으로 나눈 PC 창을 막음`)
  await page.context().close()
}
const DESK = { ko: ['창을 옆으로 넓혀 주세요', '이 게임은 가로 화면에서만 할 수 있습니다.'], en: ['Make the window wider', 'This game plays in landscape only.'] }
async function narrow([width, height], lang) {
  const at = `${width}x${height} ${lang}`, page = await open([width, height], false, lang)
  assert.deepEqual(await guard(page), { shown: true, held: true }, `${at} PC 세로 창을 막지 않음`)
  assert.deepEqual(await said(page), DESK[lang], `${at} 안내 글`)
  await page.setViewportSize({ width: 1280, height })
  await page.waitForFunction(() => !__acc.pauseState().orient)
  await page.click('#startBtn')
  await page.evaluate(() => { __acc.hideOnboard(); S.invT = 99 })
  await page.setViewportSize({ width, height })
  await page.waitForFunction(() => __acc.pauseState().orient)
  const t = await page.evaluate(() => S.t); await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => S.t), t, `${at} 좁은 창에서 판이 흐름`)
  await page.setViewportSize({ width: 1280, height })
  await page.waitForFunction(t => S.t > t, t)
  await page.context().close()
}
try {
  await Promise.all([...FOLDS.map(fold), ...PHONES.map(phone)])
  await Promise.all([...HALVES.map(half), ...NARROWS.flatMap(size => ['ko', 'en'].map(lang => narrow(size, lang)))])
  assert.deepEqual(faults, [])
  console.log('통과: 폴더블 네 화면은 온전하고, 휴대폰 세로 네 화면과 PC의 좁은 창 세 크기는 안내와 함께 멈췄다가 가로에서 이어진다. 반으로 나눈 PC 창은 막지 않는다')
} finally { await browser.close(); server.close() }
