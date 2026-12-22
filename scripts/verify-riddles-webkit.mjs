// 미해결 난제: 암흑물질·이어진 웜홀·우주끈·거울 우주·화이트홀의 규칙과 보상, 가설 카드, 정리, 안내 문구 배치.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),base='http://127.0.0.1:3040/index.html?dev=1&lang='
const browser=await webkit.launch(),errors=[]
const open=async(size=[844,390],lang='ko')=>{
 const page=await browser.newPage({viewport:{width:size[0],height:size[1]},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)?r.fulfill({path:root+u.pathname}):r.abort()})
 await page.addInitScript(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)})
 await page.goto(base+lang)
 await page.evaluate(()=>{
  AU.muted=true
  window.stage=(mass=90)=>{
   const A=__acc;A.begin();A.hideOnboard();A.setSpawn(false);A.setMass(mass)
   for(let i=0;i<12;i++){A.step(.05);A.clearField();A.setMass(mass)}
   clearFeats();nemesis=null;nemPending=1e9;S.evT=1e9;S.energy=0;S.shield=0;S.invT=0;S.vx=S.vz=0;S.combo=0;if(choiceOpen)closeChoice();resetRunMessages();mouseActive=true;target.copy(hole.position)
   for(let i=0;i<90;i++)updateCamera(1/30)
  }
  // 한 장면씩 나아간다. aim 은 갈 곳, safe 는 무적 여부
  window.tick=(aim,safe=true)=>{
   mouseActive=true;const p=aim&&aim();if(p)target.set(p[0],0,p[1]);else target.copy(hole.position)
   if(safe)S.invT=Math.max(S.invT,.2);S.evT=1e9;nemPending=1e9;if(choiceOpen)closeChoice();__acc.step(.0166);updateCamera(.0166)
  }
  window.gap=(x,z)=>Math.hypot(x-hole.position.x,z-hole.position.z)/rad(S.mass)
 })
 return page
}
try{
 const page=await open()
 // 1. 암흑물질: 다섯 자리를 이으면 충전과 12초 흡입 강화, 놓치면 아무것도 없다
 const dark=await page.evaluate(()=>{
  const out=[]
  for(const mass of [8,90,900]){
   stage(mass);const far=()=>{const o=spawnObj('planet',S.mass*.1,hole.position.x+rad(S.mass)*20,hole.position.z);tick();releaseObj(o);return S.pullReach/rad(S.mass)},reach=far()
   __acc.fireEvent('dark');const first=gap(meet.x,meet.z);let n=0,hops=[],last=0
   while(meet&&n++<4000){tick(()=>meet&&[meet.x,meet.z]);if(meet&&meet.path.length!==last){last=meet.path.length;hops.push(gap(meet.x,meet.z))}}
   const solved=__acc.solved(),wide=far()
   out.push({mass,first,near:Math.min(...hops),secs:+(n*.016).toFixed(1),keys:solved.keys,halo:solved.halo,energy:S.energy,wider:+(wide/reach).toFixed(2),web:solved.web})
  }
  stage();__acc.fireEvent('dark');let n=0;while(meet&&n++<900)tick()
  return {out,lost:{secs:n*.016,n:S.solved,energy:S.energy}}
 })
 for(const r of dark.out){assert.deepEqual(r.keys,['dark'],JSON.stringify(r));assert(r.halo>11.5&&r.energy===1&&r.web,JSON.stringify(r));assert(r.first>5&&r.near>5,'머리 위에 나타나지 않는다 '+JSON.stringify(r));assert(r.wider>1.3,JSON.stringify(r));assert(r.secs<32,JSON.stringify(r))}
 assert.equal(dark.lost.n,0);assert(dark.lost.secs>8.5&&dark.lost.secs<9.6,JSON.stringify(dark.lost))
 // 2. 이어진 문: 속도를 지니고 반대편으로 나오고, 나온 자리에서 되돌아가지 않으며, 세 번이면 닫힌다
 const gate=await page.evaluate(()=>{
  stage();__acc.openGate(40,0,-60,30);const [a,b]=feats,out=[],r0=a.r
  let n=0;while(feats.includes(a)&&n++<3000){
   const before=S.wormCount,from=[hole.position.x,hole.position.z],v=Math.hypot(S.vx,S.vz)
   const aim=[a,b].filter(f=>feats.includes(f)&&!f.hot).sort((p,q)=>p.g.position.distanceTo(hole.position)-q.g.position.distanceTo(hole.position))[0]
   tick(()=>aim?[aim.g.position.x,aim.g.position.z]:[hole.position.x+200,hole.position.z])
   if(S.wormCount>before)out.push({jump:Math.hypot(hole.position.x-from[0],hole.position.z-from[1]),kept:Math.hypot(S.vx,S.vz)/Math.max(1,v),r:a.r/r0,stay:S.wormCount})
  }
  const left=feats.length,keys=__acc.solved().keys
  // 문 앞에 가만히 서 있어도 되돌아가지 않는다
  stage();__acc.openGate(30,0,-60,30);n=0;while(!S.wormCount&&n++<900)tick(()=>[feats[0].g.position.x,feats[0].g.position.z])
  for(let i=0;i<120;i++)tick()
  return {out,left,keys,idle:S.wormCount}
 })
 assert.equal(gate.out.length,3,JSON.stringify(gate));assert(gate.out.every(o=>o.jump>40&&o.kept>.8&&o.kept<1.3),JSON.stringify(gate));assert(gate.out[1].r<gate.out[0].r,'지날수록 좁아진다');assert.equal(gate.left,0);assert.deepEqual(gate.keys,['gate']);assert.equal(gate.idle,1)
 // 3. 바짝 쫓던 포식자는 잘린다. 별일 때는 먹을 수 있는 행성으로 흩어지고, 멀리 있던 포식자는 그대로다
 const shear=await page.evaluate(()=>{
  const run=(mass,behind)=>{
   stage(mass);const hr=rad(S.mass);__acc.openGate(hr*4,0,-hr*30,hr*8);const o=spawnObj('rival',S.mass*2.2,hole.position.x-hr*behind,hole.position.z);o.vx=o.vz=0
   let n=0;while(!S.wormCount&&n++<600)tick(()=>[feats[0].g.position.x,feats[0].g.position.z])
   const near=objects.filter(q=>!q.eaten&&gap(q.g.position.x,q.g.position.z)<14)
   return {cut:S.sheared||0,food:near.filter(canConsume).length,mass:+(o.mass/S.mass).toFixed(2),gone:o.eaten||!objects.includes(o),gates:feats.length}
  }
  return {hole:run(200,5),star:run(12,5),far:run(200,40)}
 })
 assert.equal(shear.hole.cut,1,JSON.stringify(shear));assert(shear.hole.mass<=.87&&shear.hole.food>=1&&shear.hole.gates===0,JSON.stringify(shear))
 assert.equal(shear.star.cut,1);assert(shear.star.gone&&shear.star.food>=3,JSON.stringify(shear));assert.equal(shear.far.cut,0);assert.equal(shear.far.gates,2)
 // 4. 우주끈: 넘나드는 것은 질량을 지킨 채 둘로 갈라지고, 스치면 최대 12%, 대시로는 무사히 넘는다
 const cord=await page.evaluate(()=>{
  stage(200);__acc.fireEvent('string');objects.slice().forEach(releaseObj)
  const hr=rad(S.mass);let n=0;while(meet.beat<1&&n++<200)tick(()=>[meet.x,meet.z],false)
  const o=spawnObj('rival',S.mass*2,meet.x+hr*16,meet.z);o.vx=o.vz=0;tick(()=>[meet.x,meet.z]);const whole=o.mass
  o.g.position.set(meet.x+hr*3,0,meet.z);tick(()=>[meet.x,meet.z]);const parts=objects.filter(q=>q.type==='rival'&&!q.eaten),split={n:parts.length,sum:+(parts.reduce((s,q)=>s+q.mass,0)/whole).toFixed(3),stun:parts.every(q=>q.jetStun>0)}
  objects.slice().forEach(releaseObj)
  const from=S.mass;let hurts=0,worst=0,last=S.mass;S.invT=0;n=0
  while(meet&&hurts<1&&n++<900){tick(()=>[hole.position.x+300,hole.position.z],false);if(last-S.mass>S.mass*.03)hurts++,worst=(last-S.mass)/last;last=S.mass}
  const back=S.vx<0
  // 무적(대시)일 때는 잃지 않고 나간다
  stage(200);__acc.fireEvent('string');objects.slice().forEach(releaseObj);const m0=S.mass;n=0;while(meet&&meet.within&&n++<900)tick(()=>[hole.position.x+300,hole.position.z])
  const free={out:!!meet&&!meet.within,loss:1-S.mass/m0};while(meet&&n++<2000)tick(()=>[hole.position.x+300,hole.position.z]);const outside=__acc.solved().n
  // 끝까지 안에 있으면 풀린 것으로 친다
  stage(200);__acc.fireEvent('string');objects.slice().forEach(releaseObj);n=0;S.energy=0;while(meet&&n++<2000)tick(()=>meet&&[meet.x,meet.z],false)
  return {split,hurts,worst:+worst.toFixed(3),back,free,outside,done:__acc.solved().keys,energy:S.energy,secs:+(n*.016).toFixed(1)}
 })
 assert(cord.split.n===2&&Math.abs(cord.split.sum-1)<.01&&cord.split.stun,JSON.stringify(cord));assert.equal(cord.hurts,1);assert(cord.worst<=.125&&cord.back,JSON.stringify(cord));assert(cord.free.out&&cord.free.loss<.08,JSON.stringify(cord));assert.equal(cord.outside,0)
 assert.deepEqual(cord.done,['string'],JSON.stringify(cord));assert.equal(cord.energy,1);assert(cord.secs>12&&cord.secs<14)
 // 5. 거울 우주: 좌우가 뒤집힌 내가 따로 먹고, 만나면 전부 시간이 다 되면 절반을 돌려준다
 const mirror=await page.evaluate(()=>{
  const run=(join,mass=90)=>{
   stage(mass);__acc.fireEvent('mirror');let n=0,sym=0;for(let i=0;i<40;i++)tick()
   for(let i=0;i<7;i++)spawnObj('planet',S.mass*.1,meet.x+Math.cos(i)*rad(S.mass)*1.2,meet.z+Math.sin(i)*rad(S.mass)*1.2)
   while(meet&&meet.got<6&&n++<200){tick();if(meet)sym=Math.max(sym,Math.abs((meet.flat?meet.x+hole.position.x:meet.z+hole.position.z)-2*meet.axis))}
   if(!meet)return null
   const pot=meet.pot,got=meet.got,m0=S.mass;objects.slice().forEach(releaseObj);let top=S.mass
   while(meet&&n++<3000){const was=S.mass;tick(()=>meet&&join&&(meet.flat?[meet.axis,hole.position.z]:[hole.position.x,meet.axis]));if(!meet)top=S.mass-was}
   return {got,sym,back:+(top/pot).toFixed(2),keys:__acc.solved().keys,energy:S.energy,shown:reflection.visible}
  }
  const all=run(true),half=run(false),star=run(true,12)
  // 거울상이 더 가까우면 포식자는 거울상을 쫓고, 거울상이 삼켜지면 모은 질량을 잃는다
  stage(90);__acc.fireEvent('mirror');for(let i=0;i<100;i++)tick();meet.pot=20
  const o=spawnObj('rival',S.mass*2,meet.x+(meet.flat?0:rad(S.mass)*9),meet.z+(meet.flat?rad(S.mass)*9:0)),d0=o.g.position.distanceTo(reflection.position),m0=S.mass;let n=0
  while(meet&&n++<900)tick()
  return {all,half,star,lure:{secs:n*.016,lost:!meet,closed:!reflection.visible,grew:S.mass>m0*1.01,n:S.solved,d0}}
 })
 for(const r of [mirror.all,mirror.star]){assert(r.sym<1e-6&&r.got>=6,JSON.stringify(mirror));assert(Math.abs(r.back-1)<.06,'만나면 전부 '+JSON.stringify(mirror));assert.deepEqual(r.keys,['mirror']);assert.equal(r.energy,1);assert.equal(r.shown,false)}
 assert(Math.abs(mirror.half.back-.5)<.06,'시간이 다 되면 절반 '+JSON.stringify(mirror));assert.deepEqual(mirror.half.keys,[])
 assert(mirror.lure.lost&&mirror.lure.closed&&!mirror.lure.grew&&mirror.lure.n===0&&mirror.lure.secs<14,JSON.stringify(mirror.lure))
 // 6. 화이트홀: 다가오는 것을 밀어내고, 고리 안에서 버티면 별 열두 개를 내놓는다
 const white=await page.evaluate(()=>{
  stage(200);__acc.fireEvent('white');const hr=rad(S.mass),near=gap(meet.x,meet.z),rock=spawnObj('planet',S.mass*.05,meet.x-hr*4,meet.z);rock.vx=rock.vz=0
  const d0=Math.hypot(rock.g.position.x-meet.x,rock.g.position.z-meet.z);for(let i=0;i<60;i++)tick(()=>[hole.position.x+(hole.position.x-meet.x),hole.position.z+(hole.position.z-meet.z)])
  const pushed=rock.eaten?0:Math.hypot(rock.g.position.x-meet.x,rock.g.position.z-meet.z)/d0
  objects.slice().forEach(releaseObj);const idle=meet?meet.fill:-1;let n=0
  while(meet&&n++<2000)tick(()=>meet&&[meet.x,meet.z])
  const born=objects.filter(o=>o.type==='star'&&!o.eaten).length,keys=__acc.solved().keys,energy=S.energy
  stage(200);__acc.fireEvent('white');n=0;while(meet&&n++<2000)tick()
  return {near,pushed,idle,born,keys,energy,secs:+(n*.016).toFixed(1),drift:__acc.solved().n}
 })
 assert(white.near>7&&white.pushed>1.15&&white.idle===0,JSON.stringify(white));assert(white.born>=8,JSON.stringify(white));assert.deepEqual(white.keys,['white']);assert.equal(white.energy,1);assert(white.secs>23.8&&white.secs<24.3&&white.drift===0,JSON.stringify(white))
 // 7. 가설: 처음 풀었을 때만 두 장을 묻고, 고른 답은 그 판에 바로 듣는다. 결과 화면에 남는다
 const cards=await page.evaluate(()=>{
  const out=[],stat={wimp:()=>boonMul('pull'),pbh:()=>boonMul('merge'),superstring:()=>boonMul('spd'),mirrormatter:()=>boonMul('cwin'),bounce:()=>boonMul('acc'),leak:()=>boonMul('evap'),cpt:()=>S.shield}
  for(const key of Object.keys(THEORIES))for(const i of [0,1]){
   stage();const id=THEORIES[key].cards[i].id,was=stat[id]?.()||0;__acc.choiceReal(true)
   solveRiddle(key);const early=choiceOpen;let n=0;S.evT=1e9;nemPending=1e9
   while(!choiceOpen&&n++<200){S.invT=9;__acc.step(.0166)}
   const shown={pair:$('choice').classList.contains('pair'),n:$('choiceWrap').children.length,ask:$('choiceTitle').textContent}
   $('choiceWrap').children[i].click();const now=stat[id]?.()||0
   solveRiddle(key);const again=theory;__acc.choiceReal(false)
   if(id==='epr'){S.energy=0;__acc.openGate(14,0,-60,20);n=0;while(!S.wormCount&&n++<400)tick(()=>[feats[0].g.position.x,feats[0].g.position.z])}
   const via=S.energy,line=(__acc.gameOver(),$('overRiddle').textContent)
   out.push({id,early,secs:+(n*.016).toFixed(1),shown,changed:now!==was,again:!!again,via,line,hidden:$('overRiddle').hidden})
  }
  stage();__acc.gameOver();return {out,none:$('overRiddle').hidden}
 })
 assert.equal(cards.out.length,10)
 for(const c of cards.out){assert(!c.early&&!c.again&&c.shown.pair&&c.shown.n===2&&c.shown.ask,JSON.stringify(c));assert(!c.hidden&&/푼 난제 2 · 고른 가설 \S/.test(c.line),c.line);if(['exotic','epr','defect'].includes(c.id))continue;assert(c.changed,JSON.stringify(c))}
 assert(cards.out.find(c=>c.id==='epr').via>=.5);assert.equal(cards.none,true)
 // 8. 「식으며 생긴 금」은 대시로 부딪힌 포식자를 깎고, 「음의 에너지」는 문을 지난 뒤 3초를 지켜 준다
 const act=await page.evaluate(()=>{
  const hit=on=>{stage(200);if(on)S.boons.push(THEORIES.string.cards[0]);const hr=rad(S.mass),o=spawnObj('rival',S.mass*2.5,hole.position.x+hr*6,hole.position.z),m=o.mass;S.energy=1;target.set(hole.position.x+300,0,hole.position.z);tick(()=>[hole.position.x+300,hole.position.z]);doSurge();for(let i=0;i<70;i++)tick(()=>[hole.position.x+300,hole.position.z]);return +(o.mass/m).toFixed(2)}
  const door=on=>{stage(200);if(on)S.boons.push(THEORIES.gate.cards[0]);__acc.openGate(30,0,-80,0);let n=0;while(!S.wormCount&&n++<400){S.invT=0;tick(()=>[feats[0].g.position.x,feats[0].g.position.z],false)}return +S.invT.toFixed(1)}
  return {plain:hit(false),cut:hit(true),short:door(false),long:door(true)}
 }).catch(e=>({error:e.message}))
 assert(!act.error,act.error);assert(act.short<=.8&&act.long>2.8,JSON.stringify(act));assert(act.plain>.95&&act.cut<.7,JSON.stringify(act))
 // 9. 차례: 난제와 조우가 번갈아 나오고, 못 본 난제가 먼저이며, 별일 때는 갈 수 있는 것만 나온다
 const deal=await page.evaluate(()=>{
  const seen=(mass,form,t,known=[])=>{stage(mass);CODEX.seen.clear();for(const k of known)CODEX.seen.add(k);S.formIdx=form;S.t=t;deck=[];lastMeet='';const out=[];for(let i=0;i<60;i++){const k=dealEvent();lastMeet=k;out.push(k)}return out}
  return {hole:seen(200,2,80),star:seen(12,1,30),fresh:Array.from({length:12},()=>seen(200,2,80,['darkmatter','wormhole','cosmicstring','mirror'])[0])}
 })
 const odd=['dark','gate','string','mirror','white']
 assert(odd.every(k=>deal.hole.slice(0,11).includes(k)),'한 벌 안에 다섯이 모두 나온다 '+deal.hole.slice(0,11));assert(deal.star.every(k=>!['string','white','twins'].includes(k)));assert(odd.slice(0,2).every(k=>deal.star.includes(k))&&deal.star.includes('mirror'))
 for(const list of [deal.hole,deal.star]){assert(list.every((k,i)=>!i||k!==list[i-1]));const n=list.filter(k=>odd.includes(k)).length;assert(n>=20&&n<=36,'난제 비율 '+n+' '+list)}
 assert(deal.fresh.every(k=>k==='white'),'못 본 난제가 먼저 '+deal.fresh)
 // 10. 도중에 다시 시작하거나 죽어도 남는 것이 없고, 되풀이해도 자원이 늘지 않는다
 const clean=await page.evaluate(()=>{
  const rows=Object.keys(RIDDLES).map(k=>{
   const shown=()=>riddleFx.visible||reflection.visible||strand.visible||lensMat.uniforms.warp.value.w!==0||lensMat.uniforms.fold.value.w!==0
   stage(200);__acc.fireEvent(k);for(let i=0;i<60;i++)tick();render();const on=shown()
   __acc.begin();render();const again=!meet&&!theory&&!shown()&&!feats.some(f=>f.twin&&f.life<30)
   stage(200);__acc.fireEvent(k);for(let i=0;i<60;i++)tick();__acc.gameOver();__acc.begin();render()
   return [k,on,again,!meet&&!shown()]
  })
  const loop=()=>{for(const k of Object.keys(RIDDLES)){stage(200);__acc.fireEvent(k);for(let i=0;i<30;i++)tick();render()}stage(200);render();return [renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.programs.length]}
  loop();loop();const a=loop();for(let i=0;i<6;i++)loop();return {rows,a,b:loop()}
 })
 for(const row of clean.rows)assert.deepEqual(row.slice(1),[true,true,true],JSON.stringify(row))
 assert.deepEqual(clean.b,clean.a,'자원 수 '+JSON.stringify([clean.a,clean.b]))
 await page.close()
 // 11. 카드·안내 줄·결과 줄이 어느 화면에서도 잘리지 않는다
 const over=[]
 for(const lang of ['ko','en'])for(const size of [[844,390],[667,375],[568,320],[393,852],[320,568],[768,1024],[1280,720]]){
  const view=await open(size,lang)
  over.push(...await view.evaluate(async size=>{
   await document.fonts.ready;const still=document.createElement('style');still.textContent='*{transition:none!important;animation:none!important}';document.head.append(still)
   const bad=[],spill=(el,tag)=>{const r=el.getBoundingClientRect();if(!r.width||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)bad.push('화면 밖 '+tag);if(el.scrollWidth>el.clientWidth+1)bad.push('넘침 '+tag)}
   for(const k of Object.keys(THEORIES)){stage();__acc.choiceReal(true);__acc.askTheory(k);for(const s of ['.ct','.cs','.cnm','.csum','.cwhy'])document.querySelectorAll('#choice '+s).forEach(el=>spill(el,k+s));const [a,b]=[...document.querySelectorAll('#choice .cc')].map(e=>e.getBoundingClientRect());if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)bad.push('겹침 '+k);closeChoice();__acc.choiceReal(false)}
   for(const k of Object.keys(RIDDLES)){stage(200);__acc.fireEvent(k);tick();hud();const el=$('drain');if(!el.textContent)bad.push('빈 줄 '+k);spill(el,'안내 '+k+' '+el.textContent)}
   return bad.map(b=>size+' '+b)
  },size).then(b=>b.map(x=>lang+' '+x)))
  await view.close()
 }
 assert.deepEqual(over,[])
 assert.deepEqual(errors,[])
 console.log('난제 확인 통과',JSON.stringify({암흑물질초:dark.out.map(r=>r.secs),우주끈손실:cord.worst,거울:[mirror.all.back,mirror.half.back],화이트홀별:white.born,자원:clean.b}))
}finally{await browser.close()}
