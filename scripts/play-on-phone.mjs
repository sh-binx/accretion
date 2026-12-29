// 제출 묶음을 연결된 안드로이드 휴대폰의 크롬에서 켜고, 손가락 조작만으로 처음부터 은하 중심을 삼킬 때까지 한다.
// 판단에는 화면에 보이는 천체만 쓴다. 사람이 해 본 기록을 대신하지 않는다.
//
//   node scripts/play-on-phone.mjs <저장할 폴더> --serial <기기> [--minutes 12] [--query "portal=cg&lang=ko"] [--root dist/portal]
//   끝나면 화면 방향과 꺼짐 시간, 포트 연결, 열었던 탭을 되돌린다. 끝까지 갔고 오류가 없으면 0.
import fs from 'node:fs'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const [OUT, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1] }
const SERIAL = opt('serial'), ROOT = resolve(opt('root', join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'portal'))), PORT = 3041, CDP = 3044
if (!OUT || !SERIAL) { console.error('저장할 폴더와 --serial 이 필요합니다'); process.exit(2) }
fs.mkdirSync(OUT, { recursive: true })
const ADB = process.env.ADB || join(process.env.HOME, 'Library/Android/sdk/platform-tools/adb')
const adb = (...a) => execFileSync(ADB, ['-s', SERIAL, ...a], { maxBuffer: 1 << 26 }), sh = c => adb('shell', c).toString().trim(), wait = ms => new Promise(r => setTimeout(r, ms))
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg' }
const srv = http.createServer((q, s) => { const f = join(ROOT, new URL(q.url, 'http://x').pathname.replace(/^\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end() } s.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s) }).listen(PORT, '127.0.0.1')
const log = [], errs = [], T0 = Date.now(), say = (k, d = {}) => { const e = { at: +((Date.now() - T0) / 1000).toFixed(1), k, ...d }; log.push(e); console.log(JSON.stringify(e)) }
let n = 0; const shot = name => { try { fs.writeFileSync(`${OUT}/${String(++n).padStart(3, '0')}-${name}.png`, adb('exec-out', 'screencap', '-p')) } catch {} }
const was = { off: sh('settings get system screen_off_timeout'), auto: sh('settings get system accelerometer_rotation'), rot: sh('settings get system user_rotation') }
let ws, target, won = false
const undo = async () => {
  try { if (target) await fetch(`http://127.0.0.1:${CDP}/json/close/${target.id}`) } catch {}
  for (const c of [['shell', `settings put system user_rotation ${was.rot}; settings put system accelerometer_rotation ${was.auto}; settings put system screen_off_timeout ${was.off}`], ['reverse', '--remove', `tcp:${PORT}`], ['forward', '--remove', `tcp:${CDP}`]]) try { adb(...c) } catch {}
  srv.close()
}
try {
  sh('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard; settings put system accelerometer_rotation 0; settings put system user_rotation 1; settings put system screen_off_timeout 1800000')
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`); adb('forward', `tcp:${CDP}`, 'localabstract:chrome_devtools_remote')
  const url = `http://localhost:${PORT}/?${opt('query', 'portal=cg&lang=ko')}`
  sh(`am start -a android.intent.action.VIEW -d '${url}' com.android.chrome`)
  for (let i = 0; i < 20 && !target; i++) { await wait(700); try { target = (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find(t => t.url.startsWith(`http://localhost:${PORT}/`)) } catch {} }
  if (!target) throw new Error('크롬에서 게임 탭을 찾지 못함: ' + sh('dumpsys window | grep mCurrentFocus'))
  ws = new WebSocket(`ws://127.0.0.1:${CDP}/devtools/page/${target.id}`); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('연결 실패')) })
  let id = 0; const pend = new Map()
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id) } else if (d.method === 'Runtime.exceptionThrown') errs.push('예외 ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 200)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('콘솔 ' + d.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200)) }
  const send = (method, params = {}) => new Promise((r, j) => { const i = ++id, t = setTimeout(() => j(new Error(method + ' 응답 없음')), 8000); pend.set(i, d => { clearTimeout(t); d.error ? j(new Error(d.error.message)) : r(d.result) }); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (f, ...a) => { const r = await send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value }
  await send('Runtime.enable')
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(q => ({ x: q.x, y: q.y, id: q.id, radiusX: 8, radiusY: 8, force: 1 })) })
  const at = sel => ev(s => { const v = [...document.querySelectorAll(s)].filter(e => { const q = e.getBoundingClientRect(); if (q.width < 2) return false; const h = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return h && (e === h || e.contains(h)) })[0]; if (!v) return null; const q = v.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, off: v.getAttribute('aria-disabled') === 'true' } }, sel)
  const tap = async sel => { const q = await at(sel); if (!q) return false; await touch('touchStart', [{ ...q, id: 5 }]); await wait(70); await touch('touchEnd', []); return true }
  await ev(() => { window.__fr = 0; const f = () => { window.__fr++; requestAnimationFrame(f) }; f() })
  for (let i = 0; i < 40; i++) { if (await ev(() => typeof S !== 'undefined' && !document.getElementById('start').hasAttribute('inert')).catch(() => false)) break; await wait(500) }
  const size = await ev(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, portal: PORTAL.kind, sdk: !!PORTAL.sdk })); say('첫 화면', size); shot('title'); say('등급 표시', await ev(() => ({ 보임: !!document.getElementById('rating'), 나라: PORTAL.sdk?.user?.systemInfo?.countryCode || '', 시간대: Intl.DateTimeFormat().resolvedOptions().timeZone })))
  say('시작 누름', { ok: await tap('#startBtn') }); await wait(1500); shot('onboard')
  if (await at('#obGo')) { await wait(2500); say('안내 넘김', { ok: await tap('#obGo') }) }
  const read = () => ev(() => {
    const vis = e => { if (!e) return false; const s = getComputedStyle(e), q = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .15 && q.width > 1 && q.height > 1 }
    const q = hole.position, v = new THREE.Vector3(), seen = o => { v.copy(o.g ? o.g.position : o.position).project(cam); return Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && v.z < 1 }
    const objs = S.alive ? objects.filter(o => !o.eaten && seen(o)).map(o => ({ t: o.type, m: o.mass, x: o.g.position.x - q.x, z: o.g.position.z - q.z, vx: o.vx || 0, vz: o.vz || 0, e: canConsume(o) })) : []
    const core = typeof galCore !== 'undefined' && galCore.visible ? { x: galCore.position.x - q.x, z: galCore.position.z - q.z, seen: seen(galCore), lim: coreBoundary(rad(S.mass)) } : null
    const open = i => { const e = document.getElementById(i); return !!e && !e.classList.contains('off') && vis(e) }
    return { alive: S.alive, m: S.mass, form: S.formIdx, tier: S.tierIdx, en: S.energy, t: S.t, r: rad(S.mass), jets: jetsReady, choice: choiceOpen, over: open('over'), result: open('coreResult') || vis(document.getElementById('coreContinue')), objs, core }
  })
  const J = { x: size.w * .28, y: size.h * .62 }; let finger = null, extra = null
  const pts = () => [finger, extra].filter(Boolean)
  const lift = async () => { if (finger || extra) { finger = extra = null; await touch('touchEnd', []) } }
  const steer = async (dx, dz) => { const L = Math.hypot(dx, dz) || 1, q = { x: J.x + dx / L * 64, y: J.y + dz / L * 64, id: 0 }; if (!finger) { finger = { ...J, id: 0 }; await touch('touchStart', pts()) } finger = q; await touch('touchMove', pts()) }
  const skill = async (sel, ms = 70) => { const q = await at(sel); if (!q || q.off) return; extra = { ...q, id: 1 }; await touch(finger ? 'touchStart' : 'touchStart', pts()); await wait(ms); extra = null; if (finger) await touch('touchMove', pts()); else await touch('touchEnd', []); say('기술', { sel }) }
  let runs = 0, pf = -1, pt = -1, lastShot = 0, lastTap = 0, frAt = Date.now(), prev = { x: 0, z: 0 }; const fps = []
  while (Date.now() - T0 < +opt('minutes', '12') * 60000) {
    const s = await read(), now = Date.now()
    if (now - frAt > 10000) { fps.push(Math.round(await ev(() => { const v = window.__fr; window.__fr = 0; return v }) / ((now - frAt) / 1000))); frAt = now }
    if (s.form !== pf || s.tier !== pt) { say('단계', { form: s.form, tier: s.tier, t: +s.t.toFixed(1), m: +s.m.toFixed(1), 판: runs }); pf = s.form; pt = s.tier; shot(`form${s.form}-tier${s.tier}`) }
    if (s.result) { await lift(); await wait(1500); shot('result'); say('끝까지 감', { t: +s.t.toFixed(1), m: Math.round(s.m), 판: runs }); won = true; await tap('#coreContinue'); await wait(5000); shot('after'); break }
    if (s.over || !s.alive) { await lift(); await wait(2500); const o = await read(); if (o.result) continue; shot('over'); runs++; say('끝남', { 판: runs, t: +s.t.toFixed(1), m: +s.m.toFixed(1), form: s.form, tier: s.tier, 글: await ev(() => document.getElementById('over').innerText.replace(/\s+/g, ' ').slice(0, 90)) }); if (!await tap('#retryBtn')) say('다시 시작 단추 없음'); await wait(2000); continue }
    if (s.choice) { await lift(); await wait(1200); shot('choice'); const c = await ev(() => { const v = [...document.querySelectorAll('#choice button')].filter(e => e.getBoundingClientRect().width > 20); const q = v[Math.floor(Math.random() * v.length)]?.getBoundingClientRect(); return q ? { x: q.x + q.width / 2, y: q.y + q.height / 2 } : null }); if (c) { await touch('touchStart', [{ ...c, id: 5 }]); await wait(70); await touch('touchEnd', []) } await wait(500); continue }
    if (now - lastShot > 15000) { lastShot = now; shot(`t${Math.round(s.t)}-f${s.form}${s.tier}`) }
    const D = o => Math.hypot(o.x, o.z), danger = s.objs.filter(o => !o.e && (o.t === 'rival' || o.m > s.m)).map(o => ({ ...o, d: D(o) })).sort((a, b) => a.d - b.d), near = danger[0]
    const food = s.objs.filter(o => o.e).map(o => ({ ...o, d: D(o) })).filter(o => !danger.some(q => q.d < o.d + 4 && Math.hypot(q.x - o.x, q.z - o.z) < s.r * 3 + 4)).sort((a, b) => a.d / (1 + Math.sqrt(a.m / s.m) * 2) - b.d / (1 + Math.sqrt(b.m / s.m) * 2))[0]
    let dx, dz, use = null
    if (s.tier >= 3 && s.form === 2 && s.core) {
      // 퀘이사부터는 은하 중심으로 간다. 앞을 막는 큰 천체는 옆으로 비켜 가고, 붙으면 중력파와 대시로 뗀다.
      const L = D(s.core) || 1; dx = s.core.x / L; dz = s.core.z / L
      for (const q of danger.slice(0, 5)) {
        const room = s.r * 5 + 8, gap = Math.max(.5, q.d); if (gap > room) continue
        const w = (1 - gap / room) * 2.6, ux = q.x / gap, uz = q.z / gap, side = dx * uz - dz * ux > 0 ? 1 : -1
        dx += -ux * w * .7 + uz * side * w * .6; dz += -uz * w * .7 - ux * side * w * .6
      }
      if (near && near.d < s.r * 3.6 + 4 && s.en >= .5) use = '#actWave'
      else if (s.jets && s.en >= 1) use = '#actFlare'
      else if (near && near.d < s.r * 4 + 5) use = '#actDash'
    } else if (near && near.d < s.r * 7 + 6) { dx = dz = 0; for (const q of danger.slice(0, 4)) { const w = 1 / Math.max(1, q.d) ** 2; dx -= q.x * w; dz -= q.z * w } if (near.d < s.r * 3.2 + 3) use = s.en >= 1 ? '#actWave' : s.en >= .5 ? '#actDash' : null }
    else if (s.tier >= 3 && s.form === 2 && s.core) { dx = s.core.x; dz = s.core.z; if (s.jets && s.en >= 1 && Math.random() < .1) use = '#actFlare' }
    else if (food) { dx = food.x + food.vx * .3; dz = food.z + food.vz * .3; if (s.en >= 1 && Math.random() < .12) use = '#actPulse' }
    else { dx = Math.cos(now / 9000); dz = Math.sin(now / 9000) }
    if (s.core && s.tier < 3 && s.core.seen && D(s.core) < s.core.lim + s.r * 6 + 12) { dx = -s.core.x; dz = -s.core.z }
    await steer(dx, dz); if (use && now - lastTap > (use === '#actWave' ? 250 : 900)) { lastTap = now; await skill(use) }
    await wait(60)
  }
  await lift(); say('이어서', await read().then(s => ({ alive: s.alive, over: s.over, m: Math.round(s.m), t: +s.t.toFixed(1) }))); say('마침', { 끝까지: won, 판: runs + 1, 분: +((Date.now() - T0) / 60000).toFixed(1), 초당프레임: fps, 오류: [...new Set(errs)] })
} catch (e) { errs.push(e.message); say('멈춤', { 오류: e.message.slice(0, 300) }); shot('stop') } finally { fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1)); try { ws?.close() } catch {} await undo() }
process.exit(won && !errs.length ? 0 : 1)
