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
 // 실제 오디오 그래프와 게임 난수의 경계를 확인한다. f32 파일은 청취 비교 때만 저장한다.
 const result=await page.evaluate(async()=>{
  const rows=[]
  // 구운 소리를 받았을 때와 못 받아 합성음으로 대신할 때를 모두 잰다.
  AU.useTape(await new OfflineAudioContext(2,1,44100).decodeAudioData(await(await fetch('sound.mp3')).arrayBuffer()))
  const tape=AU.tape
  for(const baked of [true,false])for(const rate of [44100,48000])for(const muted of [false,true]){
   AU.tape=baked?tape:null
   const reference=new OfflineAudioContext(1,rate*8,rate)
   const bed=reference.createGain()
   bed.gain.value=.85;bed.connect(reference.destination)
   Object.assign(AU,{ac:reference,master:bed,muted,amb:[],bed:null,soundSeed:417})
   if(!muted)AU.startAmbient()
   const ambient=(await reference.startRendering()).getChannelData(0)
   AU.stopAmbient()
   const ac=new OfflineAudioContext(1,rate*8,rate)
   const master=ac.createGain()
   master.gain.value=.85;master.connect(ac.destination)
   Object.assign(AU,{ac,master,muted,amb:[],soundSeed:417,wind:null,eatAt:0,sinkAt:0,drawAt:0,chordAt:0})
   const random=Math.random
   let draws=0,seed=87
   const events=[
    [.08,()=>AU.ui()],[.34,()=>AU.drawIn(.4)],
    ...[1,2,3,4,5,6].map(i=>[.54+i*.28,()=>AU.eat(i,i*.1,i===6)]),
    [3,()=>AU.tierUp()],[4.17,()=>AU.nearMiss()],[4.6,()=>AU.turn()],
    [5.35,()=>AU.surge()],[5.93,()=>AU.swallow()],[6.42,()=>AU.boom()],[7.2,()=>AU.evap()]
   ]
   const dispatch=fn=>{
    try{Math.random=()=>{draws++;return (seed=seed*16807%2147483647)/2147483647};fn()}finally{Math.random=random}
   }
   dispatch(()=>{if(!muted)AU.startAmbient()})
   for(const [t,fn] of events)ac.suspend(t).then(()=>{try{dispatch(fn)}finally{ac.resume()}})
   const mix=(await ac.startRendering()).getChannelData(0)
   const peak=mix.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
   const fx=mix.map((v,i)=>v-ambient[i])
   const rms=(a,b)=>{
    const samples=fx.subarray(Math.round(a*rate),Math.round(b*rate))
    return Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length)
   }
   const levels=events.map(([t])=>rms(t,t+.13))
   const silence=rms(0,.06)
   rows.push({baked,rate,muted,draws,peak,lowest:Math.min(...levels),silence})
   if(baked&&!muted&&rate===48000){
    const bytes=new Uint8Array(mix.buffer),blocks=[]
    for(let i=0;i<bytes.length;i+=16384)blocks.push(String.fromCharCode(...bytes.subarray(i,i+16384)))
    window.combat=btoa(blocks.join(''))
   }
   AU.stopAmbient()
  }
  return rows
 })
 console.table(result)
 if(process.argv[3]){
  const {writeFile}=await import('node:fs/promises')
  await writeFile(process.argv[3],Buffer.from(await page.evaluate(()=>window.combat),'base64'))
 }
 assert.deepEqual(errors,[])
 for(const r of result){
  assert.equal(r.draws,0,'음향이 전투 난수열을 바꿈')
  if(r.muted)assert.equal(r.peak,0)
  else assert(r.peak<.4&&r.silence<.00001&&r.lowest>.001)
 }
}finally{await browser.close()}
