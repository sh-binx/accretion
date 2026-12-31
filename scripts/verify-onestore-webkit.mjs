// 원스토어 앱 연결부 — 실제 공식 SDK(v1.2.0)를 불러오고 앱 쪽만 흉내 내 순서와 멈춤, 뒤로 가기, 광고를 확인한다.
// 실제 앱의 화면과 광고는 여기서 확인할 수 없다. 테스트 ID를 등록한 휴대폰에서 따로 본다.
// 사용: node scripts/verify-onestore-webkit.mjs
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'; import path from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const ROOT=fileURLToPath(new URL('..',import.meta.url))
const HOST='https://game.onestore.net/play',BASE='https://undefined-labs.dev/onestore/grow-dark/',GAME=BASE+'index.html'
// 홈페이지 next.config.ts 가 이 주소에 붙이는 정책과 같아야 한다
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline' https://h5sdk.onestore.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors https://*.onestore.co.kr https://*.onestore.net"
const results=[],errors=[]
const ok=(n,c,x='')=>{results.push(!!c);console.log(`${c?'✓':'✗'} ${n}${x!==''?'  '+x:''}`)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const browser=await webkit.launch()
async function session({config={},unit='',ready=true,address=HOST,size={width:844,height:390},touch=true,store={},locale='en-US',sdk=true,open=true}={}){
 const ctx=await browser.newContext({viewport:size,hasTouch:touch,isMobile:touch,locale}),asked=[]
 await ctx.addInitScript(store=>{for(const k in store)localStorage.setItem(k,store[k])},store)
 await ctx.route(/^https?:/,route=>{
  const u=new URL(route.request().url());asked.push(u.href)
  if(u.hostname==='h5sdk.onestore.net')return sdk?route.continue():route.abort()
  if(u.href===HOST)return route.fulfill({contentType:'text/html',body:`<!doctype html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><script>
   const config=${JSON.stringify({playerId:'p1',locale:'ko-KR',ringerSilent:false,safeArea:{top:24,right:0,bottom:16,left:0},...config})},ready=${JSON.stringify(ready)}
   window.log=[];let game
   const post=msg=>game.postMessage({ch:'onestore-h5',v:1,msg},'https://undefined-labs.dev')
   window.fire=(event,data={})=>post({event,data})
   window.adEnd=null
   addEventListener('message',e=>{const d=e.data;if(d?.ch!=='onestore-h5')return
    if(d.type==='hello'){game=e.source;game.postMessage({ch:'onestore-h5',v:1,type:'handshake'},e.origin);return}
    const m=d.msg;log.push({a:m.action,p:m.params});if(!m.requestId)return
    const answer=data=>post({requestId:m.requestId,success:true,data})
    if(m.action==='core.getConfig')answer(config)
    else if(m.action==='ads.isInterstitialReady'){if(ready!=='silent')answer({ready,isReady:ready})}
    else if(m.action==='ads.showInterstitial')window.adEnd=()=>answer({adStatus:'completed',status:'completed'})
    else answer({})})
  </script><iframe src="${GAME}" allow="autoplay"></iframe>`})
  const dir=u.href.startsWith(BASE)?BASE:'https://undefined-labs.dev/games/grow-dark/'
  if(!u.href.startsWith(dir))return route.abort()
  const name=u.pathname.slice(new URL(dir).pathname.length)||'index.html',file=path.join(ROOT,name)
  if(!fs.existsSync(file))return route.abort()
  if(name==='onestore.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(file,'utf8').replace("AD_UNIT=''",`AD_UNIT='${unit}'`)})
  return route.fulfill({path:file,headers:name==='index.html'&&dir===BASE?{'content-type':'text/html','content-security-policy':CSP}:undefined})
 })
 const page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(address)
 const frame=address===HOST?await (await page.waitForSelector('iframe')).contentFrame():page.mainFrame()
 await frame.waitForFunction(()=>typeof PORTAL!=='undefined'&&PORTAL.loadingDone&&!document.getElementById('start').hasAttribute('inert'),null,{timeout:30000})
 if(open&&address===HOST)await frame.waitForFunction(()=>!document.getElementById('appOnly'),null,{timeout:15000})
 if(!open)await frame.waitForFunction(()=>document.querySelector('#appOnly p'),null,{timeout:15000})
 await sleep(700)
 return {ctx,page,frame,asked,log:()=>page.evaluate(()=>log),fire:(e,d)=>page.evaluate(([e,d])=>fire(e,d),[e,d])}
}
const play=async s=>{await s.frame.evaluate(()=>{$('startBtn').click()});await sleep(200);await s.frame.evaluate(()=>{hideOnboard();PAUSE.intro=false;syncPause()});await sleep(500)}
const state=s=>s.frame.evaluate(()=>({t:S.t,alive:S.alive,on:PAUSE.on,manual:PAUSE.manual,portal:PAUSE.portal,muted:AU.muted,lang:LANG,ac:AU.ac?.state,kind:PORTAL.kind}))
const gate=s=>s.frame.evaluate(()=>{const g=document.getElementById('appOnly');return{modal:!!g?.matches(':modal'),text:g?.innerText||'',button:!!g?.querySelector('button'),fits:!!g&&g.scrollHeight<=innerHeight+1&&g.scrollWidth<=innerWidth+1}})
const count=async(s,a)=>(await s.log()).filter(x=>x.a===a).length
try{
 const again=async s=>{await s.frame.evaluate(()=>{gameOver('evap')});await sleep(1500);await s.frame.evaluate(()=>$('retryBtn').click())}
 // 묶음마다 창이 따로라 셋씩 함께 돌린다
 const jobs=[
 ...[[914,412],[780,360],[768,676]].map(([width,height])=>async()=>{
  // 앱의 손잡이 자리(오른쪽 38, 위 17~57)를 점수와 닫기 단추가 비켜 간다
  const s=await session({size:{width,height}}),under=ids=>s.frame.evaluate(ids=>ids.filter(id=>{const q=$(id).getBoundingClientRect();return !q.width||q.right>innerWidth-38&&q.top<57&&q.bottom>17||q.left<0}),ids)
  const shut=[]
  for(const [menu,close] of [['upScreen','upClose'],['originScreen','oriClose'],['taskScreen','taskClose'],['voyage','voyClose'],['codexScreen','codexClose']]){
   await s.frame.evaluate(m=>{$(m).showModal();$(m).classList.remove('off')},menu);await sleep(120);shut.push(...await under([close]));await s.frame.evaluate(m=>$(m).close(),menu);await sleep(60)
  }
  await play(s);shut.push(...await under(['right','sval','tval','pval']))
  const clear=await s.frame.evaluate(()=>{const a=$('right').getBoundingClientRect(),b=$('massbar').getBoundingClientRect();return a.left>=b.right||a.top>=b.bottom||a.bottom<=b.top})
  ok(`앱의 손잡이가 점수와 닫기 단추를 가리지 않는다 ${width}×${height}`,!shut.length&&clear,shut.join(' ')+(clear?'':' 막대와 겹침'))
  await s.ctx.close()
 }),
 async()=>{
 {const s=await session({config:{ringerSilent:true}}),log=(await s.log()).map(x=>x.a),b=await state(s)
  ok('초기화를 먼저 하고 로딩을 알린 뒤 한 번만 시작한다',log[0]==='core.getConfig'&&log.indexOf('core.loadingProgress')<log.indexOf('core.ready')&&log.filter(x=>x==='core.ready').length===1,log.filter(x=>x!=='analytics.report').join(' '))
  ok('앱 언어를 따른다(단말 한국어)',b.lang==='ko',b.lang)
  ok('무음 모드면 소리를 끄고 시작한다',b.muted===true)
  const look=await s.frame.evaluate(()=>({top:getComputedStyle($('pauseBtn')).top,safe:getComputedStyle(document.documentElement).getPropertyValue('--safe-top'),tally:!!$('tally'),full:screenModes.every(x=>x.hidden)}))
  ok('시스템 표시줄만큼 화면을 안으로 들인다',/24px/.test(look.safe),look.safe)
  ok('이용 집계와 전체 화면 단추를 넣지 않는다',!look.tally&&look.full&&!s.asked.some(x=>/play-stats/.test(x)))
  ok('광고 지면이 없으면 광고를 부르지 않는다',!log.some(x=>x.startsWith('ads.')))
  await s.fire('lifecycle.backPressed',{seq:1});await sleep(120)
  ok('첫 화면의 뒤로 가기는 앱에 맡긴다',(await s.log()).findLast(x=>x.a==='core.backConsumed').p.consumed===false)
  await s.frame.evaluate(()=>{openCodex($('startBtn'))});await s.fire('lifecycle.backPressed',{seq:2});await sleep(150)
  ok('열린 창은 뒤로 가기로 닫힌다',(await s.log()).findLast(x=>x.a==='core.backConsumed').p.consumed===true&&await s.frame.evaluate(()=>!$('codexScreen').open))
  await play(s);const a=await state(s);await sleep(400);const c=await state(s)
  ok('앱 안에서는 덮개가 걷힌다',!(await gate(s)).modal)
  ok('판이 시작된다',a.alive&&!a.on&&c.t>a.t,`${a.t.toFixed(1)}초에서 ${c.t.toFixed(1)}초`)
  await s.fire('lifecycle.pause',{reason:'background'});await sleep(150);const d=await state(s);await sleep(500);const e=await state(s)
  ok('앱이 멈추라고 하면 판과 소리가 멈춘다',d.on&&d.portal&&e.t===d.t&&e.ac!=='running',`${e.ac}`)
  await s.fire('lifecycle.resume',{ringerSilent:false});await sleep(300);const f=await state(s)
  ok('돌아오면 이어하기를 기다린다',!f.portal&&f.manual&&f.t===d.t)
  ok('무음이 풀리면 앱이 끈 소리를 되돌린다',f.muted===false)
  await s.frame.evaluate(()=>$('resumeBtn').click());await sleep(400);const g=await state(s)
  ok('이어하기로 판이 이어진다',!g.on&&g.t>f.t)
  await s.fire('lifecycle.backPressed',{seq:3});await sleep(150);const h=await state(s)
  ok('플레이 중 뒤로 가기는 판을 멈춘다',h.manual&&(await s.log()).findLast(x=>x.a==='core.backConsumed').p.consumed===true)
  await s.fire('lifecycle.backPressed',{seq:4});await sleep(150)
  ok('멈춘 화면에서 한 번 더 누르면 앱의 종료 확인으로 간다',(await s.log()).findLast(x=>x.a==='core.backConsumed').p.consumed===false)
  await s.frame.evaluate(()=>$('resumeBtn').click());await sleep(100);await s.fire('lifecycle.destroy');await sleep(200)
  ok('앱이 닫을 때 판을 멈춘다',(await state(s)).on)
  await s.ctx.close()}},
 async()=>{
 {const s=await session({config:{userLanguage:'en'}});ok('원스토어 글로벌 앱의 표시 언어가 단말 언어보다 먼저다',(await state(s)).lang==='en');await s.ctx.close()}},
 async()=>{
 {const s=await session({store:{acc_lang:'en'}});ok('사용자가 고른 언어를 바꾸지 않는다',(await state(s)).lang==='en');await s.ctx.close()}},
 async()=>{
 {const s=await session({unit:'TEST_UNIT'})
  ok('시작한 뒤 광고를 미리 받아 둔다',await count(s,'ads.loadInterstitial')===1)
  await play(s);await again(s);await sleep(500);const a=await state(s)
  ok('받아 둔 광고가 있으면 다시 시작할 때 띄우고 멈춘다',await count(s,'ads.showInterstitial')===1&&a.portal&&!a.alive)
  await s.page.evaluate(()=>adEnd());await sleep(600);const b=await state(s)
  ok('광고가 끝나면 바로 다음 판이 시작된다',b.alive&&!b.portal&&!b.manual&&!await s.frame.evaluate(()=>document.body.classList.contains('adbreak')))
  ok('다음 광고를 미리 받는다',await count(s,'ads.loadInterstitial')===2)
  await again(s);await sleep(500)
  ok('2분 안에는 다시 띄우지 않는다',await count(s,'ads.showInterstitial')===1&&(await state(s)).alive)
  await s.ctx.close()}},
 async()=>{
 for(const [ready,name] of [[false,'받아 둔 광고가 없으면'],['silent','앱이 답하지 않으면 1.2초 뒤']]){
  const s=await session({unit:'TEST_UNIT',ready});await play(s);await again(s);await sleep(1700)
  ok(`${name} 광고 없이 다음 판으로 간다`,(await state(s)).alive&&await count(s,'ads.showInterstitial')===0);await s.ctx.close()}},
 async()=>{
 for(const [locale,title,body] of [['ko-KR','원스토어 앱에서 플레이해 주세요','실행하면'],['en-US','Play in the ONE store app','start playing']]){
  const s=await session({address:GAME,locale,open:false}),g=await gate(s)
  ok(`앱 밖에서 주소를 열면 게임 대신 안내가 뜬다(${locale})`,g.modal&&g.text.includes(title)&&g.text.includes(body)&&!g.button&&g.fits,g.text)
  await s.page.touchscreen.tap(422,195);await s.page.keyboard.press('Escape');await s.page.keyboard.press('Escape');await s.page.keyboard.press('Enter');await s.page.keyboard.press('Space');await sleep(600)
  const a=await state(s);ok('누르거나 글쇠를 쳐도 판이 시작되지 않는다',!(a.alive&&a.t>0)&&a.portal&&a.on&&(await gate(s)).modal,JSON.stringify(a)+(await gate(s)).modal)
  await s.ctx.close()}},
 async()=>{
 {const s=await session({address:GAME,sdk:false,locale:'ko-KR',open:false}),g=await gate(s)
  ok('연결 파일을 받지 못하면 다시 열기를 보여 준다',g.modal&&g.text.includes('열지 못했습니다')&&g.button&&g.fits,g.text);await s.ctx.close()}},
 async()=>{
 {const s=await session({address:'https://undefined-labs.dev/games/grow-dark/index.html'})
  ok('웹 공개판은 원스토어 파일을 부르지 않는다',!s.asked.some(x=>/onestore/.test(x))&&(await state(s)).kind==='local'&&await s.frame.evaluate(()=>!!$('tally')||navigator.webdriver));await s.ctx.close()}},
 ]
 await Promise.all(Array.from({length:3},async()=>{while(jobs.length)await jobs.shift()()}))
 const real=errors.filter(x=>!/ERR_|Failed to load resource/.test(x))
 ok('오류 없음',real.length===0,real.slice(0,4).join(' | '))
}finally{await browser.close()}
console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`)
process.exit(results.every(Boolean)?0:1)
