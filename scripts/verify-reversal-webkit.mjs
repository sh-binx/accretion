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
  // 색을 빼고도 마름모 네 변이 이어지고 중심과 외곽이 비어 있는지 확인한다.
  const tex=rendezvous.material.map.image,context=tex.getContext('2d')
  const alpha=(x,y)=>context.getImageData(96+x,96+y,1,1).data[3]
  for(const signX of [-1,1])for(const signY of [-1,1]){
   for(let i=0;i<=82;i++)if(alpha(signX*i,signY*(82-i))<128)throw Error('마름모 끊김')
  }
  check(!alpha(0,0)&&!alpha(58,58)&&rendezvous.material.rotation===0,'보상 마름모와 위험 원 형태 구분')
  A.step(.16);hud()
  check(rendezvous.material.rotation===0&&$('drain').textContent.includes('◇'),'회전 없는 표식과 계기판 기호 일치')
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
 // 시작 0.9초에 중앙 위쪽 행성과 이동 안내가 겹쳤던 구도.
 for(const [width,height] of [[1280,720],[667,375],[320,568],[390,844]]){
  await page.setViewportSize({width,height})
  await page.waitForFunction(([w,h])=>view.w===w&&view.h===h,[width,height])
  const valid=await page.evaluate(()=>{
   const A=__acc
   A.begin();A.hideOnboard();A.clearField();A.setSpawn(false);A.setMass(2.52)
   A.spawnTagged(3.6,0,-14,'planet')
   A.step(.9)
   for(let i=0;i<54;i++)updateCamera(1/60)
   cam.updateMatrixWorld();hud()
   const rect=id=>$(id).getBoundingClientRect()
   const b=rect('banner'),v=__accTag.g.position.clone().project(cam)
   const cx=(1+v.x)*view.w/2,cy=(1-v.y)*view.h/2
   const halo=__accTag.g.userData.halo
   const edge=__accTag.g.position.clone()
   edge.x+=halo.scale.x*__accTag.g.scale.x*.45
   const radius=(edge.project(cam).x-v.x)*view.w/2
   const clear=(x,y,r)=>x+r<b.left||x-r>b.right||y+r<b.top||y-r>b.bottom
   return $('banner').style.opacity==='1'&&$('bmain').textContent===L(HINTS[0].m)
    &&b.left>=0&&b.right<=view.w&&b.top>=0&&b.bottom<=view.h
    &&clear(cx,cy,radius+4)&&clear(view.w/2,view.h/2,view.h*.08)
    &&['massbar','hud','right','pauseBtn'].every(id=>{
     const r=rect(id)
     return r.bottom<=b.top||r.top>=b.bottom||r.right<=b.left||r.left>=b.right
    })
  })
  assert.ok(valid,width+'×'+height+' 안내와 위험 천체·플레이어·계기판 분리')
  checks.push(width+'×'+height+' 안내 위치')
 }
 assert.deepEqual(errors,[])
 console.log(checks.join('\n'),checks.length+'건 통과')
}finally{await browser.close()}
