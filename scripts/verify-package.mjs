// 제출 zip 스모크 — 임시 폴더에 풀고, 3040–3044 중 빈 포트로 띄워, 실제 부팅·플레이를 확인한다.
// 계약: zip 루트에 index.html · 404 0건 · 콘솔 에러 0건 · 외부 요청 0건 · 치트 훅 없음 · Pages 메타 없음.
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'module'
import { execFileSync, spawn, spawnSync } from 'child_process'
import fs from 'fs'; import os from 'os'; import path from 'path'
const require = createRequire(import.meta.url)
const { webkit } = require('playwright')
const ZIP = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../dist/accretion-submission.zip')
const results = []
const ok = (n,c,x='') => { results.push([c,n,x]); console.log(`${c?'✓':'✗'} ${n}${x?'  '+x:''}`) }
const sleep = ms => new Promise(r=>setTimeout(r,ms))
// serve.sh 와 같은 판정(lsof LISTEN) — bind 시험은 *:포트 로 떠 있는 서버를 못 본다(macOS 실측: 3040 점유 중에도 127.0.0.1 bind 성공)
const free = async p => { try { execFileSync('lsof', ['-iTCP:'+p, '-sTCP:LISTEN', '-t'], { stdio:'pipe' }); return false } catch { return true } }

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acc-zip-'))
let srv = null, browser = null
try {
  ok('zip exists', fs.existsSync(ZIP), ZIP)
  const list = execFileSync('unzip', ['-Z1', ZIP]).toString().trim().split('\n')
  ok('zip root holds index.html + three.min.js + sound.mp3, no folders', ['index.html','three.min.js','sound.mp3'].every(f=>list.includes(f)) && list.every(f=>!f.includes('/')), list.join(', '))
  execFileSync('unzip', ['-q', ZIP, '-d', dir])
  const html = fs.readFileSync(path.join(dir,'index.html'),'utf8')
  const notices = html.match(/<script id="third-party-notices" type="text\/plain">([\s\S]*?)<\/script>/)?.[1] || ''
  // dd2cd09에서 검토한 고지 전체와 대조한다. 글꼴·렌더러 변경 시 고지를 재검토한다.
  const digest = createHash('sha256').update(notices.replaceAll('\r\n','\n')).digest('hex')
  const noticesMatch = digest === '8f2294b2b4271ce18c36f237b558de3692fa2e720dbb1f6bafda8bea024c54be'
  ok('ZIP에 Three.js와 세 글꼴의 고지 전문 포함', noticesMatch)
  const checker = fileURLToPath(new URL('./hangul.py', import.meta.url))
  if (!noticesMatch) throw Error('고지 전문 변경. 검토한 원문과 대조 필요')
  ok('고지 전문 밖의 글자는 모두 ASCII 표기', !/[^\x00-\x7f]/.test(html.replace(notices, '')))
  // 글꼴 검사는 한글을 찾아 대조하므로 \\u 표기를 글자로 되돌린 사본으로 한다
  const readable = path.join(dir, '..', path.basename(dir)+'-readable.html')
  fs.writeFileSync(readable, html.replace(/\\u(3[0-9a-f]{3}|[a-d][0-9a-f]{3})/g, (all, h) => { const c = String.fromCharCode(parseInt(h, 16)); return /[가-힣ㄱ-ㅣ]/.test(c) ? c : all }))
  const fonts = spawnSync('uv', ['run', checker, '--html', readable], {encoding:'utf8'})
  fs.rmSync(readable)
  if (fonts.error) throw fonts.error
  ok('ZIP에 실제 쓰인 한글의 본문·제목 글리프 포함', fonts.status === 0, fonts.stdout.trim().replaceAll('\n', ', '))
  if (fonts.status !== 0) throw Error(fonts.stderr)
  ok('portal build has no GitHub Pages meta (canonical/og/twitter)', !/rel="canonical"|property="og:|name="twitter:/.test(html))
  ok('portal build has no home-screen assets or install metadata', !/data-web-app|rel="manifest"|apple-touch-icon|apple-mobile-web-app/.test(html.split("</head>")[0]))
  ok('only relative asset paths', /<script src="three\.min\.js">/.test(html) && !/src="\/|src="https?:\/\/[^"]*three/.test(html))
  let port = 0; for (let p=3040;p<=3044;p++) if (await free(p)) { port=p; break }   // 점유된 포트는 건드리지 않는다
  ok('found a free port in 3040–3044', port>0, String(port))
  srv = spawn('python3', ['-m','http.server',String(port),'--bind','127.0.0.1','--directory',dir], { stdio:'ignore' })
  for (let i=0;i<40 && await free(port);i++) await sleep(100)

  browser = await webkit.launch()
  const page = await browser.newPage({ viewport:{ width:1280, height:720 } })
  const errors=[], bad=[], ext=[]
  page.on('pageerror', e => errors.push('PAGEERR: '+e.message))
  page.on('console', m => { if (m.type()==='error') errors.push('CONSOLE: '+m.text()) })
  page.on('response', r => { if (r.status()>=400) bad.push(r.status()+' '+r.url()) })
  page.on('request', r => { const u=r.url(); if (!u.startsWith(`http://localhost:${port}/`) && !/^(data|blob):/.test(u)) ext.push(u) })
  const t0 = Date.now()
  await page.goto(`http://localhost:${port}/`, { waitUntil:'load', timeout:30000 })
  await page.waitForSelector('#startBtn', { state:'visible', timeout:15000 })
  ok('boots to the title screen', true, `${Date.now()-t0} ms`)
  await page.click('#startBtn'); await sleep(600)
  await page.keyboard.press('KeyD')
  for (let i=0;i<20;i++){ const k=['KeyW','KeyD','KeyS','KeyA'][i%4]; await page.keyboard.down(k); await sleep(150); await page.keyboard.up(k) }
  ok('run in progress (HUD live)', await page.evaluate(() => document.body.classList.contains('playing')))
  ok('구운 소리를 받아 배경과 효과음에 쓴다', await page.waitForFunction(() => AU.tape && AU.bed, null, { timeout:8000 }).then(() => true, () => false))
  ok('no cheat hooks in the shipped build', await page.evaluate(() => typeof window.__acc==='undefined'))
  // 실제 배포 호스트에 접속하지 않고 ZIP의 파일만 응답한다.
  const publicPage = await browser.newPage()
  publicPage.on('pageerror', e => errors.push(e.message))
  publicPage.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await publicPage.route(/^https?:/, route => {
    const u = new URL(route.request().url())
    const file = u.pathname.replace('/accretion/', '') || 'index.html'
    if (u.origin !== 'https://sh-binx.github.io' || !['index.html','three.min.js','sound.mp3'].includes(file)) {
      ext.push(u.href)
      return route.abort()
    }
    return route.fulfill({ path: path.join(dir,file) })
  })
  await publicPage.goto('https://sh-binx.github.io/accretion/?dev=1')
  await publicPage.click('#startBtn', {timeout: 10000})
  await publicPage.waitForSelector('body.playing')
  ok('배포 주소에 dev=1을 붙여도 조작 훅 없음', await publicPage.evaluate(() => !('__acc' in window)))
  ok('한국어 회피·피격·복귀 안내의 본문과 제목 글꼴 로드', await publicPage.evaluate(async () => {
    const faces = await Promise.all(['AccKo','AccKoD'].map(f=>document.fonts.load('900 16px '+f,'납니다 멈춤 멈춥니다 있습니다 홈')))
    return faces.every(fonts=>fonts.length===1 && fonts[0].status==='loaded')
  }))
  ok('0 × 404 / HTTP errors', bad.length===0, bad.slice(0,3).join(' | '))
  ok('0 console errors', errors.length===0, errors.slice(0,3).join(' | '))
  ok('0 external requests', ext.length===0, ext.slice(0,3).join(' | '))
} catch (e) { console.error('FATAL', e); results.push([false,'fatal',String(e)]) }
finally {
  if (browser) await browser.close()
  if (srv) srv.kill()
  fs.rmSync(dir, { recursive:true, force:true })
}
const passed = results.filter(r=>r[0]).length
console.log(`\n${passed}/${results.length} passed`)
process.exit(passed===results.length ? 0 : 1)
