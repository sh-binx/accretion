// 원정: 옛 저장 이어받기, 규칙 적용, 별 지급이 정확히 한 번, 저장 실패·다른 창·은하 중심 결과, 화면 배치.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const base='http://127.0.0.1:3040/index.html?dev=1&lang='
const open=async(size,save,lang='ko',context)=>{
 const ctx=context||await browser.newContext({viewport:{width:size[0],height:size[1]},isMobile:true,hasTouch:true})
 const page=await ctx.newPage()
 page.failures=[]
 page.on('pageerror',e=>page.failures.push(e.message))
 page.setDefaultTimeout(4000)
 await page.route('**/*',r=>{
  const url=new URL(r.request().url())
  if(url.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(url.pathname))return r.abort()
  return r.fulfill({path:root+url.pathname})
 })
 await page.addInitScript(save=>{
  const raf=requestAnimationFrame
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  if(save&&!sessionStorage.seeded){
   sessionStorage.seeded=1
   for(const k in save)localStorage.setItem(k,save[k])
  }
 },save)
 await page.goto(base+lang)
 return page
}
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('acc_up')))
const finish=page=>page.evaluate(()=>{const before=dustBal();__acc.step(.1);__acc.gameOver();return {gain:dustBal()-before-S.dustSettlement.total,stars:voyageStars(S.voyage.i),text:$('overLog').textContent}})
try{
 // 1. 원정 이전 저장: 강화·별먼지를 지키고 첫 기록만 연다
 let page=await open([844,390],{acc_up:JSON.stringify({head:1,evap:2}),acc_dust:'77'})
 await page.tap('#startVoyage')
 assert.deepEqual(await page.evaluate(()=>[voySel,VOYAGES.map(v=>+voyageOpen(v.i)).join(''),$('voyPlay').disabled,$('voyTotal').textContent]),[0,'10000000',false,'0/24'])
 await page.tap('.voyStop[data-voy="4"]')
 assert.deepEqual(await page.evaluate(()=>[$('voyPlay').disabled,$('voyLog').textContent.includes(VOYAGES[4].log[0])]),[true,false])
 for(const key of ['ArrowLeft','ArrowLeft','ArrowUp','ArrowUp','ArrowUp'])await page.keyboard.press(key)
 assert.deepEqual(await page.evaluate(()=>[voySel,document.activeElement.dataset.voy]),[0,'0'])
 await page.keyboard.press('Escape')
 assert.equal(await page.evaluate(()=>document.activeElement.id),'startVoyage')
 // 2. 첫 원정: 별 둘 → 25, 다시 해서 셋 → 25, 또 해도 0
 await page.tap('#startVoyage');await page.tap('#voyPlay')
 assert.deepEqual(await page.evaluate(()=>{__acc.hideOnboard();__acc.step(.05);hud();return [S.modFeats,S.modFeat,$('voyRow').hidden]}),[2,'nebula',false])
 await page.evaluate(()=>{__acc.hideOnboard();S.peak=VOYAGES[0].goal[1]})
 let r=await finish(page)
 assert.deepEqual([r.gain,r.stars],[25,2]);assert(r.text.includes('꺼진 자리를 지도에')&&!r.text.includes('손님별이 꺼졌다'),r.text)
 let data=await saved(page)
 assert.deepEqual([data.head,data.evap,data._log],[1,2,3])
 await page.waitForTimeout(700)
 await page.tap('#retryBtn')
 assert.equal(await page.evaluate(()=>S.voyage&&S.voyage.i),0)
 r=await finish(page);assert.deepEqual([r.gain,r.stars],[0,2])
 await page.waitForTimeout(700);await page.tap('#retryBtn')
 await page.evaluate(()=>{S.peak=VOYAGES[0].goal[2]})
 r=await finish(page);assert.deepEqual([r.gain,r.stars],[25,3])
 await page.waitForTimeout(700);await page.tap('#retryBtn')
 await page.evaluate(()=>{S.peak=VOYAGES[0].goal[2]*2})
 r=await finish(page);assert.deepEqual([r.gain,r.stars],[0,3])
 data=await saved(page);assert.equal(data._logBest[0],await page.evaluate(()=>VOYAGES[0].goal[2]*2))
 // 3. 결과 → 다음 원정, 처음 화면 → 일반 비행에는 규칙이 남지 않는다
 await page.waitForTimeout(700)
 await page.tap('#overVoyage');assert.equal(await page.evaluate(()=>voySel),1)
 await page.tap('#voyClose');await page.tap('#overMenu')
 assert.deepEqual(await page.evaluate(()=>[S.voyage,$('over').classList.contains('off'),$('start').classList.contains('off')]),[null,true,false])
 await page.tap('#startBtn')
 assert.deepEqual(await page.evaluate(()=>{hud();return [S.voyage,S.modFeats,S.modEvent,S.modCompact,$('voyRow').hidden]}),[null,1,'',.16,true])
 await page.evaluate(()=>{__acc.step(.1);__acc.gameOver()})
 // 자유 비행 뒤에는 아직 답하지 못한 다음 기록이 보이고, 일일 도전 뒤에는 자리를 비운다
 assert.deepEqual(await page.evaluate(()=>[$('overLog').textContent.includes(VOYAGES[1].log[0]),$('retryGoal').hidden]),[true,false])
 await page.evaluate(()=>{__acc.startDaily();__acc.hideOnboard();__acc.step(.1);__acc.gameOver()})
 assert.deepEqual(await page.evaluate(()=>[$('overLog').hidden,$('retryGoal').hidden]),[true,false])
 await page.evaluate(()=>{S.daily=null;begin()})
 assert.deepEqual(await page.evaluate(()=>{const lines=VOYAGES.flatMap(v=>[...v.seen,v.log]);return [lines.length,lines.every(l=>l.length===2&&l[0]&&l[1]),new Set(lines.map(l=>l[0])).size]}),[32,true,32])
 // 4. 규칙과 별 조건 여덟 곳
 for(const v of await page.evaluate(()=>VOYAGES.map(v=>[v.i,v.goal]))){
  const got=await page.evaluate(([i,goal])=>{
   beginVoyage(i)
   const key={mass:'peak',core:'peak',combo:'comboMax',time:'t',graze:'nmCount',worm:'wormCount',merge:'mergeCount',apex:'apexKills'}
   const marks=[]
   for(let n=0;n<3;n++){
    const stat=[].concat(VOYAGES[i].stat),k=key[stat[n]||stat[0]]
    if(goal[n]){S[k]=goal[n]-1;voyageTick();marks.push(S.voyMarks);S[k]=goal[n]}else{voyageTick();marks.push(S.voyMarks);coreEaten=true}
    voyageTick();marks.push(S.voyMarks)
   }
   return marks
  },v)
  assert.deepEqual(got,[0,1,1,2,2,3],'원정 '+(v[0]+1))
 }
 assert.deepEqual(page.failures,[]);await page.context().close()

 // 이미 딴 별은 다시 목표로 내세우지 않는다. 셋을 다 모은 기록은 첫 별부터 다시 보여 준다
 page=await open([844,390],{acc_up:JSON.stringify({_dust:0,_log:0b011111,_logBest:[]})})
 r=await page.evaluate(()=>{
  const read=i=>{beginVoyage(i);__acc.hideOnboard();hud();return $('voyVal').textContent}
  const second=read(1);S.comboMax=20;voyageTick();hud()
  return [second,$('voyVal').textContent,S.voyMarks,read(0),read(2)]
 })
 assert.deepEqual(r,['✦✦ 0/130','✦✦ 20/130',1,' 1.2/100',' 0/45'])
 await page.context().close()

 // 5. 은하 중심 결과에서 지급하고, 이어서 비행한 뒤 다시 주지 않는다
 page=await open([844,390],{acc_up:JSON.stringify({_dust:0,_log:0b001001001001001001001,_logBest:[]})})
 r=await page.evaluate(()=>{
  beginVoyage(7);__acc.hideOnboard();S.peak=5e6;coreEaten=true;S.voyMarks=0
  const a=settleVoyage(),b=settleVoyage(),dust=dustBal()
  __acc.step(.1);__acc.gameOver()
  return [a.dust,b.dust,dust,dustBal()-S.dustSettlement.total,voyageStars(7)]
 })
 assert.deepEqual(r,[50,0,50,50,3])
 assert(await page.evaluate(()=>!!document.querySelector('#coreResult #coreLog')))
 await page.context().close()

 // 6. 망가진 값은 별로 치지 않고, 다른 보관 값은 지킨다
 for(const [log,best,stars] of [[-1,'x',0],[1.5,[null,'9'],0],['7',{},0],[1e300,[],0],[2**30+1,[5],1]]){
  page=await open([844,390],{acc_up:JSON.stringify({head:2,_dust:44,_log:log,_logBest:best,_future:'보존'})})
  assert.equal(await page.evaluate(()=>voyageTotal()),stars)
  await page.evaluate(()=>{beginVoyage(0);S.comboMax=0;S.peak=VOYAGES[0].goal[0]})
  await finish(page);data=await saved(page)
  assert.deepEqual([data.head,data._future,data._log&7,data._logBest.length],[2,'보존',1,8]);assert(data._dust>=44+(stars?0:10))
  assert.deepEqual(page.failures,[]);await page.context().close()
 }

 // 7. 저장 실패 뒤 다시 저장, 다른 창에서 얻은 별과 합치기
 const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const a=await open([844,390],{acc_up:JSON.stringify({_dust:10,_log:1})},'ko',ctx),b=await open([844,390],null,'ko',ctx)
 await a.evaluate(()=>{beginVoyage(0);S.peak=VOYAGES[0].goal[1]})
 await b.evaluate(()=>{beginVoyage(1);S.comboMax=VOYAGES[1].goal[0]})
 await b.evaluate(()=>{const real=Storage.prototype.setItem;window.fixDisk=()=>{Storage.prototype.setItem=real};Storage.prototype.setItem=()=>{throw new DOMException('가득 참','QuotaExceededError')}})
 await finish(b)
 assert.equal((await saved(a))._log,1)
 await finish(a);assert.equal((await saved(a))._log,3)
 const owed=await b.evaluate(()=>{fixDisk();const n=unsavedGains.length;storeGains();return [n>0,unsavedGains.length]})
 assert.deepEqual(owed,[true,0])
 data=await saved(b);assert.equal(data._log,0b1011)
 // 하루 첫 판 보너스는 두 창이 함께 받아도 한 번만 남는다
 const runs=await Promise.all([a,b].map(p=>p.evaluate(()=>S.dustSettlement)))
 assert.equal(data._dust,10+15+10+runs[0].total+runs[1].total-runs[1].daily,JSON.stringify(runs))
 await ctx.close()

 // 8. 배치: 표식 겹침·잘림·작은 글자·작은 단추 없음
 const problems=[]
 for(const lang of ['ko','en'])for(const size of [[320,568],[375,667],[430,932],[568,320],[667,375],[821,462],[844,390],[907,510],[1024,768],[1440,900]]){
  page=await open(size,{acc_up:JSON.stringify({_dust:120,_log:0b111111111111111111111111,_logBest:[812,41,133,21,9,12,2,4.4e6]})},lang)
  for(const voy of [3,6,7]){
   await page.evaluate(i=>openVoyage($('startVoyage'),i),voy)
   const found=await page.evaluate(()=>{
    const bad=[],box=$('voyage'),inside=r=>r.left>=-.5&&r.right<=innerWidth+.5&&r.top>=-.5&&r.bottom<=innerHeight+.5
    const stops=[...document.querySelectorAll('.voyStop')].map(e=>e.getBoundingClientRect())
    stops.forEach((p,i)=>{
     if(!inside(p))bad.push('표식 밖 '+(i+1))
     stops.slice(i+1).forEach((q,j)=>{if(Math.hypot(p.x-q.x,p.y-q.y)<32)bad.push('표식 겹침 '+(i+1)+'-'+(i+j+2)+' '+Math.round(Math.hypot(p.x-q.x,p.y-q.y)))})
    })
    const panel=$('voyPanel'),go=$('voyGo').getBoundingClientRect(),pr=panel.getBoundingClientRect()
    if(pr.bottom>go.top+.5)bad.push('본문과 단추 겹침')
    const rule=$('voyGoals').children[0].getBoundingClientRect()
    if(rule.bottom>pr.bottom+.5)bad.push('첫 목표가 가려짐')
    for(const e of box.querySelectorAll('header *,#voyPanel *,#voyGo *')){
     if(!e.getClientRects().length||!e.textContent.trim())continue
     const size=parseFloat(getComputedStyle(e).fontSize)
     if(size<11)bad.push('작은 글자 '+(e.id||e.tagName)+' '+size)
     if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')bad.push('가로 넘침 '+(e.id||e.tagName))
    }
    for(const e of box.querySelectorAll('button')){const r=e.getBoundingClientRect();if(r.height<44||r.width<44||!inside(r))bad.push('단추 '+(e.id||e.dataset.voy)+' '+Math.round(r.width)+'×'+Math.round(r.height))}
    return bad
   })
   if(found.length)problems.push([lang,...size,voy+1,...found].join(' '))
   await page.evaluate(()=>leaveMenu('voyage'))
  }
  assert.deepEqual(page.failures,[]);await page.context().close()
 }
 assert.deepEqual(problems,[])
 console.log('원정 확인 통과: 이어받기·규칙·별 조건·지급 한 번·은하 중심·비정상 값·저장 실패·다른 창·배치 60')
}finally{await browser.close()}
