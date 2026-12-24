// 원반에서 분출한 물질은 새 먹이도, 제트에 맞은 외부 천체도 아니다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 const results=[]
 for(const [width,height,lang] of [[320,568,'ko'],[568,320,'en'],[844,390,'ko']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
   let state=2045
   Math.random=()=>((state=state*16807%2147483647)/2147483647)
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  for(const ms of [15,25,50])for(const keep of [false,true])for(let k=0;k<6;k++){
   const row=await page.evaluate(([ms,keep,k])=>{
    const a=__acc
    AU.muted=true;writeRecord('acc_runs',4)
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
    a.step(2,25);a.clearField();nemesis=null;nemPending=0
    S.invT=50;S.energy=1;S.vx=S.vz=0
    const {x,z}=hole.position,hr=rad(S.mass)
    for(let i=0;i<6;i++){
     const angle=i*Math.PI/3+k*Math.PI/18
     captureBody(spawnObj('planet',1200,x+Math.cos(angle)*hr,z+Math.sin(angle)*hr))
    }
    a.setCapture(keep)
    const score=S.score,combo=S.combo
    doFlare()
    const shot=objects.slice(),swept=S.sweptLast,points=S.score-score
    const origin=shot.map(o=>o.g.position.clone())
    a.step(.15,ms);hud();render()
    if(popSlot.some(p=>p?.group==='capture')||MSGQ.some(m=>m.key==='jetHelp'))throw Error('발사 전 안내 잔류')
    const away=shot.filter((o,i)=>o.g.position.distanceToSquared({x,y:0,z})>origin[i].distanceToSquared({x,y:0,z})).length
    const edible=shot.filter(o=>!o.eaten).length
    a.step(1.5,ms)
    return {count:shot.length,points,swept,edible,away,remaining:shot.filter(o=>objects.includes(o)).length,
     reclaimed:S.combo-combo,held:a.diskState().n}
   },[ms,keep,k])
   results.push(row)
   if(ms===25&&keep&&k===2&&process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/jet-'+width+'.png'})
  }
  for(const loaded of [0,1,6]){
   const row=await page.evaluate(loaded=>{
    const a=__acc
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
    a.step(2,25);a.clearField();nemesis=null;nemPending=0
    S.invT=50;S.energy=1;S.vx=S.vz=0
    const {x,z}=hole.position,hr=rad(S.mass)
    for(let i=0;i<loaded;i++)captureBody(spawnObj('planet',1200,x+hr,z))
    const rival=spawnObj('rival',S.mass*1.4,x+hr*6,z)
    const planet=spawnObj('planet',400,x-hr*5,z)
    const score=S.score
    doFlare()
    const stun=rival.jetStun,swept=S.sweptLast,points=S.score-score
    a.step(.15,25)
    const away=planet.g.position.x<x-hr*5
    a.step(.55,25)
    return {stun,swept,points,away,disposed:planet.g.userData.bodyDisposed}
   },loaded)
   assert.equal(row.stun,3+.25*loaded)
   assert(row.points>0&&row.swept===1&&row.away&&row.disposed,JSON.stringify(row))
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
 const total=field=>results.reduce((n,r)=>n+r[field],0)
 console.log(Object.fromEntries(Object.keys(results[0]).map(field=>[field,total(field)])))
 assert(results.every(r=>r.count===6&&r.away===6&&r.edible===0&&r.points===0&&r.swept===0&&r.held===0&&r.remaining===0&&r.reclaimed===0))
}finally{await browser.close()}
