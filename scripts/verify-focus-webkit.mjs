// 화면이 밀릴 때 천체의 해상도를 낮추고 되돌리는 규칙과, 그때 계기와 크기가 그대로인지 확인한다.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=new URL('../dist/portal/',import.meta.url),types={html:'text/html',js:'text/javascript',woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml'}
const server=createServer(async(q,r)=>{
 const path=new URL(q.url,'http://x').pathname.slice(1)||'index.html'
 try{r.setHeader('content-type',types[path.split('.').pop()]||'application/octet-stream');r.end(await readFile(new URL(path,root)))}catch{r.statusCode=404;r.end()}
}).listen(0,'127.0.0.1')
await new Promise(r=>server.once('listening',r))
const browser=await webkit.launch()
try{
 const page=await browser.newPage({viewport:{width:880,height:411},deviceScaleFactor:2}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(`http://127.0.0.1:${server.address().port}/?dev=1&lang=ko`)
 await page.waitForFunction(()=>window.__acc?.portal().loadingDone)
 const out=await page.evaluate(()=>{
  __acc.begin();__acc.hideOnboard()
  const e=renderer.domElement,fresh=()=>{setFocus(0);Object.assign(focus,{wait:16,rest:0,before:0,raised:1e9})}
  // 정해진 비율로 늦은 화면을 섞어 흘려보내고, 거친 단계를 적는다.
  const run=(seconds,late)=>{const seen=[focus.at];let t=0,debt=0;while(t<seconds){debt+=typeof late==='function'?late():late;const slow=debt>=1;if(slow)debt--;const dt=slow?1/30:1/60;t+=dt;eyeFocus(dt);if(seen[seen.length-1]!==focus.at)seen.push(focus.at)}return seen}
  const r={}
  fresh();r.smooth=run(60,.05)
  fresh();r.heavy=run(20,()=>[.3,.2,.05][focus.at])
  r.recover=run(16,0);r.back=run(20,0)
  fresh();r.stuck=run(60,1)                       // 30Hz로만 도는 기기
  fresh();r.partial=run(40,()=>[.4,.2,.19][focus.at]) // 두 번째 단계는 소용이 없다
  fresh();r.bounce=[];for(let i=0;i<4;i++){run(6,()=>focus.at?0:.3);const a=performance.now();let t=0;while(focus.at&&t<400){t+=1/60;eyeFocus(1/60)}r.bounce.push(Math.round(t))}
  // 단계마다 화면에 보이는 크기와 자리는 그대로이고, 그림 버퍼만 줄어든다.
  fresh();const shape=[];for(const i of [0,1,2]){setFocus(i);render();const b=e.getBoundingClientRect(),h=document.querySelector('#hud')?.getBoundingClientRect();shape.push([e.width,e.height,b.width,b.height,h?.width,innerWidth])}
  r.shape=shape
  setFocus(1);const w=e.width;renderer.setSize(view.w,view.h);r.resized=e.width===w
  fresh();return r
 })
 console.log(JSON.stringify(out))
 assert.deepEqual(out.smooth,[0]);assert.deepEqual(out.heavy,[0,1,2])
 assert.deepEqual(out.recover,[2],'여유가 짧으면 되돌리지 않는다');assert.deepEqual(out.back,[2,1])
 assert.deepEqual(out.stuck,[0,1,0],'낮춰도 소용없으면 원래대로')
 assert.deepEqual(out.partial,[0,1,2,1])
 assert(out.bounce.every((t,i)=>!i||t>=out.bounce[i-1])&&out.bounce[3]>out.bounce[0]*3,'되풀이하면 간격이 늘어난다')
 const [a,b,c]=out.shape
 assert.deepEqual([b[0],c[0]],[a[0]*.85,a[0]*.72].map(Math.floor))
 for(const s of [b,c])assert.deepEqual(s.slice(2),a.slice(2))
 assert(out.resized);assert.deepEqual(errors,[])
 console.log('밀릴 때 해상도를 낮추고 되돌리는 규칙 통과')
}finally{await browser.close();server.close()}
