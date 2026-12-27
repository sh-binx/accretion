// 소개 화면에 쓰는 플레이 컷을 찍는다. 게임 시계를 한 장씩 넘기므로 느린 기기에서도 같은 장면이 나온다.
// 장면마다 시작 질량과 둘레의 천체를 정해 두고 찍는다. 한 판을 이어 찍은 기록이 아니다.
//
//   sh scripts/package.sh                     먼저 dist/portal 을 만든다
//   node scripts/capture-stills.mjs <저장할 폴더> [--lang ko|en] [--shape phone|wide|tall] [--scene star,hunt] [--film]
//
// phone 은 휴대폰 가로(1280×720으로 저장, 화면 단추가 보인다), wide 는 PC(1920×1080), tall 은 세로(1080×1620)다.
// --film 을 붙이면 고른 한 장 대신 장면의 모든 프레임을 저장한다(영상 재료).
import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const { webkit } = createRequire(join(process.env.NODE_PATH || '.', 'x.js'))('playwright')
const BUILD = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'portal')
const [out, ...rest] = process.argv.slice(2)
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1] }
const lang = opt('lang', 'ko'), shape = opt('shape', 'phone'), film = rest.includes('--film')
if (!out || !existsSync(join(BUILD, 'index.html'))) { console.error('저장할 폴더를 적고, sh scripts/package.sh 를 먼저 실행하세요'); process.exit(2) }
const VIEW = {
  phone: { viewport: { width: 800, height: 450 }, deviceScaleFactor: 1.6, hasTouch: true, isMobile: true },
  wide: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 },
  tall: { viewport: { width: 540, height: 810 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
}[shape]
const STEP = 1000 / 30, ORIGIN = 'http://127.0.0.1:3041'

// 화면에 들어간 뒤에 실행되는 글. 먹이로 다가가고 위험에서 멀어지는 조종, 둘레에 천체를 놓는 함수
const pilot = `window.pilot=(o={})=>{const h=hole.position,m=S.mass;let best=null,bs=1e9,threat=null,td=1e9;for(const q of objects){if(q.eaten)continue;const d=Math.hypot(q.g.position.x-h.x,q.g.position.z-h.z);if(q.mass>=m*.98){if(d<td){td=d;threat=q}continue}const s=d/Math.pow(q.mass/m+.02,.35);if(s<bs){bs=s;best=q}}
let x=best?best.g.position.x-h.x:1,z=best?best.g.position.z-h.z:0;const k=rad(m);if(threat&&td<rad(threat.mass)*1.5+k*(o.fear??3)){x=h.x-threat.g.position.x;z=h.z-threat.g.position.z}
const l=Math.hypot(x,z)||1;__acc.setTarget(h.x+x/l*k*30,h.z+z/l*k*30)};
window.ring=(n,lo,hi,kinds,near=3.4,gap=.55)=>{const k=rad(S.mass);for(let i=0;i<n;i++){const a=i*2.4+.6,r=k*(near+i*gap);spawnObj(kinds[i%kinds.length],S.mass*(lo+(hi-lo)*((i*7)%n)/n),hole.position.x+Math.cos(a)*r,hole.position.z+Math.sin(a)*r)}};`
const from = (mass, form, t, score) => `${pilot}localStorage.setItem('acc_voyage','');begin();hideOnboard();S.mass=${mass};S.formIdx=${form};applyForm(${form});S.invT=0;S.t=${t};S.energy=1;S.shield=2;S.score=${score};choiceSkip=true;for(const o of objects.slice())if(o.type==='rival')releaseObj(o)`
const SCENES = {
  // 원시별이 먹이를 모아 별이 된다
  star: { frames: 100, warm: 30, stills: { 60: '01-protostar-to-star' }, setup: from(1.1, 0, 6, 120), each: i => { S.invT = 9; if (i === -29) { ring(16, .1, .45, ['asteroid', 'planet', 'comet'], 3, .45); NO_SPAWN = true } if (i === 30) ring(10, .1, .4, ['asteroid', 'planet', 'comet'], 5, .5); if (i < 40) S.mass = Math.min(S.mass, 1.4 + (i + 30) * .021); else if (S.mass < 3.02) S.mass = 3.05; pilot({ fear: 6 }) } },
  // 별이 무너져 블랙홀이 된다
  collapse: { frames: 114, warm: 40, stills: { 36: '02-collapse', 74: '03-devour' }, setup: from(30, 1, 70, 5210), each: i => { S.invT = 9; if (i === -38) { ring(16, .06, .35, ['planet', 'star', 'comet', 'planet'], 3.4, .45); NO_SPAWN = true } if (i === 14 || i === 44) ring(12, .08, .45, ['planet', 'star', 'planet'], 5, .4); if (i < 24) S.mass = Math.min(S.mass, 30 + (i + 40) * .14); else if (S.mass < 40.5) S.mass = 41; pilot({ fear: 6 }) } },
  // 여러 천체를 한꺼번에 찢어 삼킨다
  feast: { frames: 108, warm: 45, stills: { 60: '04-combo' }, setup: from(320, 2, 95, 21840), each: i => { S.invT = 9; if (i === -40) ring(14, .08, .5, ['planet', 'star', 'planet', 'comet'], 3.2, .5); pilot({ fear: 5 }) } },
  // 더 큰 블랙홀에게 쫓기다 대시로 벗어난다
  hunt: { frames: 96, warm: 25, stills: { 30: '05-escape' }, setup: from(900, 2, 120, 74210), each: i => { S.invT = 9; if (i === -25) { const k = rad(S.mass); window.big = spawnObj('rival', S.mass * 3.4, hole.position.x - k * 7.5, hole.position.z - k * 2.2); ring(7, .06, .3, ['planet', 'star'], 6, .9) } const h = hole.position, b = big.g.position, k = rad(S.mass), dx = h.x - b.x, dz = h.z - b.z, l = Math.hypot(dx, dz) || 1, turn = i > 30 ? .8 : 0; if (i < 40) { big.vx = S.vx + dx / l * k * 1.5; big.vz = S.vz + dz / l * k * 1.5 } __acc.setTarget(h.x + (dx / l - dz / l * turn) * k * 30, h.z + (dz / l + dx / l * turn) * k * 30); if (i === 38) __acc.doSurge() } },
  // 퀘이사가 되어 제트를 쏜다
  quasar: { frames: 111, warm: 50, stills: { 28: '06-jet' }, setup: from(13000, 2, 160, 381180), each: i => { S.invT = 9; if (i === -45) ring(14, .08, .5, ['star', 'planet', 'star'], 3.2, .5); pilot({ fear: 4 }); if (i === 16) { S.energy = 1; __acc.doFlare() } } },
}

mkdirSync(out, { recursive: true })
const browser = await webkit.launch(); let failed = 0
await Promise.all(opt('scene', Object.keys(SCENES).join()).split(',').map(async name => {
  const sc = SCENES[name], context = await browser.newContext({ ...VIEW, locale: lang === 'ko' ? 'ko-KR' : 'en-US' }), page = await context.newPage()
  page.setDefaultTimeout(90000); page.on('pageerror', e => { failed++; console.log(name, '오류', e.message) })
  await page.route(/^https?:/, r => { const u = new URL(r.request().url()), f = join(BUILD, decodeURIComponent(u.pathname.slice(1)) || 'index.html')
    return u.origin === ORIGIN && existsSync(f) ? r.fulfill({ path: f }) : r.abort() })
  await page.addInitScript(lang => {
    for (const [k, v] of Object.entries({ acc_runs: '24', acc_onboard: '1', acc_verbs: 'dash,wave,pull', acc_lang: lang })) localStorage.setItem(k, v)
    const V = window.__v = { on: false, t: 0, q: new Map(), id: 1e6, timers: new Map() }
    const now0 = performance.now.bind(performance), raf0 = requestAnimationFrame.bind(window), st0 = setTimeout.bind(window), ct0 = clearTimeout.bind(window), si0 = setInterval.bind(window), ci0 = clearInterval.bind(window)
    performance.now = () => V.on ? V.t : now0()
    window.requestAnimationFrame = f => V.on ? (V.q.set(++V.id, f), V.id) : raf0(t => V.on ? V.q.set(++V.id, f) : f(t))
    window.setTimeout = (f, d = 0, ...a) => V.on && typeof f === 'function' ? (V.timers.set(++V.id, { at: V.t + Math.max(1, d), f: () => f(...a) }), V.id) : st0(f, d, ...a)
    window.setInterval = (f, d = 1, ...a) => V.on ? (V.timers.set(++V.id, { at: V.t + Math.max(4, d), every: Math.max(4, d), f: () => f(...a) }), V.id) : si0(f, d, ...a)
    window.clearTimeout = i => V.timers.delete(i) || ct0(i); window.clearInterval = i => V.timers.delete(i) || ci0(i)
    V.start = () => { V.t = now0(); V.on = true }
    V.step = ms => {
      V.t += ms
      for (let guard = 0; guard < 400; guard++) { let best = null; for (const [i, x] of V.timers) if (x.at <= V.t && (!best || x.at < best[1].at)) best = [i, x]; if (!best) break; const [i, x] = best; if (x.every) x.at += x.every; else V.timers.delete(i); try { x.f() } catch (e) { console.error(e) } }
      const q = [...V.q.values()]; V.q.clear(); for (const f of q) f(V.t)
      for (const a of document.getAnimations()) { if (a.playState === 'running') a.pause(); a.__t = (a.__t ?? (Number(a.currentTime) || 0)) + ms; const end = a.effect?.getComputedTiming().endTime ?? Infinity; if (a.__t >= end) { try { a.finish() } catch { a.cancel() } } else a.currentTime = a.__t }
    }
  }, lang)
  await page.goto(`${ORIGIN}/?dev=1&lang=${lang}`); await page.waitForFunction(() => window.__acc && PORTAL.loadingDone); await page.waitForTimeout(1500)
  await page.addStyleTag({ content: '*{cursor:none!important}' })
  await page.evaluate(() => window.__v.start())
  await page.evaluate(code => { (0, eval)(code) }, sc.setup)
  const last = film ? sc.frames : Math.max(...Object.keys(sc.stills).map(Number)) + 1
  if (film) mkdirSync(join(out, name), { recursive: true })
  for (let i = -sc.warm; i < last; i++) {
    await page.evaluate(([code, i, ms]) => { (window.__f ??= {})[code] ??= (0, eval)('(' + code + ')'); window.__f[code](i); window.__v.step(ms) }, [sc.each.toString(), i, STEP])
    if (film && i >= 0) await page.screenshot({ path: join(out, name, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 96 })
    else if (sc.stills[i]) await page.screenshot({ path: join(out, sc.stills[i] + '.jpg'), type: 'jpeg', quality: 92 })
  }
  const end = await page.evaluate(() => ({ alive: S.alive, mass: +S.mass.toFixed(1) })); if (!end.alive) failed++
  console.log(name, shape, lang, JSON.stringify(end)); await context.close()
}))
await browser.close(); process.exit(failed ? 1 : 0)
