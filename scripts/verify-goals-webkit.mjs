// 할 거리: 출발 별 여섯의 성격, 관측 임무의 정산과 승급, 별먼지로 사고 넘기기, 예전·망가진 저장, 두 창, 업적.
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const R=resolve(process.argv[2]||'dist/portal')+'/'
const b=await webkit.launch()
const open=async(up={},extra={},lang='ko')=>{const p=await(await b.newContext({viewport:{width:844,height:390}})).newPage();p.setDefaultTimeout(8000);p.bad=[];p.on('pageerror',e=>p.bad.push(e.message))
 await p.route(/^https?:/,r=>{const n=new URL(r.request().url()).pathname.slice(1)||'index.html';return existsSync(R+n)?r.fulfill({path:R+n}):r.abort()})
 await p.addInitScript(([s,l])=>{const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);if(!sessionStorage.x){sessionStorage.x=1;for(const k in s)localStorage.setItem(k,s[k]);localStorage.setItem('acc_lang',l)}},[{acc_onboard:'1',acc_runs:'9',acc_verbs:'dash,pull,wave',acc_up:JSON.stringify(up),...extra},lang])
 await p.goto('http://127.0.0.1:3041/?dev=1');await p.waitForFunction(()=>window.__acc);return p}
const FULL={_dust:900,_log:0xffffff,_logBest:[],_req:{rank:9,prog:[0,0,0],ok:0},_own:['runaway']},ACHS={acc_ach:'ignite,collapse,apex1,apex3,live90,m100,m1000,m10000,graze20,combo30,worm3,surge10,rem3,nebula'}
const T=[]
const test=(n,f)=>T.push([n,f])
for(const id of ['cloud','pair','runaway','magnet','first','seed'])test('출발 별 '+id,async()=>{
 const p=await open({...FULL,_from:id},ACHS)
 const r=await p.evaluate(()=>{begin();__acc.hideOnboard();choiceSkip=true;const a={id:S.from.id,mass:S.mass,form:S.formIdx,shield:S.shield,drain:drainRate(),speed:flightSpeed(),banner:document.getElementById('banner')?.textContent}
  S.energy=.75;const n=S.surgeCount;doSurge();a.dashHalf=S.surgeCount-n;a.left=+S.energy.toFixed(2);S.surgeT=0
  // 짝별이 멀리 있는 작은 천체를 먹는가
  NO_SPAWN=true;for(const o of objects.slice())releaseObj(o);S.vx=S.vz=0;S.mass=Math.max(S.mass,6);S.eatCount=0
  __acc.step(.016);const m=mate&&mate.g.visible?mate.g.position.clone():null
  if(m){const o=spawnObj('rock',S.mass*.1,m.x,m.z);o.vx=o.vz=0;__acc.step(.016)}a.mateAte=S.eatCount;a.mate=!!m
  // 스침이 주변 천체를 끌어오는가
  for(const o of objects.slice())releaseObj(o)
  const small=spawnObj('rock',S.mass*.1,hole.position.x+14,hole.position.z);small.vx=small.vz=0;S.invT=0
  const big=spawnObj('rival',S.mass*1.4,0,0);const w=rad(big.mass)*1.55*1.4;big.g.position.set(hole.position.x-w,0,hole.position.z);big.vx=big.vz=0;big.nmCd=0;S.nmCount=0;__acc.step(.016);a.graze=S.nmCount;a.pull=+small.vx.toFixed(1)
  return a})
 assert.equal(r.id,id);assert.equal(r.graze,1)
 const want={cloud:[1.2,0,1],pair:[1.2,0,1],runaway:[1.2,0,1],magnet:[1.2,0,1],first:[3.6,0,0],seed:[1.2,2,1]}[id]
 assert.deepEqual([+r.mass.toFixed(2),r.form,r.shield],want);assert.equal(r.dashHalf,id==='runaway'?1:0);if(id==='runaway')assert.equal(r.left,.05)
 assert.equal(r.mate,id==='pair');assert.equal(r.mateAte,id==='pair'?1:0);assert.equal(r.pull<-5,id==='magnet',String(r.pull))
 // 20초 살아 돌고 죽은 뒤 정산과 다시 시작
 const e=await p.evaluate(()=>{NO_SPAWN=false;for(const o of objects.slice())releaseObj(o);topUp();for(let i=0;i<600&&S.alive;i++)__acc.step(1/30);if(S.alive)__acc.gameOver();const v=mate?mate.g.visible:false;begin();return [v,S.alive,S.from.id]})
 assert.deepEqual(e,[false,true,id]);assert.deepEqual(p.bad,[]);await p.context().close()
 return JSON.stringify({속도:+r.speed.toFixed(1),손실:+r.drain.toFixed(3)})})
