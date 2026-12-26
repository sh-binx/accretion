// 검수용 ZIP을 풀어 둔 폴더에서 제트·중력파 사용 이후의 결말과 정산을 확인한다.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const browser=await webkit.launch()
const root=resolve(process.argv[2]||'dist/portal')
const failures=[]
try{
 for(const [lang,width,height,action] of [['ko',568,320,'jet'],['en',844,390,'wave'],['ko',320,568,'wave'],['en',390,844,'jet'],['en',320,568,'wave'],['en',568,320,'jet'],['ko',1280,720,'wave']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.origin!=='http://127.0.0.1:3040'||!['/index.html','/three.min.js'].includes(url.pathname))return r.abort()
   return r.fulfill({path:root+url.pathname})
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
  })
  try{
   await page.goto('http://127.0.0.1:3040/index.html?dev=1&lang='+lang)
   const fired=await page.evaluate(action=>{
    AU.muted=true
    const a=__acc
    a.begin();a.hideOnboard();a.clearField();a.setSpawn(false)
    a.setMass(40000);applyForm(2)
    Object.assign(S,{formIdx:2,tierIdx:3,markIdx:4,t:67,score:1234,energy:1,peak:40000})
    applyJets();a.giveBoon('spin');a.choiceReal(true)
    if(action==='jet')doFlare();else doWave()
    hole.position.copy(galCore.position)
    updateCore(.016)
    return [S.flareCount,S.waveCount,S.energy,coreEaten]
   },action)
   assert.deepEqual(fired,action==='jet'?[1,0,0,true]:[0,1,0,true])
   const merger=await page.evaluate(()=>{
    hud()
    return [$('tier').textContent,$('objectiveName').textContent,$('objectiveAt').textContent,S.tierIdx]
   })
   // 진화 선택은 합체 연출 뒤에 열되, 연출 중에도 계기는 합체 후 질량을 따른다.
   assert.deepEqual(merger,lang==='ko'?['극대질량','은하 중심 흡수 완료','',3]:['ULTRAMASSIVE','Galactic core consumed','',3])
   for(let i=0;i<4;i++){
    const choice=await page.evaluate(()=>{updateCoreCompletion(1);return choiceOpen})
    if(!choice)break
    await page.locator('#choiceWrap button').first().tap({timeout:2500})
   }
   await page.waitForSelector('#coreResult:not(.off)',{timeout:2500})
   const snapshot=()=>page.evaluate(()=>[dustBal(),Number(readRecord('acc_runs')),STATS.best])
   const paid=await snapshot()
   assert(paid[0]>0&&paid[1]===1&&paid[2]>0)
   const [settled,tasks]=await page.evaluate(()=>[S.dustSettlement.total,[0,1,2].filter(i=>taskBook().ok>>i&1).length*taskPay(0)])
   assert.equal(paid[0],settled+tasks)
   const visible=await page.evaluate(()=>['coreContinue','coreRestart'].every(id=>{
    const r=$(id).getBoundingClientRect()
    return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&r.height>=46
   }))
   const shot=async phase=>{if(process.env.ACC_SHOTS)await page.screenshot({path:process.env.ACC_SHOTS+'/'+lang+width+'-'+phase+'.png'})}
   await shot('paid')
   await page.locator('#coreContinue').tap({timeout:2500})
   await page.evaluate(()=>{S.score+=25;__acc.gameOver()})
   await shot('end')
   const ended=[paid[0],1,paid[2]+25]
   assert.deepEqual(await snapshot(),ended)
   const label=await page.locator('#overDust').innerText()
   console.log(lang,width,action,'정산',paid[0],'버튼',visible,'계속 후',label.split('\n')[0])
   await page.reload()
   assert.deepEqual(await snapshot(),ended)
   await page.evaluate(()=>{__acc.begin();__acc.hideOnboard();__acc.gameOver()})
   const retry=await snapshot()
   assert(retry[0]>paid[0]&&retry[1]===2&&retry[2]===ended[2])
   assert.match(await page.locator('#overDust').innerText(),/\+\d+/)
   assert.deepEqual(errors,[])
   assert(visible,'결말 선택지가 화면 밖에 있음')
   assert(!label.includes('+')&&label.includes(String(settled)),'기존 보상이 다시 지급된 것처럼 보임')
  }catch(e){failures.push([width,e.message.slice(0,130)])}
  finally{await page.close()}
 }
}finally{await browser.close()}
assert.deepEqual(failures,[])
