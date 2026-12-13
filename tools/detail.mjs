// Extra samples at 72 game frames/second for a silent 1/3-speed visual review.
import {chromium} from 'playwright-core'
import {bundle} from './build.mjs'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'starburst-detail-'))
const preview=await bundle(`
window.inspectFrame=i=>{
 if(i===0){$('audio').click();start();last=0}
 if(i===0||i===90){
  b.units=[];b.queue=[{at:500,type:0}]
  b.time=9;b.elapsed=0;b.wave=i?3:0;resetFX()
  b.spawn(i?3:0,-.69,.31)
  b.spawn(i?3:0,-.57,.23)
  if(!i)b.spawn(0,-.67,.41)
  choose(i?2:1)
  message((i?'相位能量炮':'星爆榴弹炮')+'　 /　 1⁄3 倍速',1.4)
 }
 if(i%90<=38)Object.assign(aim,project(b.units[0]))
 if(i%90===38)b.shoot(aim.x,aim.y)
 frame(1000*(i+1)/72)
}
`)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 writeFileSync(join(dir,'view.html'),preview)
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>window.requestAnimationFrame=()=>1)
 await p.goto(pathToFileURL(join(dir,'view.html')).href)
 await p.waitForFunction(()=>document.querySelector('#load').hidden,null,{polling:100})
 for(let i=0;i<180;i++){
  await p.evaluate(i=>window.inspectFrame(i),i)
  await p.screenshot({path:join(dir,String(i).padStart(3,'0')+'.jpg'),quality:96})
 }
 assert.deepEqual(errors,[])
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','24','-i',join(dir,'%03d.jpg'),'-an','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart','previews/星爆与相位-慢动作.mp4'])
}finally{
 await browser.close()
 rmSync(dir,{recursive:true,force:true})
}
