import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1}})
 await p.goto(pathToFileURL('太空堡垒.html').href)
 await p.waitForFunction(()=>!!window.nextFrame,null,{polling:100})
 await p.evaluate(()=>{
  document.querySelector('#audio').click()
  document.querySelector('#start').click()
  window.now=performance.now()
  window.step=n=>{
   const bars=[]
   for(let i=0;i<n;i++){
    window.nextFrame(window.now+=20)
    bars.push(parseFloat(document.querySelector('.slot i').style.width))
   }
   return bars.filter((b,i)=>b<40&&(i===0||bars[i-1]>b)).length
  }
 })
 const step=n=>p.evaluate(n=>window.step(n),n)
 const test=async(mode)=>{
  await p.mouse.move(434,175)
  await p.keyboard.press(mode==='scroll'?'2':'3')
  if(mode==='drag'){
   const box=await p.locator('.slot').first().boundingBox()
   await p.mouse.move(box.x+40,box.y+14)
  }
  if(mode!=='drag')await step(25)
  await p.mouse.down()
  await step(6)
  if(mode==='scroll'){await p.mouse.wheel(0,-100);await p.waitForFunction(()=>document.querySelector('.slot').classList.contains('active'),null,{polling:20,timeout:3000})}
  else if(mode==='drag')await p.mouse.move(450,147,{steps:3})
  else await p.keyboard.press('1')
  if(mode==='other')await p.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup',{pointerId:555,pointerType:'touch'})))
  await step(23)
  assert.equal(await p.locator('#weapons').evaluate(el=>el.classList.contains('moving')),false)
  const count=await step(24)
  await p.mouse.up()
  const stopped=await step(9)
  console.log(mode,'shots',count,'after release',stopped)
  return count>=4&&stopped===0
 }
 const results=[]
 for(const m of ['keys','scroll','other','drag'])results.push(await test(m))
 assert.deepEqual(errors,[])
 assert(results.every(Boolean))
}finally{await browser.close()}
