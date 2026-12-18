// 제출판의 첫 다섯 무늬만 같은 생성기로 미리 그린다. 파일 수와 런타임 난수열은 그대로 둔다.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {webkit}=createRequire(import.meta.url)('playwright')
const file=process.argv[2]
const html=readFileSync(file,'utf8')
const code=html.slice(html.indexOf('const SURFACE_PALETTE='),html.indexOf('// 첫 화면에서 종류별'))
assert.ok(code.includes('function* paintSurface('))
const browser=await webkit.launch()
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:code})
 const images=await page.evaluate(()=>{
  return ['rock','terra','ice','lava','gas'].map((kind,i)=>{
   const seed=(19380+i*40503)&65535
   const paint=paintSurface(kind,seed)
   let step
   do{step=paint.next()}while(!step.done)
   const src=step.value.toDataURL('image/png')
   return '<img hidden alt="" data-seed="'+seed+'" id="surface-'+kind+'" src="'+src+'">'
  })
 })
 const anchor='<script src="three.min.js"></script>'
 assert.equal(html.split(anchor).length,2)
 writeFileSync(file,html.replace(anchor,images.join('\n')+'\n'+anchor))
}finally{await browser.close()}
