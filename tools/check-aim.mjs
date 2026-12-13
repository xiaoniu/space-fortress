import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1005,height:759},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=fn=>{window.advance=fn;return 1}})
 await page.goto(pathToFileURL('太空堡垒.html').href)
 await page.waitForFunction(()=>!!window.advance,null,{polling:100})
 await page.evaluate(()=>{
  document.getElementById('audio').click()
  document.getElementById('start').click()
  window.now=performance.now()
  for(let i=0;i<39;i++)window.advance(window.now+=100)
 })
 const frame=()=>page.evaluate(()=>window.advance(window.now+=16))
 let current=1
 for(const [name,x,y,weapon,shoot] of [
  ['center',502,366,1,false],['right',846,366,1,true],['left',159,366,1,false],
  ['high',720,128,2,true],['low',465,596,3,true],['turn',841,362,3,false]
 ]){
  await page.keyboard.press(String(weapon))
  await page.mouse.move(x,y)
  if(weapon!==current){
   for(let i=0;i<30;i++)await frame()
   current=weapon
  }
  if(shoot){await page.mouse.down();await page.mouse.up()}
  await frame()
  await page.screenshot({path:'previews/aim-'+name+'.jpg',quality:94})
 }
 assert.deepEqual(errors,[])
 console.log('Aim sweep OK')
}finally{await browser.close()}
