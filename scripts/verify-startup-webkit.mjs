// 매번 새 WebKit 프로세스로 첫 터치 직후의 렌더링을 비교한다.
// 이전 index.html을 넘기면 동일한 three.min.js와 입력 시드로 전후를 교차 측정한다.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const candidate=fileURLToPath(new URL('../index.html',import.meta.url))
const lib=fileURLToPath(new URL('../three.min.js',import.meta.url))
const old=process.argv[2] && resolve(process.argv[2])
async function launch(path){
 const browser=await webkit.launch()
 try{
  const page=await browser.newPage({viewport:{width:880,height:411},hasTouch:true,isMobile:true,deviceScaleFactor:2.625})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,100))})
  await page.route(/^https?:/,route=>{
   const url=new URL(route.request().url())
   if(url.origin!=='http://127.0.0.1:3040' || !['/','/three.min.js'].includes(url.pathname))return route.abort()
   return route.fulfill({path:url.pathname==='/'?path:lib})
  })
  await page.goto('http://127.0.0.1:3040/?dev=1&lang=ko')
  const result=await page.evaluate(async()=>{
   const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   while(!PORTAL.loadingDone && performance.now()<15000)await next()
   if(!PORTAL.loadingDone)throw Error('시작 화면 대기 초과')
   const ready=performance.now(), unspawned=objects.length
   await next()
   await next()
   let seed=2045
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   const start=performance.now()
   document.querySelector('#startBtn').click()
   const click=performance.now()-start
   const field=objects.map(o=>o.type).join('/')
   __acc.hideOnboard()
   await next()
   const first=performance.now()-start
   await next()
   const second=performance.now()-start
   return {ready,click,first,second,unspawned,field,alive:S.alive,retained:typeof openingMaterials!=='undefined'&&openingMaterials!==null}
  })
  assert.deepEqual(errors,[])
  assert.equal(result.unspawned,0)
  assert.equal(result.retained,false)
  assert(result.alive && result.field.length>0)
  return result
 }finally{await browser.close()}
}
let field
for(let i=0;i<3;i++){
 const pair=old?[old,candidate]:[candidate]
 for(const item of i%2?pair.reverse():pair){
  const {field:layout,...timing}=await launch(item)
  field??=layout
  assert.equal(layout,field)
  console.log(item===candidate?'후':'전',i+1,JSON.stringify(timing))
 }
}
