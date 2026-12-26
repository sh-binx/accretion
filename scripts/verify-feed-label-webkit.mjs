// 흡수 안내가 한 줄이고 능력 단추·키 표시·알림과 겹치지 않는지 화면 크기 스물한 가지, 두 언어로 잰다.
import { createRequire } from 'node:module'; import { existsSync } from 'node:fs';
const { webkit } = createRequire(import.meta.url)('playwright');
const R = process.cwd() + '/', b = await webkit.launch(); let bad = 0;
const sizes = [[800,450,0],[821,462,0],[907,510,0],[1024,576,0],[1280,720,0],[1366,768,0],[1920,1080,0],[2560,1440,0],[3360,1710,0],[390,844,1],[360,640,1],[540,810,1],[844,390,1],[667,375,1],[768,1024,1],[1024,768,1],[900,350,0],[640,360,0],[500,800,0],[640,340,1],[430,932,1]];
await Promise.all(['en', 'ko'].map(async lang => { for (const [w, h, touch] of sizes) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, locale: lang === 'ko' ? 'ko-KR' : 'en-US' }), p = await c.newPage();
  await p.route(/^https?:/, r => { const u = new URL(r.request().url()), f = decodeURIComponent(u.pathname.slice(1)) || 'index.html'; return u.origin === 'http://127.0.0.1:3041' && existsSync(R + f) ? r.fulfill({ path: R + f }) : r.abort(); });
  await p.addInitScript(l => { for (const [k, v] of Object.entries({ acc_runs: '24', acc_onboard: '1', acc_verbs: 'dash,wave,pull', acc_lang: l })) localStorage.setItem(k, v); }, lang);
  await p.goto('http://127.0.0.1:3041/?dev=1&lang=' + lang); await p.waitForFunction(() => window.__acc && PORTAL.loadingDone);
  const r = await p.evaluate(async lang => { begin(); hideOnboard(); S.mass = 13000; S.formIdx = 2; applyForm(2); S.t = 160; S.energy = 1; choiceSkip = true; S.invT = 1e9; NO_SPAWN = true;
    await new Promise(r => setTimeout(r, 700)); 
    const l = document.getElementById('feedlbl'), w = document.getElementById('feedwrap'); const o = w.style.opacity; 
    const long = lang === 'ko' ? '흡수 중 ×4 · 가까울수록 빠르다' : 'DEVOURING ×4 · CLOSER = FASTER';
    const T=document.body.classList.contains('touch'),compact=T&&document.body.classList.contains('low-view'),tight=T&&innerHeight>innerWidth; codexToast('tde'); await new Promise(r=>setTimeout(r,500)); l.textContent = compact ? (lang==='ko'?'가속 흡수 ×4':'Fast ×4') : tight ? (lang==='ko'?'흡수 중 ×4 · 가속':'DEVOURING ×4 · FAST') : long; w.classList.add('on');
    const box = e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(v => Math.round(v)); };
    const range = document.createRange(); range.selectNodeContents(l); const lines = new Set([...range.getClientRects()].map(q => Math.round(q.top))).size, text = box(range), W = box(w);
    const hits = []; for (const e of document.querySelectorAll('#surge button,#surge .gauge,#pauseBtn,#mute,#banner,#codex,#massbar,#combo')) { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const q = box(e); if (q[2] - q[0] && Math.min(W[2], q[2]) - Math.max(W[0], q[0]) > 2 && Math.min(W[3], q[3]) - Math.max(W[1], q[1]) > 2) hits.push((e.id || e.className || e.textContent).trim().slice(0, 14) + ' ' + q); }
    return { lines, text, W, hits, out: text[0] < 0 || text[2] > innerWidth, cls: document.body.className }; }, lang);
  const ok = r.lines === 1 && !r.hits.length && !r.out; if (!ok) bad++; console.log(ok ? '정상' : '문제', lang, `${w}x${h}`, touch ? '터치' : '키보드', ok ? '' : JSON.stringify(r)); await c.close(); } }));
await b.close(); console.log('문제', bad); process.exitCode = bad ? 1 : 0;
