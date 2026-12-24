// 같은 값이 표시된 동안의 DOM 교체량과 실제 값 변경·만료 시 표시를 따로 확인한다.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
try{
 for(const lang of ['ko','en']){
  let baseline
  for(const path of [process.argv[2],fileURLToPath(new URL('../index.html',import.meta.url))].filter(Boolean)){
   const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.name))
   await page.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin!=='http://127.0.0.1:3040')return r.abort()
    if(u.pathname==='/')return r.fulfill({path,contentType:'text/html'})
    if(u.pathname==='/three.min.js')return r.fulfill({path:fileURLToPath(new URL('../three.min.js',import.meta.url))})
    return r.abort()
   })
   await page.goto('http://127.0.0.1:3040/?dev=1&lang='+lang)
   await page.waitForFunction(()=>PORTAL.loadingDone)
   const result=await page.evaluate(()=>{
    AU.muted=true;__acc.begin();__acc.hideOnboard()
    S.combo=39;S.comboAt=performance.now();S.score=12035;S.peak=8123;S.t=34
    pendingBlast={at:S.t+2}
    const ids=['tier','tval','sval','pval','combo','apex']
    const probe=new MutationObserver(()=>{})
    const state=()=>ids.map(k=>[$(k).textContent,$(k).className,$(k).style.opacity])
    hud()
    for(const k of ids)probe.observe($(k),{subtree:true,childList:true,attributes:true,attributeFilter:['class']})
    for(let i=0;i<120;i++)hud()
    const writes=probe.takeRecords().length
    probe.disconnect()
    const first=state()
    S.combo=2;S.t+=1.1;S.peak=9500;S.score+=25;hud()
    const next=state()
    pendingBlast=null;S.comboAt-=5000;hud()
    return {writes,states:[first,next,state()]}
   })
   console.log(lang,result.writes)
   assert.deepEqual(errors,[])
   const [first,next,end]=result.states
   for(const i of [1,2,3,4,5])assert.notEqual(first[i][0],next[i][0])
   assert.match(first[4][0],/^×39./)
   assert.equal(next[4][0],'×2')
   assert.equal(end[4][2],'0')
   assert.equal(end[5][1],'')
   if(path===process.argv[2])baseline=result
   else{
    if(baseline)assert.deepEqual(result.states,baseline.states)
    assert.equal(result.writes,0)
   }
   await page.close()
  }
 }
}finally{await browser.close()}
