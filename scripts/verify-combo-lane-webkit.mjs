// 연쇄 표시가 목표 줄 아래 안내·포식자 표시와 겹치지 않는지, 떠오르는 점수가 연쇄 표시를 지나가지 않는지, 조석 고리가 내 블랙홀 안에 비치지 않는지 본다.
// 실행: node scripts/verify-combo-lane-webkit.mjs [index.html이 든 폴더]
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),base='http://127.0.0.1:3041/'
const SIZES=[[821,462],[907,510],[1077,606],[1216,684],[568,320],[640,360],[667,375],[740,360],[800,441],[800,450],[844,390],[853,480],[880,495],[915,412],[932,430],[960,440],[1024,768]]
const browser=await webkit.launch(),errors=[],bad=[]
async function open(width,height,lang){
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(/^https?:/,r=>{const f=join(root,new URL(r.request().url()).pathname.slice(1)||'index.html');return existsSync(f)?r.fulfill({path:f}):r.abort()})
 await page.addInitScript(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);let now=0;performance.now=()=>now;window.__tick=d=>{now+=d};localStorage.setItem('acc_runs','9')})
 await page.goto(base+'?dev=1&lang='+lang);await page.waitForFunction(()=>window.__acc)
 return page
}
try{
 const jobs=['ko','en'].flatMap(lang=>SIZES.map(size=>[lang,...size]))
 await Promise.all(Array.from({length:5},async()=>{for(let job;job=jobs.shift();){const [lang,width,height]=job
  const page=await open(width,height,lang)
  const got=await page.evaluate(async()=>{
   AU.muted=true;begin();__acc.hideOnboard();NO_SPAWN=true;choiceSkip=true;for(const o of objects.slice())releaseObj(o)
   S.formIdx=2;applyForm(2);S.mass=S.peak=320;S.invT=99;S.t=20
   await document.fonts.ready
   for(let i=0;i<4;i++){__tick(16);S.combo=28;S.comboAt=performance.now();S.evapFloor=1;__acc.step(1/60);hud()}
   const box=id=>{const range=document.createRange();range.selectNodeContents($(id));const r=range.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}}
   const combo=box('combo'),hit=q=>Math.min(combo.r,q.r)-Math.max(combo.l,q.l)>0&&Math.min(combo.b,q.b)-Math.max(combo.t,q.t)>0
   const apex=$('apex');apex.className='on hunt';apex.textContent='☠ ▸ 128'
   // 떠오르는 점수를 화면 세 높이에서 띄워 사라질 때까지 연쇄 표시와 겹친 가장 진한 순간을 잰다
   let ink=0;for(const up of [.35,.15,-.1]){const v=new THREE.Vector3(0,up,.5).unproject(cam),el=popup(v,'+128','#fff')
    while(el?.isConnected){const q=el.getBoundingClientRect(),c=box('combo');if(Math.min(c.r,q.right)-Math.max(c.l,q.left)>0&&Math.min(c.b,q.bottom-3)-Math.max(c.t,q.top+3)>0)ink=Math.max(ink,el.style.opacity===''?1:+el.style.opacity);await new Promise(f=>setTimeout(f,8))}}
   return {ink,combo,text:[$('combo').textContent,$('drain').textContent,S.combo,S.alive],shown:$('combo').textContent.includes('28')&&$('drain').textContent.length>0,hits:['drain','objectiveName','objectiveAt','apex','sval'].filter(id=>hit(box(id)))}
  })
  assert(got.shown,[lang,width,height,'연쇄와 안내가 함께 떠야 한다',JSON.stringify(got.text)].join(' '))
  if(got.ink>.12)bad.push([lang,width+'×'+height,'떠오르는 점수가 연쇄 표시와 겹침',got.ink.toFixed(2)].join(' '))
  if(got.hits.length)bad.push([lang,width+'×'+height,...got.hits].join(' '))
  await page.context().close()
 }}))
 // 고리의 조인 몫이 시작되는 쪽(나를 향한 쪽)에서 블랙홀 안 화소를 읽는다. 고리를 끈 그림과 같아야 한다.
 const page=await open(844,390,'ko')
 const leak=await page.evaluate(()=>{
  AU.muted=true;begin();__acc.hideOnboard();NO_SPAWN=true;choiceSkip=true;for(const o of objects.slice())releaseObj(o)
  S.formIdx=2;applyForm(2);S.mass=S.peak=400;S.invT=0;S.t=20;S.tearSeen=true
  const o=spawnObj('rival',900,0,0);o.vx=o.vz=0
  const [a,b]=tearBand(o,rad(S.mass)*FORMS[2].mouth,rad(S.mass)),d=a+(b-a)*.5
  for(let i=0;i<26;i++){o.g.position.set(hole.position.x-d,0,hole.position.z);o.vx=S.vx;o.vz=S.vz;target.copy(hole.position);__tick(16);cam.updateMatrixWorld();__acc.step(1/60)}
  const gl=renderer.getContext(),read=()=>{render();const c=orbitDisc.value,r=Math.floor(c.z*.8),x=Math.round(c.x-r),y=Math.round(c.y-r),n=r*2,px=new Uint8Array(n*n*4);gl.readPixels(x,y,n,n,gl.RGBA,gl.UNSIGNED_BYTE,px);return {px,n,r}}
  const on=read(),ring=tearRing.visible&&tear&&tear.p>.1;const shown=tearRing.material.visible;tearRing.material.visible=false;const off=read();tearRing.material.visible=shown
  let worst=0;for(let j=0;j<on.n;j++)for(let i=0;i<on.n;i++)if(Math.hypot(i-on.r,j-on.r)<on.r)for(let k=0;k<3;k++){const at=(j*on.n+i)*4+k;worst=Math.max(worst,Math.abs(on.px[at]-off.px[at]))}
  // 조인 몫의 두 끝에서 바로 앞과 바로 뒤의 밝기 차이. 블랙홀에 가린 몫은 잠시 풀고 잰다
  const u=tearRing.material.uniforms,keep=orbitDisc.value.z,k=u.k.value,at=.9+(u.inner.value-.9)*k*k*(3-2*k),v=new THREE.Vector3(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
  const spot=()=>[-.012,.012,k*6.2831853-.012,k*6.2831853+.012].map(e=>{v.set(Math.cos(u.turn.value+e)*at,Math.sin(u.turn.value+e)*at,0);tearRing.localToWorld(v).project(cam);const px=new Uint8Array(4*25);gl.readPixels(Math.round((v.x+1)/2*W)-2,Math.round((v.y+1)/2*H)-2,5,5,gl.RGBA,gl.UNSIGNED_BYTE,px);let m=0;for(let i=0;i<25;i++)m+=px[i*4]+px[i*4+1]+px[i*4+2];return m/75})
  let lit,dark;orbitDisc.value.z=0;for(const show of [true,false]){tearRing.material.visible=show;orbitDisc.value.z=0;renderer.render(scene,cam);const s=spot();if(show)lit=s;else dark=s}tearRing.material.visible=shown;orbitDisc.value.z=keep
  return {ring,worst,size:on.n,k,edge:Math.max(...[0,2].map(i=>Math.abs((lit[i+1]-dark[i+1])-(lit[i]-dark[i]))))}
 })
 assert(leak.ring&&leak.size>12,JSON.stringify(leak))
 if(leak.worst>6)bad.push('블랙홀 안에 고리가 비침 '+leak.worst)
 if(leak.edge>14)bad.push('고리 끝이 잘려 보임 '+leak.edge.toFixed(1))
 assert.deepEqual(bad,[]);assert.deepEqual(errors,[])
 console.log('연쇄 표시 '+SIZES.length*2+'화면, 블랙홀 안 비침 '+leak.worst+', 고리 끝 단차 '+leak.edge.toFixed(1)+' 통과')
}finally{await browser.close()}