test('임무: 쌓임·완료·승급·두 번 정산',async()=>{
 const p=await open({_dust:10,_streak:''});const end=async(set)=>p.evaluate(set=>{begin();__acc.hideOnboard();Object.assign(S,set);const d=dustBal();gameOver('evaporated');return {gain:dustBal()-d-S.dustSettlement.total,book:taskBook(),text:$('overTasks').textContent,hid:$('overTasks').hidden}},set)
 let r=await end({eatCount:25,t:12,surgeCount:2});assert.deepEqual([r.gain,r.book.prog,r.book.ok],[0,[25,12,2],0]);assert(r.text.includes('25/60')||r.text.includes('2/5'),r.text)
 r=await end({eatCount:35,t:10,surgeCount:1});assert.deepEqual([r.gain,r.book.prog,r.book.ok],[5,[60,12,3],1]);assert(r.text.includes('천체 60개 흡수'),r.text)
 r=await end({t:46,surgeCount:9});assert.deepEqual([r.gain,r.book.rank,r.book.prog,r.book.ok],[5+5+12,1,[0,0,0],0]);assert(r.text.includes('관측 등급 1'),r.text)
 // 은하 중심 결과에서 한 번, 이어 비행한 뒤 다시: 늘어난 만큼만
 const q=await p.evaluate(()=>{begin();__acc.hideOnboard();S.tears=1;S.peak=4.6;S.comboMax=3;settleTasks();const a=taskBook().prog.slice();S.peak=6.9;settleTasks();const b=taskBook().prog.slice();settleTasks();S.tears=3;settleTasks();return [a,b,taskBook()]})
 assert.deepEqual(q[0],[4,1,3]);assert.deepEqual(q[1],[6,1,3]);assert.deepEqual([q[2].prog[1],q[2].ok],[2,2])
 // 승급하면 남은 판은 새 묶음에 섞지 않는다
 const u=await p.evaluate(()=>{begin();__acc.hideOnboard();S.peak=150;S.comboMax=20;const a=settleTasks(),d=dustBal();S.eatCount=400;S.t=200;const b=settleTasks();return [a.up,b,taskBook(),dustBal()-d]})
 assert.deepEqual([u[0],u[1],u[2].rank,u[2].prog,u[3]],[true,null,2,[0,0,0],0]);assert.deepEqual(p.bad,[]);await p.context().close()})
test('초 단위로 쌓는 임무는 늘어난 만큼만',async()=>{const p=await open({_req:{rank:4,prog:[0,0,0],ok:0}})
 const q=await p.evaluate(()=>{begin();__acc.hideOnboard();const out=[];for(const t of [4.6,6.9,6.9,11]){S.nebTime=t;settleTasks();out.push(taskBook().prog[2])}return [out,taskBook().ok]})
 assert.deepEqual(q,[[4,6,6,10],4]);await p.context().close()})
test('임무 열두 묶음과 반복, 문구',async()=>{const p=await open()
 const r=await p.evaluate(()=>{const out=[];for(let i=0;i<30;i++){const set=taskSet(i);out.push(set.length===3&&new Set(set.map(t=>t[0])).size===3&&set.every(t=>TASKS[t[0]]&&t[1]>0&&/[가-힣]/.test(taskText(t,'ko'))&&!/[가-힣]/.test(taskText(t,'en'))&&CODEX_ORDER.includes(TASKS[t[0]].eye)))}
  return [out.every(Boolean),ORIGINS.every(o=>CODEX_ORDER.includes(o.eye)&&o.word.length===2),ACH.length,ACH.every(a=>ACH_KO[a.id]),SKIN_ORDER.map(id=>trk(SKINS[id].name)).join()]})
 assert.deepEqual(r.slice(0,4),[true,true,37,true]);assert(!/[A-Z]/.test(r[4]),r[4]);await p.context().close()})
