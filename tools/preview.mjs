// Render scripted test encounters from the same modules as the game. The harness
// is appended only to this preview build, never to the playable distribution.
import {chromium} from 'playwright-core'
import {bundle} from './build.mjs'
import {mkdtempSync,writeFileSync,copyFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const temp=mkdtempSync(join(tmpdir(),'bastion-preview-'))
const switching=process.argv.includes("--switch")
const fps=switching?48:24,seconds=switching?6:18,total=seconds*fps
const page=await bundle(switching?`
window.showFrame=i=>{
 const hz=48
 window.clockTime=i/hz
 if(i===0){start();b.time=4;last=0;message('')}
 if(i===30||i===117||i===202){
  const key=i===30?'2':i===117?'3':'1'
  window.dispatchEvent(new KeyboardEvent('keydown',{key}))
 }
 aim.x=0;aim.y=.438
 frame((i+1)*1000/hz)
}
`:`

function stage(type,lanes,label){
 b.units=[];b.acid=[];b.stings=[];b.flights=[];b.queue=[{at:500,type:0}]
 b.time=8;b.elapsed=0;b.wave=type;b.charges=[0,0,0]
 resetFX();damage=0;trigger=null;aim.x=.33;aim.y=.45
 lanes.forEach(([x,p])=>b.spawn(type,x,p))
 message(label,1.45)
}

window.showFrame=i=>{
 const time=i/24
 window.clockTime=time
 if(i===0){
  start()
  stage(0,[[-.55,.36],[.05,.33],[.57,.32]],'脉冲速射炮　/　连续激光')
  last=0
 }
 if(i===36){
  stage(0,[[-.58,.31],[-.55,.22],[-.66,.32]],'星爆榴弹炮　/　星核弹与抛壳')
  choose(1)
 }
 if(i===72){
  stage(3,[[-.52,.41],[-.52,.12]],'相位能量炮　/　方形能量波')
  choose(2)
 }
 if(i<108){
  const u=b.units[0]
  if(u&&((i<36)||(i>=36&&i<=51)||(i>=72&&i<=87)))Object.assign(aim,project(u))
  if((i>=6&&i<29)||i===51||i===87)b.shoot(aim.x,aim.y)
 }
 if(i===108){stage(0,[[0,1]],'刃足虫　/　双镰斩击');choose(0)}
 if(i===156)stage(1,[[-.48,.45]],'紫翼蜂　/　尾针四连射')
 if(i===222)stage(2,[[.52,.48]],'酸囊虫　/　喷吐毒液')
 if(i===320)stage(3,[[0,1]],'盾甲虫　/　蓄力冲撞')
 if(i===375)stage(4,[[0,1]],'棘冠虫后　/　四镰重斩')
 frame((i+1)*1000/24)
}
`)
writeFileSync(join(temp,'preview.html'),page)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1024,height:576}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await p.addInitScript(seconds=>{
  window.clockTime=0
  window.AudioContext=class extends OfflineAudioContext{
   constructor(){super(2,48000*seconds,48000);window.audioRender=this}
   get currentTime(){return window.clockTime}
   get state(){return 'running'}
  }
  window.requestAnimationFrame=()=>1
 },seconds)
 await p.goto(pathToFileURL(join(temp,'preview.html')).href)
 await p.waitForFunction(()=>document.querySelector('#load').hidden,null,{polling:50})
 const captures=switching?{29:'swap-before',35:'swap-retract',38:'swap-stowed',43:'swap-rise',64:'swap-grenade',153:'swap-phase',249:'swap-after'}:{10:'laser',56:'shell',65:'blast',94:'rings',128:'slash',189:'sting',203:'needles',274:'venom',305:'splat',348:'ram',402:'rend'}
 for(let i=0;i<total;i++){
  await p.evaluate(i=>window.showFrame(i),i)
  const f=join(temp,String(i).padStart(4,'0')+'.jpg')
  await p.screenshot({path:f,quality:94,timeout:10000})
  if(captures[i])copyFileSync(f,'previews/'+captures[i]+'.jpg')
 }
 const hp=await p.locator('#hp').textContent()
 console.log({hp,errors})
 assert.equal(hp,switching?'100':'40')
 assert.deepEqual(errors,[])
 const pcm=await p.evaluate(async()=>{
  const buf=await window.audioRender.startRendering(),l=buf.getChannelData(0),r=buf.getChannelData(1)
  const out=new Int16Array(buf.length*2)
  for(let i=0;i<buf.length;i++){
   out[i*2]=Math.round(Math.max(-1,Math.min(1,l[i]))*32767)
   out[i*2+1]=Math.round(Math.max(-1,Math.min(1,r[i]))*32767)
  }
  const bytes=new Uint8Array(out.buffer)
  let str=''
  for(let i=0;i<bytes.length;i+=32768)str+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return btoa(str)
 })
 writeFileSync(join(temp,'sound.pcm'),Buffer.from(pcm,'base64'))
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i',join(temp,'%04d.jpg'),'-f','s16le','-ar','48000','-ac','2','-i',join(temp,'sound.pcm'),'-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-crf','18','-c:a','aac','-b:a','192k','-movflags','+faststart',switching?'previews/机械换炮.mp4':'previews/攻防演示.mp4'])
}finally{await browser.close();rmSync(temp,{recursive:true,force:true})}
