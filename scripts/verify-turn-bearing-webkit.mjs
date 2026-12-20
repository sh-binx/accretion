// 같은 천체의 위치를 유지하고 조이스틱을 안내 방향으로 밀어 역전 흡수까지 진행한다.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal')
const browser=await webkit.launch()
const errors=[],misses=[]
try{
 for(const [width,height,lang] of [[390,844,'ko'],[844,390,'en'],[1280,720,'ko']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.origin!=='http://127.0.0.1:3040'||!['/','/three.min.js'].includes(url.pathname))return r.abort()
   return r.fulfill({path:resolve(root,url.pathname.slice(1)||'index.html')})
  })
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  assert.equal(await page.evaluate(()=>COARSE),width<1000)
  const results=await page.evaluate(()=>{
   AU.muted=true
   const a=__acc,results=[]
   const directions={'→':[1,0],'↘':[1,1],'↓':[0,1],'↙':[-1,1],'←':[-1,0],'↖':[-1,-1],'↑':[0,-1],'↗':[1,-1]}
   for(const [expected,[x,z]] of Object.entries(directions)){
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(1.2)
    for(let i=0;i<30;i++)updateCamera(.05)
    cam.updateMatrixWorld()
    a.spawnTagged(1.29,x*9,z*9)
    a.step(.016);a.setMass(1.6);a.step(.016);hud()
    if(S.turnTarget!==__accTag||!rendezvous.visible)throw Error('역전 표식 누락 '+expected)
    const text=$('drain').textContent,arrow=text[0]
    if(!directions[arrow])throw Error(text)
    const [dx,dz]=directions[arrow]
    if(COARSE){
     joyStart({identifier:2,clientX:120,clientY:180})
     const bearing=$('joyBearing')
     if(getComputedStyle(bearing).visibility!=='hidden')throw Error('이전 손짓 방향 잔류')
     joyMove({clientX:123,clientY:183})
     if(getComputedStyle(bearing).visibility!=='hidden'||!joyMag)throw Error('미세 조향을 막거나 방향이 흔들림')
     joyMove({clientX:120+dx*75,clientY:180+dz*75})
     const style=getComputedStyle(bearing),axis=new DOMMatrix(style.transform)
     const knob=$('joyThumb').getBoundingClientRect(),stick=$('joy').getBoundingClientRect()
     const px=knob.x+knob.width/2-stick.x-stick.width/2,pz=knob.y+knob.height/2-stick.y-stick.height/2
     if(style.visibility!=='visible'||style.pointerEvents!=='none'||
        Math.hypot(axis.a-joyX,axis.b-joyZ)>.001||Math.hypot(px-52*axis.a,pz-52*axis.b)>.1)
       throw Error('방향·손잡이·실제 입력 불일치 '+expected)
    }else{
     keys.KeyD=dx>0;keys.KeyA=dx<0;keys.KeyS=dz>0;keys.KeyW=dz<0
    }
    a.step(1.55,25)
    joyEnd();keys.KeyD=keys.KeyA=keys.KeyS=keys.KeyW=false
    if(COARSE&&($('joy').getClientRects().length||joyMag))throw Error('손을 뗀 뒤 조향 잔류')
    results.push({expected,arrow,won:S.turnWins===1})
   }
   return results
  })
  console.log(width,height,results.map(v=>v.arrow).join(''),results.filter(v=>v.won).length)
  misses.push(...results.filter(v=>v.expected!==v.arrow||!v.won).map(v=>({...v,width})))
  await page.close()
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(misses,[])
}finally{await browser.close()}
