// 제출 묶음을 그대로 켜고 키보드 입력만으로 처음부터 은하 중심을 삼킬 때까지 한 판을 한다. 판단에는 화면에 보이는 것만 쓴다.
// 사람이 해 본 기록을 대신하지 않는다. 처음부터 끝까지 막히는 곳이 있는지, 너무 짧게 지나가는 글이 있는지를 본다.
//
//   node scripts/play-through-webkit.mjs <저장할 폴더> [--lang ko|en] [--skill novice|expert] [--minutes 20] [--root dist/portal]
//   SEED=8 을 앞에 붙이면 다른 선택으로 플레이한다. 화면은 저장할 폴더에 PNG로, 일어난 일은 log.json 으로 남는다.
//   끝까지 갔고 오류가 없으면 0, 아니면 1로 끝난다.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const { webkit } = createRequire(join(process.env.NODE_PATH || '.', 'x.js'))('playwright')
const [OUT, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1] }
const LANG = opt('lang', 'ko'), SKILL = opt('skill', 'novice'), MAXMIN = opt('minutes', '20'), ORIGIN = 'http://127.0.0.1:3041'
const ROOT = resolve(opt('root', join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'portal')))
if (!OUT || !fs.existsSync(join(ROOT, 'index.html'))) { console.error('저장할 폴더를 적고, sh scripts/package.sh 를 먼저 실행하세요'); process.exit(2) }
fs.mkdirSync(OUT, { recursive: true })
const seed = Number(process.env.SEED || 7); let r = seed; const rnd = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648
const novice = SKILL === 'novice'
const b = await webkit.launch(); const c = await b.newContext({ viewport: { width: 1280, height: 720 }, locale: LANG === 'ko' ? 'ko-KR' : 'en-US' }); const p = await c.newPage()
await p.route(/^https?:/, q => { const u = new URL(q.request().url()), f = join(ROOT, decodeURIComponent(u.pathname.slice(1)) || 'index.html'); return u.origin === ORIGIN && fs.existsSync(f) ? q.fulfill({ path: f }) : q.abort() })
const errs = []; p.on('pageerror', e => errs.push('예외 ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('콘솔 ' + m.text().slice(0, 200)))
const log = []; const T0 = Date.now(); const say = (k, d) => { const e = { at: +((Date.now() - T0) / 1000).toFixed(1), k, ...d }; log.push(e); console.log(JSON.stringify(e)) }
let shotN = 0; const shot = async n => { await p.screenshot({ path: `${OUT}/${String(++shotN).padStart(3, '0')}-${n}.png` }).catch(() => {}) }
await p.goto(`${ORIGIN}/?lang=${LANG}`, { waitUntil: 'load' }); await p.waitForTimeout(3000); await shot('title')
await p.locator('#startBtn').click(); await p.waitForTimeout(1200); await shot('onboard')
const read = () => p.evaluate(() => {
  const vis = e => { if (!e) return false; const s = getComputedStyle(e), q = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .15 && q.width > 1 && q.height > 1 }
  const tx = id => { const e = document.getElementById(id); return vis(e) ? (e.innerText ?? e.textContent).replace(/\s+/g, ' ').trim() : '' }
  const q = hole.position, v = new THREE.Vector3(); const seen = o => { v.copy(o.g ? o.g.position : o.position).project(cam); return Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && v.z < 1 }
  const objs = S.alive ? objects.filter(o => !o.eaten && seen(o)).map(o => ({ t: o.type, m: o.mass, x: o.g.position.x - q.x, z: o.g.position.z - q.z, vx: o.vx || 0, vz: o.vz || 0, e: canConsume(o) })) : []
  const core = typeof galCore !== 'undefined' && galCore.visible ? { x: galCore.position.x - q.x, z: galCore.position.z - q.z, seen: seen(galCore), lim: coreBoundary(rad(S.mass)) } : null
  const on = id => { const e = document.getElementById(id); return !!e && !e.classList.contains('off') && vis(e) }
  return { alive: S.alive, m: S.mass, form: S.formIdx, tier: S.tierIdx, en: S.energy, t: S.t, r: rad(S.mass), score: S.score, disk: (S.disk || []).length, jets: jetsReady, coreEaten, choice: choiceOpen, intro: PAUSE.intro, paused: PAUSE.on, over: on('over'), result: on('coreResult'), onb: vis(document.getElementById('onb')), objs, core,
    txt: { banner: tx('bmain'), sub: tx('bsub'), hint: tx('hint'), goal: tx('objectiveName'), at: tx('objectiveAt'), tip: tx('escapeTip'), zone: '', tier: tx('tier'), choice: choiceOpen ? tx('choice') : '' } }
})
if (await p.locator('#obGo').isVisible().catch(() => false)) { say('안내 화면', { 글: await p.locator('#onb').innerText().then(s => s.replace(/\s+/g, ' ').slice(0, 300)) }); await p.waitForTimeout(novice ? 4000 : 1000) }
let keys = new Set(); const hold = async next => { for (const k of keys) if (!next.has(k)) await p.keyboard.up(k); for (const k of next) if (!keys.has(k)) await p.keyboard.down(k); keys = next }
await hold(new Set(['KeyD'])); await p.waitForTimeout(500)
let last = {}, runs = 0, lastShot = 0, stuckAt = 0, prevForm = -1, prevTier = -1, won = false, waitFood = 0, lastSeen = null, noFood = 0, fr = await p.evaluate(() => { window.__fr = 0; const f = () => { window.__fr++; requestAnimationFrame(f) }; f(); return 0 }), frAt = Date.now(), fps = []
const shown = new Map()
while (Date.now() - T0 < +MAXMIN * 60000) {
  const s = await read().catch(e => ({ err: e.message })); if (s.err) { errs.push('읽기 ' + s.err); await p.waitForTimeout(400); continue }
  const now = Date.now(); if (now - frAt > 10000) { const n = await p.evaluate(() => { const v = window.__fr; window.__fr = 0; return v }); fps.push(Math.round(n / ((now - frAt) / 1000))); frAt = now }
  for (const [k, v] of Object.entries(s.txt)) { if (v !== last[k]) { if (last[k] && shown.has(k)) { const d = (now - shown.get(k)) / 1000; if (['banner', 'tip', 'hint'].includes(k) && d < 1.2 && last[k].length > 6) say('짧게 지나간 글', { 칸: k, 글: last[k], 초: +d.toFixed(1) }) } shown.set(k, now); if (v && k !== 'at') say('글', { 칸: k, 글: v.slice(0, 160), t: +s.t.toFixed(1), m: +s.m.toFixed(1) }); last[k] = v } }
  if (s.form !== prevForm || s.tier !== prevTier) { say('단계', { form: s.form, tier: s.tier, t: +s.t.toFixed(1), m: +s.m.toFixed(1), 판: runs }); prevForm = s.form; prevTier = s.tier; await shot(`form${s.form}-tier${s.tier}`) }
  if (s.result) { await hold(new Set()); await p.waitForTimeout(1500); await shot('result'); say('끝까지 감', { t: +s.t.toFixed(1), m: Math.round(s.m), 판: runs, 글: await p.locator('#coreResult').innerText().then(x => x.replace(/\s+/g, ' ').slice(0, 400)) }); won = true
    await p.locator('#coreContinue').click().catch(() => {}); await p.waitForTimeout(6000); await shot('after-continue'); const a = await read(); say('이어서 하기', { alive: a.alive, form: a.form, tier: a.tier, m: Math.round(a.m) }); break }
  if (s.over || !s.alive) { await hold(new Set()); await p.waitForTimeout(2200); await shot('over'); runs++; say('끝남', { 판: runs, t: +s.t.toFixed(1), m: +s.m.toFixed(1), form: s.form, tier: s.tier, 글: await p.locator('#over').innerText().then(x => x.replace(/\s+/g, ' ').slice(0, 420)).catch(() => '') }); await p.waitForTimeout(novice ? 2500 : 600); await p.locator('#retryBtn').click({ timeout: 5000 }).catch(e => errs.push('다시 단추 ' + String(e).slice(0, 100))); await p.waitForTimeout(700); prevForm = prevTier = -1; continue }
  if (s.choice) { await hold(new Set()); await p.waitForTimeout(novice ? 2600 : 900); await shot('choice'); const n = 1 + Math.floor(rnd() * 3); await p.keyboard.press('Digit' + n); await p.waitForTimeout(350); const a = await read(); if (a.choice && a.txt.choice === s.txt.choice) errs.push('고르기가 안 닫힘: ' + s.txt.choice.slice(0, 80)); continue }
  if (now - lastShot > 6000) { lastShot = now; await shot(`t${Math.round(s.t)}-f${s.form}${s.tier}`) }
  // 판단: 보이는 것만
  const dist = o => Math.hypot(o.x, o.z); const danger = s.objs.filter(o => !o.e && (o.t === 'rival' || o.m > s.m)).map(o => ({ ...o, d: dist(o) })).sort((a, b2) => a.d - b2.d)
  const near = danger[0], reach = s.r * (novice ? 5 : 7) + 6; let dx = 0, dz = 0, mode = '배회'
  const food = s.objs.filter(o => o.e).map(o => ({ ...o, d: dist(o) })).filter(o => !danger.some(q => q.d < o.d + 4 && Math.hypot(q.x - o.x, q.z - o.z) < s.r * 3 + 4)).sort((a, b2) => (a.d / (1 + Math.sqrt(a.m / s.m) * 2)) - (b2.d / (1 + Math.sqrt(b2.m / s.m) * 2)))[0]
  if (near && near.d < reach) { mode = '피하기'; let ax = 0, az = 0; for (const q of danger.slice(0, 4)) { const w = 1 / Math.max(1, q.d) ** 2; ax -= q.x * w; az -= q.z * w } dx = ax; dz = az
    if (near.d < s.r * 3.2 + 3) { if (s.en >= 1 && rnd() < .5) await p.keyboard.press('KeyE'); else if (s.en >= .5 && rnd() < .5) await p.keyboard.press('Space') } }
  else if (s.tier >= 3 && s.form === 2 && s.core) { mode = '은하 중심으로'; dx = s.core.x; dz = s.core.z; if (s.jets && s.en >= 1 && rnd() < .1) await p.keyboard.press('KeyF') }
  else if (food) { mode = '먹기'; dx = food.x + food.vx * .3; dz = food.z + food.vz * .3; if (s.en >= 1 && rnd() < .12) { await p.keyboard.press('ShiftLeft') } }
  else { const a = (now / 9000) % 6.28; dx = Math.cos(a); dz = Math.sin(a) }
  if (s.core && s.tier < 3 && s.core.seen && Math.hypot(s.core.x, s.core.z) < s.core.lim + s.r * 6 + 12) { mode = '은하 중심 피하기'; dx = -s.core.x; dz = -s.core.z }
  if (!food) { if (!noFood) noFood = now; else if (now - noFood > 6000) { say('먹을 것이 안 보임', { 초: Math.round((now - noFood) / 1000), t: +s.t.toFixed(1), m: +s.m.toFixed(1), form: s.form, tier: s.tier }); await shot('nofood'); noFood = now } } else noFood = 0
  const n = new Set(), ax = Math.abs(dx), az = Math.abs(dz); if (ax > az * .4) n.add(dx > 0 ? 'KeyD' : 'KeyA'); if (az > ax * .4) n.add(dz > 0 ? 'KeyS' : 'KeyW'); if (s.form === 2 && food && food.d < s.r * 6 && s.disk < 3 + s.tier && mode === '먹기' && Math.floor(now / 5000) % 3 === 0) n.add('KeyC')
  await hold(n); await p.waitForTimeout(novice ? 170 + rnd() * 160 : 90)
}
await hold(new Set()); await shot('end')
say('마침', { 끝까지: won, 판: runs + 1, 분: +((Date.now() - T0) / 60000).toFixed(1), 초당프레임: fps, 오류: [...new Set(errs)] }); fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1)); await b.close(); process.exit(won && !errs.length ? 0 : 1)
