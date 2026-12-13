import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL('太空堡垒.html').href)
 await p.waitForSelector('#home')
 const shot=async name=>{
  await p.waitForTimeout(300)
  assert(!await p.isVisible('#field'))
  await p.screenshot({path:'previews/'+name+'.jpg',quality:94})
 }
 await shot('title')
 const menu=await p.locator('#sky').evaluate(el=>getComputedStyle(el).backgroundImage)
 assert(menu.includes('data:image/png'))
 await p.click('#manual')
 assert(await p.isVisible('#field'))
 await p.locator('#list button').last().click()
 assert.equal(await p.textContent('#unitName'),'棘冠虫后')
 await p.click('.return')
 assert(!await p.isVisible('#field'))
 await p.click('#start')
 assert(await p.isVisible('#field'))
 assert(await p.isVisible('#hud'))
 assert.notEqual(await p.locator('#sky').evaluate(el=>getComputedStyle(el).backgroundImage),menu)
 await p.keyboard.press('Escape')
 await p.click('#exit')
 await p.waitForSelector('#home')
 for(const [width,height,n] of [[1005,759,'title-window'],[390,844,'phone']]){
  await p.setViewportSize({width,height})
  await shot(n)
 }
 assert.deepEqual(errors,[])
 console.log('Menu, guide, battle, pause and return verified')
}finally{await browser.close()}
