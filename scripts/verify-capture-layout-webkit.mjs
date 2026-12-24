// WebKit에서 조향 중에 원반과 중심 방위가 동시에 나타나도 경보·기술이 가려지지 않는지 확인한다.
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 if(process.env.ACC_SHOTS)mkdirSync(process.env.ACC_SHOTS,{recursive:true})
 for(const [width,height,lang] of [[320,568,'ko'],[390,844,'en'],[568,320,'ko'],[844,390,'en']]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.addInitScript(()=>{
   let state=2044
   Math.random=()=>((state=state*16807%2147483647)/2147483647)
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await page.route('**/*',route=>{
   const u=new URL(route.request().url())
   if(u.origin!=='http://127.0.0.1:3040'||!['/','/three.min.js'].includes(u.pathname))return route.abort()
   return route.fulfill({path:fileURLToPath(new URL(u.pathname==='/'?'../index.html':'../three.min.js',import.meta.url))})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.evaluate(()=>{
   AU.muted=true;writeRecord('acc_runs',4)
   const a=__acc
   a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);clearFeats();a.setMass(16000)
   a.step(2,25);a.clearField();nemesis=null;nemPending=0
   S.invT=100;S.energy=1;S.vx=0;S.vz=0
   spawnNemesis();nemesis.g.position.set(hole.position.x+300,0,hole.position.z)
   for(let i=0;i<60;i++)updateCamera(.05)
   hideMsgs();hud();render()
  })
  await page.waitForFunction(()=>getComputedStyle($('hud')).opacity==='1')
  const result=await page.evaluate(()=>{
   const x=view.w>view.h?64:52,y=view.h*(view.w>view.h?.57:.74)
   joyStart({clientX:x,clientY:y,identifier:10})
   joyMove({clientX:x+24,clientY:y-12,identifier:10})
   const step=()=>{
    hud();render()
    const rect=id=>$(id).getBoundingClientRect()
    const overlap=(a,b)=>{const p=rect(a),q=rect(b);return p.left<q.right&&q.left<p.right&&p.top<q.bottom&&q.top<p.bottom}
    const conflicts=[]
    for(const a of ['right','joy','apex','massbar'])for(const b of ['actDash','actFlare','actPulse','actWave','actHold','apex','massbar','right']){
      if(a!==b&&overlap(a,b))conflicts.push(a+'-'+b)
    }
    const buttons=['actDash','actFlare','actPulse','actWave','actHold'].map(id=>{
     const r=rect(id)
     if(r.left<0||r.top<0||r.right>view.w||r.bottom>view.h||!$(id).contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))conflicts.push(id+'-target')
     return [r.left,r.top]
    })
    return {core:rect('coreRow').height,disk:rect('diskRow').height,buttons,conflicts,steering:steer().mag}
   }
   const a=step()
   captureInput('dev',true)
   const b=step()
   captureInput('dev',false)
   const c=step()
   captureInput('dev',true);step()
   return [a,b,c]
  })
  if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/capture-'+width+'.png'})
  const [start,held,released]=result
  console.log(width,result.map(r=>r.conflicts))
  assert.deepEqual(errors,[])
  assert(start.core>0&&start.disk===0&&held.disk>0&&released.disk===0)
  for(const state of result){
   assert.deepEqual(state.buttons,start.buttons)
   assert.deepEqual(state.conflicts,[])
   assert(state.steering>0)
  }
  await page.close()
 }
}finally{await browser.close()}
