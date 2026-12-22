// 실제 포식자 판정 뒤의 마스터 출력. 단독, 유입·흡수·배경음 동시, 방향 교체와 음소거를 검사한다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:880,height:411},hasTouch:true})
 const origin='http://127.0.0.1:3040',errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(url.origin!==origin||!['/','/three.min.js','/sound.mp3'].includes(url.pathname))return route.abort()
   return route.fulfill({path:resolve(process.argv[2]||'.',url.pathname==='/'?'index.html':url.pathname.slice(1))})
 })
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
 await page.goto(origin+'/?dev=1&lang=ko')
 const result=await page.evaluate(async()=>{
   AU.muted=true
   __acc.begin();__acc.hideOnboard()
   Object.assign(S,{mass:4300,formIdx:2,tierIdx:2,t:40,invT:0,waveUntil:0,surgeT:0,vx:0,vz:0})
   for(const o of objects.slice())releaseObj(o)
   __acc.spawn('rival',8200,0,0)
   const hunter=objects.at(-1)
   const rows=[]
  // 구운 소리를 받았을 때와 못 받아 합성음으로 대신할 때를 모두 잰다.
  AU.useTape(await new OfflineAudioContext(2,1,44100).decodeAudioData(await(await fetch('sound.mp3')).arrayBuffer()))
  const tape=AU.tape
   for(const baked of [true,false])for(const rate of [44100,48000])for(const mode of ['solo','mix','flip','exit','mute','mono'])for(const side of [-1,0,1])for(const combo of (mode==='mix'?[1,2,3,4,5,6]:[1])){
    AU.tape=baked?tape:null
    let seed=527
    Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
    const ac=new OfflineAudioContext(2,Math.ceil(.44*rate),rate)
    if(mode==='mono')Object.defineProperty(ac,'createStereoPanner',{value:undefined})
    const master=ac.createGain()
    master.gain.value=.85;master.connect(ac.destination)
    Object.assign(AU,{ac,master,muted:mode==='mute',wind:null,amb:[],eatAt:0,drawAt:0})
    Object.assign(S,{intercept:null,lastHunter:null,nextAlert:0})
    if(mode==='mix'){
      AU.startAmbient();AU.drawIn(.7);AU.eat(combo,.65)
    }
    const place=x=>{
      hunter.g.position.set(x*32,0,x?0:-32)
      hunter.vx=-x*14;hunter.vz=x?0:14
      syncRings()
      if(S.intercept!==hunter)throw Error('선정된 위협 불일치')
    }
    place(side)
    if(mode==='flip'||mode==='exit'){
      const suspended=ac.suspend(.075)
      const playing=ac.startRendering()
      await suspended
      if(mode==='exit'){
        hunter.g.position.set(300,0,0)
        syncRings()
        if(S.intercept!==null)throw Error('경보 해제 실패')
      }else place(-side)
      await ac.resume()
      rows.push(report(await playing,mode,side))
    }else rows.push(report(await ac.startRendering(),mode,side))
    function report(buf,mode,x){
      const l=buf.getChannelData(0),r=buf.getChannelData(1)
      let peak=0
      for(let i=0;i<l.length;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      function db(a,b){
        let ll=0,rr=0
        for(let i=Math.round(a*rate);i<Math.round(b*rate);i++){ll+=l[i]*l[i];rr+=r[i]*r[i]}
        return 10*Math.log10((rr+1e-14)/(ll+1e-14))
      }
      const rest=Math.max(...l.slice(Math.ceil(rate*.14)).map(Math.abs),...r.slice(Math.ceil(rate*.14)).map(Math.abs))
      return {baked,mode,rate,combo,side:x,peak,rest,first:db(0,.07),full:db(0,.125),tail:db(.125,.25)}
    }
   }
   return rows
 })
 assert.deepEqual(errors,[])
 for(const baked of [true,false])for(const mode of ['solo','mix','flip','exit','mute','mono']){
   const subset=result.filter(x=>x.baked===baked&&x.mode===mode&&x.side)
   console.log(baked?'구운 소리':'대체음',mode,'최소 방향차',Math.min(...subset.map(x=>x.side*x.full)).toFixed(2),
     '후반',Math.min(...subset.map(x=>x.side*x.tail)).toFixed(2),'최고 피크',Math.max(...subset.map(x=>x.peak)).toFixed(3))
 }
 for(const r of result){
   assert(r.peak<1)
   if(r.mode==='mute'){assert.equal(r.peak,0);continue}
   assert(r.peak>.01)
   if(r.mode==='exit'){assert(r.rest<.0001);continue}
   // 배경과 잔향은 넓게 퍼져 있어 함께 울릴 때는 가운데가 완전히 같지 않다.
   if(!r.side||r.mode==='mono'){assert(Math.abs(r.full)<(r.mode==='mix'?.6:.01),JSON.stringify(r));continue}
   if(r.mode==='flip'){assert(r.side*r.first>3&&r.side*r.tail< -3);continue}
   assert(r.side*r.full>=(r.mode==='mix'?2:5),JSON.stringify(r))
 }
}finally{await browser.close()}
