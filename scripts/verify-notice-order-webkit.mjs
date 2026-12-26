// 큰 안내 글이 제때, 순서대로 나오는지 — 직접 플레이하다 찾은 결함(2026-12-26)의 재발 방지.
// 블랙홀이 된 지 몇 초 뒤에 「초신성」이 뜨고, 「초대질량」 다음에 이미 지난 「중간질량」이 떴다.
// 사용: node scripts/verify-notice-order-webkit.mjs [폴더]   (기본은 저장소 루트)
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||fileURLToPath(new URL('..',import.meta.url)))
const results=[]
const ok=(n,c,x='')=>{results.push(!!c);console.log(`${c?'✓':'✗'} ${n}${x!==''?'  '+x:''}`)}
const browser=await webkit.launch()
try{
 for(const lang of ['ko','en']){
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)?r.fulfill({path:root+u.pathname}):r.abort()
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame,now=performance.now.bind(performance)
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
   window.skew=0;performance.now=()=>now()+window.skew
  })
  await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang)
  const r=await page.evaluate(()=>{
   AU.muted=true
   const a=__acc,shown=()=>{hud();return $('banner').style.opacity==='1'?$('bmain').textContent:''}
   const later=(run,wall=run)=>{S.t+=run;window.skew+=wall*1000}
   const fresh=()=>{a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);resetRunMessages()}
   const waiting=()=>MSGQ.map(m=>m.main||''),out={}
   // 1. 읽던 글이 있어도 초신성은 바로 뜬다
   fresh();banner({ko:'먼저 뜬 글',en:'EARLIER'},'',3);out.before=shown()
   a.setMass(45);a.step(.03,1);out.nova=shown();out.novaWant=L('★ SUPERNOVA')
   // 2. 몸집을 알리는 글은 가장 최근 것 하나만 기다린다
   fresh();S.formIdx=2;banner({ko:'읽는 중',en:'READING'},'',4);shown()
   S.mass=S.peak=250;checkMassMarks();updateTier();S.mass=S.peak=1300;checkMassMarks();updateTier();S.mass=S.peak=1600;checkMassMarks()
   out.sizes=waiting().filter(x=>x.startsWith('▲'));out.sizeWant=L('▲ '+TIERS[2].n)
   out.doubled=MASS_MARKS.filter(m=>TIERS.some(t=>t.n===m.n)).length
   // 3. 너무 오래 기다린 글은 버리고, 업적은 남긴다
   fresh();banner({ko:'읽는 중',en:'READING'},'',4);shown()
   banner({ko:'지난 상황',en:'STALE'},'',2);banner({ko:'업적',en:'AWARD'},'',1)
   later(4);out.stale=shown()
   fresh();banner({ko:'읽는 중',en:'READING'},'',4);shown();banner({ko:'방금 상황',en:'CURRENT'},'',2);later(2);out.current=shown()
   // 4. 기술 설명은 한 판에 한 번
   const pull=()=>{resetRunMessages();S.energy=1;S.pullT=S.pulseT=0;S.salvage=0;a.clearField();doPulse();return waiting().includes(L('◉ PULL'))}
   fresh();out.pull=[pull(),pull()];fresh();out.pull.push(pull())
   // 5. 은하 안쪽 경계를 오가도 한 번만 알린다
   const depth=near=>{resetRunMessages();hole.position.copy(galCore.position);if(!near)hole.position.x+=rad(CORE_MASS)*9;else hole.position.x+=rad(CORE_MASS)*9*.55;noteDepth();return MSGQ.length}
   fresh();out.depth=[depth(true),depth(false),depth(true)]
   // 6. 도감을 읽는 중에 새 글과 포식 경보가 같은 순간에 와도 도감이 경보 위에 남지 않는다
   fresh();pushMsg({kind:'c',type:'disk',pri:1,key:'entry'});pumpMsg(performance.now()+9000)
   out.card=[$('codex').classList.contains('on')]
   banner({ko:'새 글',en:'NEW'},'',2);S.intercept={};pumpMsg(performance.now()+9100)
   out.card.push($('codex').classList.contains('on'),MSGQ.filter(m=>m.key==='entry').length);S.intercept=null
   return out
  })
  const t=lang==='ko'?'한국어':'영어'
  ok(`${t}: 읽던 글이 있어도 초신성은 바로 뜬다`,r.before!==r.nova&&r.nova.replace(/^\W+/,'')===r.novaWant.replace(/^\W+/,''),`${r.before} 다음 ${r.nova}`)
  ok(`${t}: 몸집 글은 가장 큰 단계 하나만 기다린다`,r.sizes.length===1&&r.sizes[0]===r.sizeWant,r.sizes.join(', '))
  ok(`${t}: 질량 비교표가 성장 단계 이름을 되풀이하지 않는다`,r.doubled===0,String(r.doubled))
  ok(`${t}: 4초 묵은 글은 버리고 업적을 띄운다`,/업적|AWARD/.test(r.stale),r.stale)
  ok(`${t}: 2초 기다린 글은 그대로 띄운다`,/방금|CURRENT/.test(r.current),r.current)
  ok(`${t}: 당기기 설명은 한 판에 한 번, 새 판에서 다시`,r.pull.join()==='true,false,true',r.pull.join())
  ok(`${t}: 안쪽 경계를 오가도 한 번만 알린다`,r.depth.join()==='1,0,0',r.depth.join())
  ok(`${t}: 포식 경보가 뜨면 읽던 도감을 내리고 뒤로 돌린다`,r.card.join()==='true,false,1',r.card.join())
  ok(`${t}: 오류 없음`,errors.length===0,errors.join(' | '))
  await page.close()
 }
}finally{await browser.close()}
console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`)
process.exit(results.every(Boolean)?0:1)
