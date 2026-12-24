// 조석 고리: 곁에 머물면 조이고, 멀어지거나 닿거나 대시하면 풀리며, 다 조이면 삼킬 만큼 작아진다. 실행: node scripts/verify-tear-webkit.mjs [index.html이 든 폴더]
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
const R=resolve(process.argv[2]||'.')+'/'
const {webkit}=createRequire(import.meta.url)('playwright'),b=await webkit.launch()
after(()=>b.close())
async function open(){
 const p=await b.newPage({viewport:{width:844,height:390}});p.bad=[];p.on('pageerror',e=>p.bad.push(e.message));p.on('console',m=>m.type()==='error'&&!/Failed to load/.test(m.text())&&p.bad.push(m.text()))
 await p.route(/^https?:/,r=>{const n=new URL(r.request().url()).pathname.slice(1)||'index.html';return existsSync(R+n)?r.fulfill({path:R+n}):r.abort()})
 await p.addInitScript(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);let now=0;performance.now=()=>now;window.__tick=d=>{now+=d};localStorage.setItem('acc_runs','9');localStorage.setItem('acc_onboard','1');localStorage.setItem('acc_lang','ko')})
 await p.goto('http://127.0.0.1:3041/?dev=1');await p.waitForFunction(()=>window.__acc)
 await p.evaluate(()=>{
  // 빈 하늘에 천체 하나. where는 띠 안의 자리(0 안쪽, 1 바깥)
  window.stage=(type,ratio,mass=6)=>{begin();__acc.hideOnboard();NO_SPAWN=true;choiceSkip=true;for(const o of objects.slice())releaseObj(o)
   if(mass>=40){S.formIdx=2;applyForm(2)}S.mass=S.peak=mass;S.invT=0;S.t=20;S.energy=.1;S.tearSeen=true
   window.body=spawnObj(type,mass*ratio,0,0);body.vx=body.vz=0;return body}
  window.stay=(where,time,each)=>{let left=time;while(left>0&&S.alive&&!body.eaten&&!canConsume(body)){
   const [a,c]=tearBand(body,rad(S.mass)*FORMS[S.formIdx].mouth,rad(S.mass)),d=a+(c-a)*where
   body.g.position.set(hole.position.x+d*.8,0,hole.position.z-d*.6);body.vx=S.vx;body.vz=S.vz;target.copy(hole.position);__tick(1000/60);cam.updateMatrixWorld();__acc.step(1/60);left-=1/60;if(each)each()}return time-left}
 })
 return p}
test('띠 안에 머물면 조여서 삼킬 만큼 작아지고 역전 흡수로 이어진다',async()=>{const p=await open()
 const r=await p.evaluate(()=>{const o=stage('giant',2.2),m=S.mass,e=S.energy;let rising=true,last=0;const took=stay(.45,6,()=>{if(tear&&!tear.snap){rising&&=tear.p>=last-1e-9;last=tear.p}})
  const gain=S.mass/m,ratio=o.mass/S.mass;let turned=false;for(let i=0;i<8;i++){__tick(16);cam.updateMatrixWorld();__acc.step(1/60);turned||=S.turnTarget===o||S.turnWins>0}return {took,rising,tears:S.tears,food:canConsume(o),ratio,gain,energy:S.energy>e,turn:turned,alive:S.alive,ring:tearRing.visible}})
 assert(r.took>1&&r.took<2,JSON.stringify(r));assert(r.gain>1&&r.gain<1.12,JSON.stringify(r));assert(r.ratio<.76)
 assert.deepEqual([r.rising,r.tears,r.food,r.energy,r.turn,r.alive,r.ring],[true,1,true,true,true,true,true]);assert.deepEqual(p.bad,[]);await p.close()})
test('더 무거울수록 오래 걸린다',async()=>{const p=await open()
 const r=await p.evaluate(()=>[1.3,3,8].map(k=>{stage('giant',k);return stay(.45,8)}));assert(r[0]<r[1]&&r[1]<r[2]&&r[2]<3,String(r));await p.close()})
test('멀어지면 풀리고 표시도 사라진다',async()=>{const p=await open()
 const r=await p.evaluate(()=>{stage('giant',2.2);stay(.45,.7);const mid=tear.p;stay(1.2,.3);const less=tear?tear.p:0;stay(4,2);return [mid,less,!tear,tearRing.visible,S.tears]})
 assert(r[0]>.35&&r[1]<r[0],String(r));assert.deepEqual(r.slice(2),[true,false,0]);await p.close()})
test('대시하는 동안에는 조이지 않는다',async()=>{const p=await open()
 const r=await p.evaluate(()=>{stage('giant',2.2);stay(.45,.4);const a=tear.p;S.surgeT=.3;stay(.45,.2);return [a,tear.p]});assert(r[1]<=r[0],String(r));await p.close()})
test('더 큰 블랙홀은 잠시 멈추고, 숙적의 질량도 곧바로 되돌아오지 않는다',async()=>{const p=await open()
 const r=await p.evaluate(()=>{const o=stage('rival',1.45,60);o.nemesis=true;const m=o.mass;stay(.45,6);const cut=o.mass/m,stun=o.jetStun;const at=o.mass;o.g.position.set(hole.position.x+400,0,0);for(let i=0;i<60;i++){__tick(16);__acc.step(1/60)}
  return {cut,stun,kept:o.mass/at,tears:S.tears,alive:S.alive}})
 assert(r.cut>.55&&r.cut<.7&&r.stun>1&&r.kept<1.05,JSON.stringify(r));assert.deepEqual([r.tears,r.alive],[1,true]);await p.close()})
test('숙적은 다시 찢기까지 쉬고, 조이던 천체가 사라져도 남지 않는다',async()=>{const p=await open()
 const r=await p.evaluate(()=>{const o=stage('rival',2.6,60);stay(.45,3.2);const first=S.tears,again=canTear(o);stage('giant',2.2);stay(.45,.5);const had=!!tear;releaseObj(body);const gone=!tear&&!tearRing.visible;stage('giant',2.2);stay(.45,.5);begin();return [first,again,had,gone,!tear,S.tears]})
 assert.deepEqual(r,[1,false,true,true,true,0]);assert.deepEqual(p.bad,[]);await p.close()})
test('임무와 업적에 이어진다',async()=>{const p=await open()
 const r=await p.evaluate(()=>{begin();__acc.hideOnboard();S.tears=5;checkAch();return [AWARDS.got.has?AWARDS.got.has('tear5'):[...AWARDS.got].includes('tear5'),TASKS.tear.read(),TASK_SETS.flat().filter(t=>t[0]==='tear').length]})
 assert.deepEqual(r,[true,5,2]);await p.close()})
