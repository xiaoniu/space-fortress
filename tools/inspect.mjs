import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,600))})
 await p.goto(pathToFileURL('太空堡垒.html').href)
 await p.click('#manual',{timeout:6000})
 const clip={x:64,y:100,width:746,height:643}
 const ids=process.argv.length>2?process.argv.slice(2).map(Number):[0,1,2,3,4]
 for(const i of ids){
  await p.locator('#list button').nth(i).click()
  const save=async label=>{
   await p.waitForTimeout(230)
   await p.screenshot({path:'previews/'+label+i+'.jpg',quality:95,clip})
  }
  await save('species')
  await p.mouse.move(350,425);await p.mouse.down()
  await p.mouse.move(350+Math.round((1.57-[.443,.232,-.34,.336,0][i])/.015),425,{steps:4});await p.mouse.up()
  await save('side')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
