// 추격 표시와 도감 알림이 함께 떠도 겹치지 않는지 모든 도감 문장으로 확인한다. 진화 카드 전 조합이 화면 안에 드는지도 본다.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {webkit}=createRequire(import.meta.url)('playwright')
const root=resolve(process.argv[2]||'dist/portal'),base='http://127.0.0.1:3040/index.html'
const SIZES=[[393,852,1],[360,640,1],[320,568,1],[768,1024,1],[1024,1366,1],[844,390,1],[667,375,1],[568,320,1],[844,390,0],[667,375,0],[800,450,0],[1280,720,0]]
const browser=await webkit.launch(),errors=[]
try{
 for(const lang of ['ko','en'])for(const [width,height,touch] of SIZES){
  const page=await browser.newPage({viewport:{width,height},isMobile:!!touch,hasTouch:!!touch})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='http://127.0.0.1:3040'&&['/index.html','/three.min.js'].includes(u.pathname)?r.fulfill({path:root+u.pathname}):r.abort()})
  await page.goto(base+'?dev=1&lang='+lang)
  const got=await page.evaluate(async()=>{
   AU.muted=true
   const A=__acc;A.begin();A.hideOnboard();A.setSpawn(false);A.clearField();A.setMass(250000);A.step(.05)
   await document.fonts.ready
   const still=document.createElement('style');still.textContent='*{transition:none!important;animation:none!important}';document.head.append(still)
   const apex=$('apex'),bad=[];let shown=0
   // 아주 낮은 화면은 엄지가 스틱에 있을 때만 설명을 띄운다. 스틱을 어디에 잡아도 본다.
   const thumbs=view.h<=330&&view.w>view.h?[0,72,120,160,230]:[0]
   for(const x of thumbs)for(const key of CODEX_ORDER){
    joyEnd();if(x)joyStart({clientX:x,clientY:view.h-114,identifier:15})
    resetRunMessages();apex.className='on hunt';apex.textContent=LANG==='ko'?'☠ 최상위 포식자 ▸ 128 · 기회 8초':'☠ APEX ▸ 128 · WINDOW 8s'
    pushMsg({kind:'c',pri:1,key:'lane-'+key,type:key});pumpMsg(performance.now()+1)
    if(!$('codex').classList.contains('on'))continue
    shown++
    const a=apex.getBoundingClientRect(),q=$('codex').getBoundingClientRect()
    if(Math.min(a.right,q.right)-Math.max(a.left,q.left)>0&&Math.min(a.bottom,q.bottom)-Math.max(a.top,q.top)>0)bad.push('알림 '+key+' '+x)
   }
   joyEnd()
   resetRunMessages();apex.className=''
   const real=Math.random
   for(const tier of TIERS)for(let i=0;i<EVO_BOONS.length;i++){
    let n=0;Math.random=()=>((i+n++%3)%EVO_BOONS.length+.5)/EVO_BOONS.length
    choiceForce=true;S.boons=[];openChoice(tier.n);Math.random=real
    for(const card of document.querySelectorAll('#choice .cc')){
     const box=card.getBoundingClientRect(),out=[card,...card.querySelectorAll('*')].some(e=>{const r=e.getBoundingClientRect();return r.width&&(r.bottom>innerHeight||r.right>box.right+1||r.left<box.left-1)})
     if(out)bad.push('카드 '+tier.n+' '+EVO_BOONS[i].id)
    }
    if($('choiceTitle').getBoundingClientRect().top<0)bad.push('제목 '+tier.n)
    closeChoice()
   }
   return {bad:[...new Set(bad)],shown}
  })
  assert.deepEqual(got.bad,[],[lang,width,height,touch].join(' '))
  assert.equal(got.shown,(height<=330&&width>height?4:1)*await page.evaluate(()=>CODEX_ORDER.length),[lang,width,height,'알림 수'].join(' '))
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('알림 자리·진화 카드 '+SIZES.length*2+'화면 통과')
}finally{await browser.close()}
