// Record only the game's post-compressor audio, using a parallel Web Audio destination.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Battle,project} from '../src/sim.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1152,height:648}})
 p.on('pageerror',console.error)
 await p.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(to,...args){
   if(to===this.context.destination&&this instanceof DynamicsCompressorNode){
    const track=this.context.createMediaStreamDestination()
    connect.call(this,track)
    const rec=new MediaRecorder(track.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:168000})
    window.saveTrack=()=>new Promise(resolve=>{
     rec.ondataavailable=async e=>resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())))
     rec.stop()
    })
    rec.start()
   }
   return connect.call(this,to,...args)
  }
  window.requestAnimationFrame=fn=>{window.advance=fn;return 1}
 })
 await p.goto(pathToFileURL('太空堡垒.html').href)
 await p.waitForFunction(()=>!!window.advance,null,{polling:100})
 await p.evaluate(()=>{document.getElementById('manual').click();document.getElementById('concept').click()})
 assert(await p.isVisible('#art'))
 await p.keyboard.press('Escape')
 assert(!await p.isVisible('#art'))
 await p.keyboard.press('Escape')
 await p.evaluate(()=>{document.getElementById('start').click();window.now=performance.now()})
 const b=new Battle()
 const advance=async(count)=>{
  await p.evaluate(n=>{while(n-->0)window.advance(window.now+=100.01)},count)
  for(let i=0;i<count;i++)b.step(.1)
 }
 const snap=name=>p.screenshot({path:'previews/'+name+'.jpg',quality:95})
 const aim=async n=>{
  await p.keyboard.press(String(n+1))
  if(b.selected!==n){
   b.switchTo(n)
   for(let j=0;j<5;j++){await advance(1);await p.waitForTimeout(67)}
  }
  const u=b.units[0],{x,y}=project(u)
  await p.mouse.move(576+x*648,y*648)
  if(n)await p.waitForTimeout(220)
  await p.mouse.down();b.shoot(x,y)
  await p.mouse.up()
 }
 await advance(7)
 await aim(0);await advance(1);await snap('hit')
 for(let i=0;i<7;i++){await aim(0);await advance(1);await p.waitForTimeout(58)}
 await p.waitForTimeout(300)
 await aim(1);await advance(2);await snap('grenade');await advance(4);await snap('explosion')
 await advance(9);await p.waitForTimeout(430)
 await aim(2);await advance(3);await snap('pierce')
 await advance(12);await p.waitForTimeout(355)
 await aim(2);await advance(3)
 await p.waitForTimeout(1100)
 const bytes=await p.evaluate(()=>window.saveTrack())
 assert(bytes.length>12000)
 writeFileSync('previews/mix.webm',Buffer.from(bytes))
 execFileSync('ffmpeg',['-loglevel','error','-y','-i','previews/mix.webm','-b:a','192k','previews/战斗音效.mp3'])
 console.log('audio bytes',bytes.length,await p.locator('#score').textContent())
}finally{await browser.close()}
