// 게임에서 일어나는 모든 사건이 구운 소리를 쓰는지 확인한다.
// 표에 없는 이름을 부르거나, 쓰지 않는 소리가 남거나, 전자음이 새어 나오거나, 같은 변주가 잇달아 나오면 떨어진다.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=new URL('../',import.meta.url)
const server=createServer(async(q,r)=>{try{const p=q.url.split('?')[0];r.end(await readFile(new URL('.'+(p==='/'?'/index.html':p),root)))}catch{r.statusCode=404;r.end()}}).listen(0,'127.0.0.1')
await new Promise(ok=>server.once('listening',ok))
const browser=await webkit.launch()
try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
 await page.goto(`http://127.0.0.1:${server.address().port}/?dev=1&lang=ko`)
 const r=await page.evaluate(async()=>{
  AU.useTape(await new OfflineAudioContext(2,1,44100).decodeAudioData(await(await fetch('sound.mp3')).arrayBuffer()))
  const ac=new OfflineAudioContext(2,44100,44100),master=ac.createGain()
  master.connect(ac.destination)
  Object.assign(AU,{ac,master,muted:false,amb:[],bed:null})
  const used=new Set(),raw=[],seen={},repeats=[]
  let now=''
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(when,at,...rest){
   if(this.buffer===AU.tape){
    const name=Object.keys(AU.SOUND).find(k=>Math.abs(AU.SOUND[k][0]+AU.lead-at)<.002),base=name.replace(/\d+$/,'')
    used.add(name)
    if(!this.loop&&AU.SOUND[base+1]&&!/^(note|node|star|kindle)$/.test(base)){if(seen[base]===name)repeats.push(name);seen[base]=name}
   }
   return start.call(this,when,at,...rest)
  }
  const play=AU.play
  AU.play=function(name,...a){const ok=play.call(this,name,...a);if(!ok)raw.push('못 찾음 '+name);return ok}
  AU.tone=()=>raw.push('전자음 '+now);AU.noise=()=>raw.push('잡음 '+now);AU.rush=()=>raw.push('바람 '+now)
  const reset=()=>{AU.eatAt=AU.sinkAt=AU.chordAt=AU.drawAt=AU.markAt=AU.denyAt=AU.readyAt=AU.riddleAt=0}
  const run=(name,f)=>{now=name;reset();f()}
  AU.startAmbient()
  for(let stage=0;stage<6;stage++)AU.mood(stage/5,stage/5,stage,stage/5)
  for(let k=0;k<12;k++){
   for(const name of ['ui','fadeAlert','turn','resumeHunt','swallow','tierUp','warn','tear','nearMiss','boom','crash','nova','merge','wave','pull','devour','settle','stream','crown','rise','evap','surge','mark','buy','loom','fuse','deny','ready','clasp','birth','record','glimpse'])run(name,()=>AU[name]())
   run('drawIn',()=>AU.drawIn(k/8));run('tense',()=>AU.tense(k/12));run('jet',()=>AU.jet(k%2>0));run('kindle',()=>AU.kindle(k%4));run('star',()=>AU.star(1+k%3))
   run('pursuit',()=>{AU.warning=null;AU.pursuit({g:{position:{x:3,z:1}}},true)})
   for(const name of ['white','mirror','gate','slice','twang','join','node'+k%5])run('riddle '+name,()=>AU.riddle(name,.3))
  }
  const notes=[]
  for(let c=1;c<=80;c++)run('eat',()=>{const before=new Set(used);AU.eat(c,(c%10)/10,c%9===0);void before})
  return {raw:[...new Set(raw)],repeats,unused:Object.keys(AU.SOUND).filter(k=>!used.has(k)),kinds:Object.keys(AU.SOUND).length,notes}
 })
 assert.deepEqual(errors,[])
 assert.deepEqual(r.raw,[],'구운 소리 대신 전자음이 나는 사건')
 assert.deepEqual(r.repeats,[],'같은 변주가 잇달아 나옴')
 assert.deepEqual(r.unused,[],'아무 데서도 부르지 않는 소리')
 console.log('소리',r.kinds,'가지 · 전자음 0 · 잇단 반복 0 · 남는 소리 0')
}finally{await browser.close();server.close()}
