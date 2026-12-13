// Deterministic input replay against the self-contained distribution. No state hooks into the game.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {Battle,project} from '../src/sim.mjs'
import assert from 'node:assert/strict'
const english=process.argv.includes('--en')
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1056,height:594}})
 p.setDefaultTimeout(90000)
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 await p.addInitScript(()=>{
  window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1}
  window.replay=list=>{
   for(const [x,y,n] of list){
    if(n>=0){
     window.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,pointerType:'mouse',buttons:1,clientX:x*innerHeight+innerWidth/2,clientY:y*innerHeight}))
     window.dispatchEvent(new KeyboardEvent('keydown',{key:String(n+1)}))
    }
    window.nextFrame(window.now+=100.01)
   }
  }
 })
 await p.goto(pathToFileURL('太空堡垒.html').href)
 await p.waitForFunction(()=>window.nextFrame!==undefined,null,{polling:100})
 const snap=name=>p.screenshot({path:'previews/'+name+(english?'-en':'')+'.jpg',quality:93})
 const click=id=>p.evaluate(id=>{document.getElementById(id).click();window.now=performance.now()},id)
 if(english)await click('language')
 await click('audio');await click('start')
 const run=list=>p.evaluate(list=>window.replay(list),list)
 const idle=async n=>{
  // Keep the browser responsive during software WebGL replays.
  for(let i=0;i<n;i+=20)await run(Array(Math.min(20,n-i)).fill([0,0,-1]))
 }
 await idle(265)
 assert.equal(await p.locator('#status').textContent(),english?'Outpost Lost':'堡垒失守')
 await snap('lost')
 await click('again')
 await p.mouse.move(526,246);await p.mouse.down()
 const b=new Battle();b.shoot(0,.41)
 let actions=[],saved=new Set()
 for(let i=0;i<1700&&!b.end;i++){
  const u=b.units.slice().sort((a,c)=>c.progress-a.progress)[0]
  const n=b.swap?b.requested:u&&u.type>=3&&b.charges[2]<=0?2:u&&u.type===2&&b.charges[1]<=0?1:0
  const {x,y}=u?project(u):{x:0,y:.41}
  b.switchTo(n);b.shoot(x,y);actions.push([x,y,n]);b.step(.1)
  const capture=b.wave>=1&&b.elapsed>4.48&&!saved.has(b.wave)
  if(actions.length>=40||capture){
   await run(actions);actions=[]
   if(capture){saved.add(b.wave);await snap('wave'+(b.wave+1));console.log('wave',b.wave+1,await p.locator('#wave').textContent())}
  }
 }
 await run(actions);await idle(3)
 await p.mouse.up()
 await snap('result')
 console.log('observed',await p.locator('#stats').textContent(),await p.locator('#status').textContent(),errors)
 assert.equal(await p.locator('#status').textContent(),english?'Outpost Secured':'防守成功')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
