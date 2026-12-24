// WebKit에서 포획 키를 유지해 실제 먹기 판정을 거친다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 for(const [width,height,lang] of [[320,568,'ko'],[390,844,'en'],[568,320,'ko'],[844,390,'en']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
   let state=2044
   Math.random=()=>((state=state*16807%2147483647)/2147483647)
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true;writeRecord('acc_runs',4)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=0
   S.invT=100;S.energy=1;S.vx=0;S.vz=0
   hideMsgs();hud()
   for(let i=0;i<60;i++)updateCamera(.05)
   render()
  })
  await page.keyboard.down('c')
  // 조작을 바꿀 때 먼저 잡은 입력만 떼어도 다른 쪽이 남아 있으면 계속 포획한다.
  const held=()=>page.evaluate(()=>{hud();return [holdCap,$('actHold').getAttribute('aria-pressed')]})
  const hold=page.locator('#actHold')
  const r=await hold.boundingBox()
  assert(r)
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2)
  await page.mouse.down()
  await page.keyboard.up('c')
  assert.deepEqual(await held(),[true,'true'],'C 해제 뒤 포인터 유지')
  await page.keyboard.down('c')
  await page.mouse.move(2,2)
  await page.mouse.up()
  assert.deepEqual(await held(),[true,'true'],'포인터 해제 뒤 C 유지')
  await hold.focus()
  await page.keyboard.down('Enter')
  await page.keyboard.up('c')
  assert.deepEqual(await held(),[true,'true'],'C 해제 뒤 버튼 키 유지')
  await page.keyboard.down('c')
  await page.keyboard.up('Enter')
  assert.deepEqual(await held(),[true,'true'],'버튼 키 해제 뒤 C 유지')
  await page.evaluate(()=>focusFlight())
  assert.deepEqual(await held(),[true,'true'],'초점 이동 뒤 C 유지')
  const row=await page.evaluate(()=>{
   const a=__acc
   for(let i=0;i<diskCap();i++){
    const ang=i*2*Math.PI/diskCap()
    const o=spawnObj('planet',1200,hole.position.x+Math.cos(ang)*5,hole.position.z+Math.sin(ang)*5)
    syncRings();a.step(.05,25)
   }
   const captured=a.diskState()
   spawnNemesis();nemesis.g.position.set(hole.position.x+300,0,hole.position.z)
   hud()
   spawnObj('planet',1200,hole.position.x+1,hole.position.z+1)
   a.step(.05,25)
   const overflow=a.diskState()
   const hr=rad(S.mass),x=hole.position.x,z=hole.position.z
   spawnObj('planet',1000,x-hr*2.1,z-hr*5.5)
   nemesis.g.position.set(x+hr*2,0,z+hr*5.5)
   syncRings();hud();render()
   const pops=Array.from(document.querySelectorAll('.pop'))
   const touches=(r,b)=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top
   const warning=$('apex').getBoundingClientRect()
   const cut=pops.some(p=>{
    const r=p.getBoundingClientRect()
    return r.left<0||r.right>view.w||touches(r,warning)
   })
   return {captured,overflow,held:holdCap,cut,full:$('diskLabel').textContent,
    groups:pops.filter(p=>p.textContent===trk('CAPTURED')+' ×'+diskCap()).length,
    halos:S.disk.filter(d=>d.g.userData.halo.visible&&d.g.userData.halo.material.opacity>.01).length}
  })
  await page.waitForFunction(()=>getComputedStyle($('hud')).opacity==='1',null,{timeout:3000})
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/full-'+width+'.png'})
  await page.keyboard.up('c')
  const release=await page.evaluate(()=>{
   __acc.step(.45,25);hud()
   const ratio=Math.max(...S.disk.map(d=>d.g.scale.x/d.g.scale.y))
   const held=holdCap, fired=launchDisk(1,0)
   hud();render()
   return {held,ratio,fired,hidden:$('diskRow').style.display==='none',left:S.disk.length}
  })
  console.log(width,JSON.stringify({row,release}))
  assert(row.held&&!row.cut&&row.groups===1&&row.halos===0)
  assert.equal(row.full,lang==='ko'?'가득':'FULL')
  assert.equal(row.captured.n,row.captured.cap)
  assert.equal(row.overflow.caught,row.captured.n)
  assert(!release.held&&release.hidden&&release.left===0&&release.ratio<1.02)
  assert.equal(release.fired,row.captured.n)
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2)
  await page.mouse.down()
  await page.keyboard.down('c')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(()=>PAUSE.manual),true)
  assert.deepEqual(await held(),[false,'false'],'정지 시 포획 해제')
  await page.keyboard.press('Escape')
  await page.keyboard.up('c')
  await page.mouse.up()
  assert.equal(await page.evaluate(()=>PAUSE.manual),false)
  assert.deepEqual(await held(),[false,'false'],'재개 뒤 기존 입력 무효')
  await page.keyboard.down('c')
  assert.deepEqual(await held(),[true,'true'])
  await page.keyboard.up('c')
  assert.deepEqual(await held(),[false,'false'],'새 입력만 다시 처리')
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
