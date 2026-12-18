// 큰 항성을 뜯어 흡수하는 도중 오른쪽에서 접근한 포식자를 피한다.
// 동일한 접근에서 화면의 화살표를 따른 선택과 직선 후진을 대조한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
const out=process.env.ACC_SHOTS
if(out)mkdirSync(out,{recursive:true})
try{
 for(const [width,height,lang] of [[844,390,'ko'],[568,320,'en'],[320,568,'ko'],[390,844,'en']]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:/,r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='http://127.0.0.1:3040')return r.abort()
   if(u.pathname==='/')return r.fulfill({path:resolve(process.argv[2]||'index.html'),contentType:'text/html'})
   if(u.pathname==='/three.min.js')return r.fulfill({path:resolve('three.min.js')})
   return r.abort()
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
  await page.evaluate(()=>{
   frame(performance.now())
   AU.muted=true
   writeRecord('acc_runs',3)
   const a=__acc,canvas=renderer.domElement
   function send(type,x,y){
    const p=document.createTouch(window,canvas,1,x,y,x,y)
    const changedTouches=document.createTouchList(p)
    const touches=type==='touchend'?document.createTouchList():changedTouches
    canvas.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches,changedTouches,targetTouches:touches}))
   }
   window.approach=([dt,dist,side,lag,spd],paint)=>{
    let n=637
    Math.random=()=>((n=n*16807%2147483647)/2147483647)
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false);a.setMass(600)
    a.step(2,25);a.clearField();nemesis=null;nemPending=S.t+12
    S.invT=S.shield=S.energy=0;S.bhAt=S.t-15
    for(let k=0;k<90;k++)updateCamera(1/60)
    cam.updateMatrixWorld()
    const h=rad(S.mass)
    a.spawnTagged(500,0,-Math.sign(side)*4*h,'star')
    a.spawnTagged(1450,dist*h,side*h,'rival');__accTag.vx=-3*h
    const tick=()=>{if(paint)frame(last+dt);else{a.step(dt/1000,dt);hud()}}
    keys.ArrowRight=true;S.vx=flightSpeed()*spd
    for(let k=0;k<lag;k++)tick()
    keys.ArrowRight=false
    if(!S.intercept||!S.alive||S.feeds.length!==1)throw Error('흡수·접근 동시 조건 미충족')
    const arrow=Number($('escapeTip').getAttribute('transform').match(/\d+/)[0])/45
    const r=$('bearing').getBoundingClientRect()
    const pops=Array.from(document.querySelectorAll('.pop'))
    const labels=[...pops,$('apex')].filter(el=>el.offsetWidth)
    const overlap=labels.filter((el,i)=>{
     const b=el.getBoundingClientRect()
     return [r,...labels.slice(0,i).map(l=>l.getBoundingClientRect())].some(q=>
       b.left<q.right&&b.right>q.left&&b.top<q.bottom&&b.bottom>q.top)
    }).map(el=>el.textContent)
    window.fly=dir=>{
     const angle=(dir??arrow)*Math.PI/4,x=view.w*.33,y=view.h*.5
     send('touchstart',x,y)
     send('touchmove',x+90*Math.cos(angle),y+90*Math.sin(angle))
     if(!joyOn||joyMag<.99)throw Error('조향 입력 누락')
     for(let i=0;i<Math.floor(1000/dt)&&S.alive;i++)tick()
     send('touchend',x,y)
     return {alive:S.alive,mass:Math.round(S.mass),loss:$('overTitle').textContent,
      pops:Array.from(document.querySelectorAll('.pop'),e=>e.textContent)}
    }
    return {arrow,overlap,visible:r.width>0&&r.height>0,count:pops.length,graze:labels.some(el=>el.classList.contains("graze"))}
   }
  })
  const test=[25,5,.35,18,0]
  const aim=await page.evaluate(args=>window.approach(args,true),test)
  if(out)await page.screenshot({path:out+'/'+width+'-aim.png'})
  const result=await page.evaluate(()=>window.fly())
  if(out)await page.screenshot({path:out+'/'+width+'-out.png'})
  const loss=await page.evaluate(args=>{window.approach(args,false);return window.fly(4)},test)
  console.log(width,lang,aim,result.alive,loss.alive)
  assert(aim.visible&&aim.graze&&aim.count>=2&&aim.arrow===5)
  assert.deepEqual(aim.overlap,[])
  assert(result.alive&&result.pops.includes(lang==='ko'?'흡수 완료':'ABSORBED'))
  assert(!loss.alive&&loss.loss===(lang==='ko'?'포식당함':'DEVOURED'))
  if(width===844){
   // 16·25·33ms 단위로 위치와 초기 속도를 바꾼다. 반대쪽에서도 퇴로가 대칭이어야 한다.
   const scenes=[[16,5,.30,28,0],[16,6,.45,35,0],[16,6,1.05,40,0],[16,7,.15,41,0],
    [16,5,1.05,27,.8],[16,6,.15,27,.8],[16,7,.45,34,.8],[25,6,.45,18,.8],
    [25,7,.30,22,.8],[33,5,.45,14,0],[33,6,.45,17,0],[33,7,.30,20,0]]
   const paths=await page.evaluate(rows=>rows.map(row=>[1,-1].map(sign=>{
    const [dt,d,z,k,s]=row
    const {arrow}=window.approach([dt,d,z*sign,k,s],false)
    return [arrow,window.fly().alive]
   })),scenes)
   for(const [i,[[up,a],[down,b]]] of paths.entries())assert(a&&b&&(up+down)%8===0,JSON.stringify([scenes[i],paths[i]]))
   console.log('상하 반전 포함',paths.length*2,'경로 생존')
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