test('넘기기와 구매',async()=>{const p=await open({_dust:400,_req:{rank:0,prog:[59,0,0],ok:0}})
 await p.click('#startTasks');const btn=()=>p.locator('#taskList button').first()
 await btn().click();assert.equal(await btn().textContent(),'한 번 더 누르기');assert.equal(await p.evaluate(()=>dustBal()),400)
 await btn().click();assert.equal(await p.evaluate(()=>dustBal()),380);assert.equal(await p.locator('#taskList .done').count(),1)
 for(let i=0;i<2;i++){await btn().click();await btn().click()}
 assert.deepEqual(await p.evaluate(()=>[dustBal(),taskBook().rank]),[400-60+12,1])
 await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'startTasks')
 await p.click('#startOrigin');await p.click('[data-from="runaway"] button')
 assert.deepEqual(await p.evaluate(()=>[dustBal(),curOrigin().id,$('oriWord').textContent.slice(0,4)]),[352-180,'runaway','떠돌이별'])
 assert.equal(await p.locator('[data-from="magnet"] button').isDisabled(),true)
 await p.click('[data-from="cloud"] button');assert.equal(await p.evaluate(()=>curOrigin().id),'cloud');await p.click('[data-from="runaway"] button');assert.deepEqual(await p.evaluate(()=>[dustBal(),curOrigin().id]),[172,'runaway'])
 await p.click('#oriClose');assert.equal(await p.textContent('#startOriName'),'떠돌이별')
 await p.click('#startCodex');await p.click('[data-skin="ember"]');assert.deepEqual(await p.evaluate(()=>[dustBal(),curSkin()]),[22,'ember'])
 await p.reload();await p.waitForFunction(()=>window.__acc);assert.deepEqual(await p.evaluate(()=>[dustBal(),curSkin(),curOrigin().id,taskBook().rank]),[22,'ember','runaway',1]);assert.deepEqual(p.bad,[]);await p.context().close()})
test('저장 실패 때 돈과 별이 그대로',async()=>{const p=await open({_dust:400})
 await p.click('#startOrigin');await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('x','QuotaExceededError')}});await p.click('[data-from="runaway"] button')
 const r=await p.evaluate(()=>[dustBal(),curOrigin().id,$('oriWord').textContent]);assert.deepEqual(r.slice(0,2),[400,'cloud']);assert(r[2].includes('저장하지 못했습니다'));await p.context().close()})
test('예전·망가진 저장',async()=>{for(const x of [{head:1,_dust:5},{_dust:5,_req:'x',_own:'runaway',_from:'pair'},{_dust:5,_req:{rank:-3,prog:[1e9,'9',null],ok:99},_from:{},_own:null},{_dust:5,_req:{rank:2.5,prog:{},ok:7},_from:'seed'},{_dust:5,_req:{rank:40,prog:[1,1,1],ok:1}}]){
  const p=await open(x);const r=await p.evaluate(()=>{const f=curOrigin().id;begin();__acc.hideOnboard();__acc.step(.05);gameOver('evaporated');const b=taskBook();return [f,Number.isSafeInteger(dustBal())&&dustBal()>=5,b.ok<7&&b.prog.every(Number.isSafeInteger),JSON.parse(localStorage.getItem('acc_up')).head]})
  assert.deepEqual(r,['cloud',true,true,x.head??undefined].map(v=>v===undefined?null:v).map((v,i)=>i===3&&v===null?r[3]:v));assert.deepEqual(p.bad,[]);await p.context().close()}})
test('두 창의 임무 합치기',async()=>{const p=await open({_dust:0});const q=await p.context().newPage();await q.route(/^https?:/,r=>{const n=new URL(r.request().url()).pathname.slice(1)||'index.html';return existsSync(R+n)?r.fulfill({path:R+n}):r.abort()});await q.goto('http://127.0.0.1:3041/?dev=1');await q.waitForFunction(()=>window.__acc)
 for(const w of [p,q])await w.evaluate(()=>{begin();__acc.hideOnboard();S.eatCount=30});await p.evaluate(()=>gameOver('evaporated'));await q.evaluate(()=>gameOver('evaporated'))
 const r=await p.evaluate(()=>taskBook());assert.deepEqual([r.prog[0],r.ok&1],[60,1]);await p.context().close()})
test('업적과 한 판에 한 번뿐인 기록',async()=>{const p=await open({...FULL,_from:'seed'},{...ACHS})
 const r=await p.evaluate(()=>{const had=[...AWARDS.got];begin();__acc.hideOnboard();choiceSkip=true;S.mass=S.peak=1500;S.comboMax=100;S.mergeCount=10;S.solved=1;S.t=181;__acc.step(.016);gameOver('evaporated');return [...AWARDS.got].filter(x=>!had.includes(x))})
 for(const x of ['live180','combo100','merge10','riddle1','nodash','as_seed','voy8','voy24','rank5'])assert(r.includes(x)||x.startsWith('voy')||x==='rank5',x+' '+r);assert(!r.includes('unbroken'),String(r))
 const have=await p.evaluate(()=>['voy8','voy24','rank5','rank12'].map(x=>AWARDS.has(x)));assert.deepEqual(have,[true,true,true,false]);await p.context().close()})
const res=await Promise.allSettled(T.map(async([n,f],i)=>{await new Promise(r=>setTimeout(r,i*250));return f()}))
res.forEach((r,i)=>console.log(r.status==='fulfilled'?'통과':'실패',T[i][0],r.status==='fulfilled'?r.value||'':String(r.reason.stack).split('\n').slice(0,9).join(' | ').slice(0,600)))
await b.close();process.exitCode=res.some(r=>r.status!=='fulfilled')?1:0
