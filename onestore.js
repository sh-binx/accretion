/* ===== 원스토어 앱 연결부 =====
 * undefined-labs.dev/onestore/ 주소로 열렸을 때만 index.html 이 불러온다. 웹 공개판과 포털 제출본에는 들어가지 않는다.
 * 규격: https://onestore-dev.gitbook.io/dev/tools/web-sdk (H5 Game SDK v1.2.0)
 * 순서: createSDK → 리스너 등록 → initializeAsync → setLoadingProgress → startGameAsync. 어기면 앱의 로딩 화면이 걷히지 않는다. */
(async()=>{
 // 한 판이 끝나고 다시 시작할 때 띄우는 전면 광고. 개발자센터에서 받은 지면 ID를 넣기 전에는 광고를 부르지 않는다.
 const AD_UNIT=''
 const root=document.documentElement
 PORTAL.kind='one';renderFullscreen()

 // 앱이 오른쪽 위에 띄우는 손잡이(휴대폰에서 잰 값: 폭 38, 위에서 17~57)에 점수와 닫기 단추가 가리지 않게 왼쪽으로 옮긴다.
 const dodge=document.createElement('style')
 dodge.textContent='body{--handle:max(var(--edge-right),44px)}#right{right:var(--handle)}#upClose,#oriClose,#taskClose,#voyClose,#codexClose{margin-right:calc(var(--handle) - var(--edge-right))}'
 document.head.append(dodge)

 // 이 주소의 게임은 원스토어 앱 안에서만 한다. 앱이 확인될 때까지 덮어 두고, 앱이 아니면 안내만 보여 준다.
 // 모달로 열어 뒤의 단추와 글쇠도 함께 막는다. 앱 안에서는 앱의 로딩 화면이 이 위를 가린다.
 const gate=document.createElement('dialog')
 gate.id='appOnly';gate.tabIndex=-1
 gate.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:24px;box-sizing:border-box;background:#040206;color:var(--paper);text-align:center;outline:0'
 gate.addEventListener('cancel',e=>e.preventDefault())
 gate.addEventListener('close',()=>{if(gate.isConnected)gate.showModal()})   // 뒤로 가기를 거듭 눌러 닫히는 브라우저가 있다
 document.body.append(gate);gate.showModal();PAUSE.portal=true;syncPause()
 function closed(retry){
  const ko=LANG==='ko',box=document.createElement('div'),title=document.createElement('p'),text=document.createElement('p')
  box.style.cssText='min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px'
  title.style.cssText='margin:0;font-size:24px;font-weight:800';text.style.cssText='margin:0;font-size:16px;line-height:1.6;color:var(--muted);word-break:keep-all'
  title.textContent=retry?(ko?'게임을 열지 못했습니다':'The game could not open'):(ko?'원스토어 앱에서 플레이해 주세요':'Play in the ONE store app')
  text.textContent=retry?(ko?'인터넷 연결을 확인한 뒤 다시 열어 주세요.':'Check your connection and try again.'):(ko?'원스토어 앱에서 GROW DARK를 찾아 실행하면 바로 시작할 수 있습니다.':'Find GROW DARK in the ONE store app and start playing right away.')
  box.append(title,text)
  if(retry){
   const again=document.createElement('button')
   again.textContent=ko?'다시 열기':'Try again';again.style.cssText='margin-top:12px;min-height:48px;padding:0 28px;border:1px solid var(--copper);border-radius:4px;background:none;color:var(--paper);font:inherit;font-size:16px;font-weight:700'
   again.onclick=()=>location.reload();box.append(again)
  }
  gate.replaceChildren(box)
 }

 let sdk
 try{sdk=(await window.oneSDK).createSDK()}catch(e){console.warn('[onestore] SDK를 불러오지 못했습니다',e);closed(true);return}

 // 무음 모드면 끄고 시작한다. 앱이 끈 소리만 앱이 되돌리고, 사용자가 직접 고른 소리는 건드리지 않는다.
 let ringer=false
 function quiet(on){
  if(typeof on!=='boolean')return
  if(on&&!AU.muted){toggleSound();ringer=true}
  else if(!on&&ringer){ringer=false;if(AU.muted)toggleSound()}
 }
 $('mute').addEventListener('click',()=>{ringer=false})

 // 앱이 멈추라고 하면 화면 가림과 같은 길로 멈추고, 돌아오면 사용자가 이어하기를 누를 때까지 기다린다.
 // 광고는 판과 판 사이에만 뜨므로 끝나면 바로 다음 판으로 간다.
 let pausedBy=null
 function hold(reason){
  pausedBy=reason||'background';PAUSE.portal=true
  if(pausedBy!=='ad')holdPendingInput()
  syncPause()
 }
 function release(){
  if(!PAUSE.portal)return
  const ad=pausedBy==='ad'
  PAUSE.portal=false;pausedBy=null
  if(!ad&&showPause(true))return
  syncPause()
 }
 sdk.on('pause',e=>hold(e?.reason))
 sdk.on('resume',e=>{quiet(e?.ringerSilent);release()})
 sdk.on('exit',leaveFlight)   // 기록은 얻는 순간마다 저장한다. 여기서는 소리와 판만 멈춘다.
 // 휴대폰의 뒤로 가기: 열린 창 닫기, 판 멈추기 순서로 쓰고 나머지는 앱의 종료 확인에 맡긴다.
 sdk.onBackPressed(()=>{
  const open=menuIds.map($).find(menu=>menu.open)
  if(open){open.dispatchEvent(new Event('cancel',{cancelable:true}));return true}
  return showPause(true)
 })

 let info
 try{info=await sdk.initializeAsync()}catch(e){console.warn('[onestore] 초기화 실패',e.reason,e.message);closed(true);return}
 if(info.err){console.warn('[onestore] '+info.err);closed();return}   // 앱 밖에서 주소를 직접 연 경우
 gate.remove();if(!pausedBy){PAUSE.portal=false;syncPause()}

 quiet(info.ringerSilent)
 for(const side of ['top','right','bottom','left']){
  const px=Number(info.safeArea?.[side])
  if(px>0)root.style.setProperty('--safe-'+side,'max(env(safe-area-inset-'+side+',0px),'+Math.min(80,px)+'px)')
 }
 let chosen=null;try{chosen=localStorage.getItem('acc_lang')}catch{}
 if(chosen!=='ko'&&chosen!=='en')setLang(/^ko/i.test(info.userLanguage||info.locale||'')?'ko':'en')

 // 첫 장면을 그린 뒤 앱의 로딩 화면을 걷는다. 로딩 화면에 가려 그리기가 미뤄지는 기기도 있어 8초 뒤에는 그냥 연다.
 let opening=false
 async function open(){
  if(opening)return
  opening=true;sdk.setLoadingProgress(100)
  for(let left=3;left--;){
   try{await sdk.startGameAsync();loadAd();return}
   catch(e){console.warn('[onestore] 시작 실패',e.reason,e.message);await new Promise(r=>setTimeout(r,500))}
  }
 }
 sdk.setLoadingProgress(60)
 const {loadingStop}=PORTAL
 PORTAL.loadingStop=function(){loadingStop.call(this);open()}
 if(PORTAL.loadingDone)open();else setTimeout(open,8000)

 // 광고를 부르면 결과가 올 때까지 게임이 멈춘다. 미리 받아 둔 광고가 있을 때만 띄워 빈 화면에서 기다리지 않게 한다.
 const canShow=()=>!!AD_UNIT&&sdk.ads.isSupported('interstitial')
 function loadAd(){if(canShow())sdk.ads.loadInterstitial({placementId:AD_UNIT})}
 PORTAL.midgameAd=async function(next){
  const now=Date.now(),wait=ms=>new Promise(r=>setTimeout(r,ms,false))
  if(!canShow()||now-this.lastAd<AD_COOLDOWN){next?.();return}
  if(!await Promise.race([sdk.ads.isReadyAsync('interstitial',AD_UNIT),wait(1200)])){loadAd();next?.();return}
  this.lastAd=now;document.body.classList.add('adbreak')
  await Promise.race([sdk.ads.showInterstitialAsync({placementId:AD_UNIT}),wait(90000)])
  document.body.classList.remove('adbreak')
  if(pausedBy==='ad')release()
  loadAd();next?.()
 }
})()
