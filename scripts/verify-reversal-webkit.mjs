// 로컬 WebKit에서 타이머와 충전량을 고정 시간 간격으로 검증한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const base='http://127.0.0.1:3040/'
const browser=await webkit.launch()
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'?dev=1&lang=ko')
 await page.locator('#startBtn').tap()
 const checks=await page.evaluate(()=>{
  const A=__acc,results=[]
  const check=(ok,name)=>{if(!ok)throw Error(name+' '+JSON.stringify([S.t,S.mass,S.energy,S.turnWins]));results.push(name)}
  const offer=()=>{
   A.begin();A.hideOnboard();A.clearField();A.setSpawn(false);A.setMass(1.2)
   A.spawnTagged(1.29,10,0)
   const target=__accTag
   A.step(.016)
   A.setMass(1.6);A.step(.016)
   if(S.turnTarget!==target||!rendezvous.visible||S.turnWins!==0)throw Error('표식 또는 초기화 실패')
   return target
  }
  let target=offer()
  target.g.position.set(3,0,0);A.step(.016)
  check(feedOf(target)&&S.turnWins===0,'조석 포획만으로 보상 없음')
  A.step(1)
  check(S.turnWins===1&&Math.abs(S.energy-.3)<.001&&!rendezvous.visible,'완전 흡수 시 한 번만 18% 추가')
  target=offer()
  A.setMass(4);target.g.position.copy(hole.position);A.step(.032)
  check(S.turnWins===1&&Math.abs(S.energy-.27)<.001,'즉시 흡수 보상')
  target=offer()
  A.step(3.7)
  check(!S.turnTarget&&!rendezvous.visible,'3.5초 제한 뒤 표식 해제')
  target.g.position.copy(hole.position);A.step(1)
  check(S.turnWins===0&&S.combo===1,'시간 초과 시 기본 흡수만 적용')
  target=offer()
  A.setMass(1.1);A.step(.016)
  check(!S.turnTarget&&!rendezvous.visible,'위험으로 되돌아가면 취소')
  target=offer()
  A.setMass(4);S.energy=.85;target.g.position.copy(hole.position);A.step(.032)
  check(S.turnWins===1&&S.energy===1&&S.turnGain===6,'충전 상한과 실제 추가량')
  A.begin()
  check(!S.turnTarget&&!rendezvous.visible&&S.turnWins===0&&!S.turnWonUntil,'재시작 시 잔여 보상 제거')
  return results
 })
 assert.deepEqual(errors,[])
 console.log(checks.join('\n'),checks.length+'건 통과')
}finally{await browser.close()}
