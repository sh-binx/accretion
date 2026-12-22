// 흡수 연출: 어떤 천체든, 크든 작든, 기기가 느리든, 한꺼번에 몰려도 구멍으로 감겨 든다.
// 납작해지거나 제자리에서 작아지기만 하는 천체가 하나라도 있으면 실패한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),browser=await webkit.launch(),errors=[]
try{
 const page=await browser.newPage({viewport:{width:880,height:411}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)?r.fulfill({path:root+u.pathname}):r.abort()})
 await page.addInitScript(()=>{let n=4242;Math.random=()=>((n=n*16807%2147483647)/2147483647);const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)})
 await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang=ko')
 await page.evaluate(()=>{
  AU.muted=true
  window.stage=(mass,low)=>{
   const A=__acc;A.begin();A.hideOnboard();NO_SPAWN=true;A.setMass(mass)
   for(let i=0;i<60;i++)A.step(.032,16)
   clearTides();S.feeds.length=0;for(const o of objects.slice())releaseObj(o)
   nemesis=null;nemPending=1e9;S.evT=1e9;S.invT=1e9;S.energy=0;resetRunMessages();fxLow=!!low
  }
  // 먹히는 동안의 모양: 감겨 드는 중인가(held), 찌그러졌나(skew), 줄어들었나(size), 길을 다 갔나(gone)
  window.watch=list=>{
   const seen=list.map(o=>({o,k:o.type,full:o.g.scale.y,skew:0,size:1,loose:0,frames:0,way:0,gone:false}))
   for(let i=0;i<560&&seen.some(s=>!s.gone);i++){
    __acc.setTarget(hole.position.x,hole.position.z);S.vx=S.vz=0;fxLow=fxLow;__acc.step(.0168,16)
    for(const s of seen){
     const {o}=s,feeding=S.feeds.some(f=>f.o===o)
     if(s.gone)continue
     if(!o.eaten&&!feeding){s.full=o.g.scale.y;s.skew=Math.max(s.skew,Math.abs(o.g.scale.x/o.g.scale.y-1));continue}
     if(o.g.userData.bodyDisposed){s.gone=true;continue}
     s.frames++
     if(!(o.tide&&o.tide.held)){s.loose++;continue}
     s.way=Math.max(s.way,o.tide.u.fall.value.y)
     s.skew=Math.max(s.skew,Math.abs(o.g.scale.x/o.g.scale.y-1))
     if(o.type!=='rival')s.size=Math.min(s.size,o.g.scale.y/s.full)
    }
   }
   return seen.map(({o,full,...s})=>s)
  }
 })
 const whole=(s,name)=>{
  assert(s.gone&&s.frames>4,name+' 삼켜지지 않음 '+JSON.stringify(s))
  assert.equal(s.loose,0,name+' 감기지 않고 사라진 화면 '+JSON.stringify(s))
  assert(s.way>=.96,name+' 길을 다 가지 않음 '+JSON.stringify(s))
  assert(s.skew<.02,name+' 납작해짐 '+JSON.stringify(s))
  assert(s.size>.9,name+' 작아지기만 함 '+JSON.stringify(s))
 }
 // 1. 종류마다 큰 먹이와 작은 먹이, 보통 기기와 느린 기기
 const types=['rock','planet','giant','star','binary','neutron','pulsar','whitedwarf','comet','cluster','gascloud','nucleus','rival']
 for(const low of [0,1])for(const rel of [.8,.3])for(const type of types){
  const [s]=await page.evaluate(([type,rel,low])=>{
   stage(600,low);const hr=rad(S.mass),p=hole.position,o=spawnObj(type,S.mass*rel,p.x+hr*6,p.z-hr);o.vx=-hr*2.4;o.vz=0;o.spin=0
   return watch([o])
  },[type,rel,low])
  whole(s,`${type} ${rel} ${low?'느린 기기':'보통'}`)
 }
 // 2. 느린 기기에서 마흔 개를 한꺼번에 삼켜도 화면 안에서는 모두 감겨 든다
 const burst=await page.evaluate(()=>{
  stage(600,1);const hr=rad(S.mass),p=hole.position
  return watch(Array.from({length:40},(_,i)=>{const a=i*2.4,d=hr*(2.4+i*.09),o=spawnObj(['rock','planet','star','comet'][i%4],S.mass*(.02+.01*(i%5)),p.x+Math.cos(a)*d,p.z+Math.sin(a)*d);o.vx=-Math.cos(a)*hr*2;o.vz=-Math.sin(a)*hr*2;return o}))
 })
 burst.forEach((s,i)=>{assert.equal(s.loose,0,'몰린 먹이 '+i+' '+JSON.stringify(s));assert(s.skew<.02,'몰린 먹이 '+i+' 납작해짐')})
 // 3. 다시 흡입권에서 벗어난 천체는 원래 모양으로 돌아온다
 const back=await page.evaluate(()=>{
  stage(600,0);const hr=rad(S.mass),p=hole.position,o=spawnObj('giant',S.mass*.5,p.x+hr*4.4,p.z);o.vx=0;o.vz=0
  let bent=0;for(let i=0;i<14&&!o.eaten&&!S.feeds.length;i++){__acc.setTarget(p.x,p.z);S.vx=S.vz=0;__acc.step(.0168,16);bent=Math.max(bent,o.tide?.u.fall.value.x||0)}
  if(o.eaten||S.feeds.length)return {early:true}
  o.g.position.x=p.x+hr*40;o.vx=o.vz=0;for(let i=0;i<90;i++)__acc.step(.0168,16)
  return {bent,held:!!o.tide?.held,left:o.tide?.u.fall.value.x||0,skew:Math.abs(o.g.scale.x/o.g.scale.y-1)}
 })
 assert(!back.early&&back.bent>.02&&!back.held&&back.left===0&&back.skew<.001,JSON.stringify(back))
 // 4. 감기는 재질로 바뀌는 순간에 밝기나 모양이 튀지 않는다
 const swap=await page.evaluate(types=>types.map(type=>{
  stage(600,0);for(let i=0;i<40;i++)updateCamera(.05)
  const hr=rad(S.mass),p=hole.position,o=spawnObj(type,S.mass*.5,p.x+hr*7.5,p.z);o.vx=o.vz=0;__acc.step(.0168,16)
  const e=renderer.domElement,s=e.height/innerHeight,v=o.g.position.clone().project(cam),x=(v.x+1)/2*e.width,y=(1-v.y)/2*e.height,r=110*s
  const c=document.createElement('canvas');c.width=c.height=200;const g=c.getContext('2d',{willReadFrequently:true})
  const grab=()=>{render();g.clearRect(0,0,200,200);g.drawImage(e,x-r,y-r,2*r,2*r,0,0,200,200);return g.getImageData(0,0,200,200).data}
  const a=grab();aimTide(holdTide(o,true),o.g.position.x,o.g.position.z,o.g.scale.x);const b=grab()
  let sum=0,lit=0;for(let i=0;i<a.length;i+=4){sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);if(a[i]+a[i+1]+a[i+2]>120)lit++}
  clearTides();return [type,+(sum/120000).toFixed(2),lit]
 }),types.filter(t=>t!=='rival'))
 console.log(JSON.stringify(swap))
 for(const [type,gap,lit] of swap)assert(lit>150&&gap<1.2,type+' 바뀌는 순간 튐 '+gap+' '+lit)
 // 5. 구멍 가까이에서 삼킨 큰 천체도 굽이에서 접히지 않는다. 몸의 반폭 × 굽이가 1을 넘으면 안쪽 면이 뒤집힌다
 const folds=await page.evaluate(()=>{
  stage(600,0);const hr=rad(S.mass),p=hole.position,o=spawnObj('planet',S.mass*.4,p.x+hr*3,p.z),t=holdTide(o,true),out=[]
  const ss=THREE.MathUtils.smoothstep,mix=THREE.MathUtils.lerp,h=.004,at=x=>tideAt(t,x,new THREE.Vector3())
  for(const far of [6.4,4.7,3,2.2,1.7])for(const size of [.5,1,1.9]){
   aimTide(t,p.x+hr*far*.8,p.z+hr*far*.6,hr*size);t.u.lean.value=0
   const z=t.lag*2.3,w=t.u.fall.value.w;let worst=0
   for(let x=.01;x<.8;x+=.01){
    const a=at(x-h),b=at(x),c=at(x+h),vx=(c.x-a.x)/2/h,vz=(c.z-a.z)/2/h,ax=(c.x-2*b.x+a.x)/h/h,az=(c.z-2*b.z+a.z)/h/h,pace=Math.hypot(vx,vz)
    const slim=Math.min(1,Math.max(.2,1/Math.sqrt(mix(1,Math.max(1,pace*z/w),ss(x,-.3,.45)))))*mix(1.06,.34,ss(x,-.25,.7))
    worst=Math.max(worst,w*slim*Math.abs(vx*az-vz*ax)/pace**3)
   }
   const l=at(-1e-4),m=at(0),n=at(1e-4),one=m.clone().sub(l).normalize(),two=n.clone().sub(m).normalize()
   out.push([far,size,+worst.toFixed(2),+one.angleTo(two).toFixed(3)])
  }
  clearTides();return out
 })
 console.log('접힘',JSON.stringify(folds))
 for(const [far,size,fold,kink] of folds)assert(fold<1&&kink<.02,`거리 ${far} 크기 ${size}: 접힘 ${fold} 꺾임 ${kink}`)
 assert.deepEqual(errors,[])
 console.log('흡수 연출: '+types.length+'종 × 크기 2 × 기기 2, 한꺼번에 40개, 놓친 천체의 복원 통과')
}finally{await browser.close()}
