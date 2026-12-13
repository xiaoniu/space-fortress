// Close-up motion review. The extra camera and stage exist only in this build.
import {chromium} from 'playwright-core'
import {bundle} from './build.mjs'
import {mkdtempSync,writeFileSync,rmSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'bastion-motion-'))
const html=await bundle(`
import {attacks} from './sim.mjs'
window.inspectFrame=(t,f)=>{
 const fps=30,sec=f/fps,walkTime=2.6
 if(!f){
  b=new Battle()
  b.units=[];b.queue=[{at:800,type:0}];b.seq=0
  b.spawn(t,0,attacks[t].range-walkTime/units[t][2])
  document.body.dataset.mode='guide'
  document.querySelectorAll('#home,#system,#guide,#wash,#sky,#fx,#load').forEach(el=>el.hidden=true)
  if(!$('caption')){
   const div=document.createElement('div');div.id='caption'
   div.style.cssText='position:fixed;inset:0;pointer-events:none;padding:30px 42px;color:white;font:700 27px PingFang SC,sans-serif'
   document.body.appendChild(div)
  }
 }
 b.step(1/fps)
 const u=b.units[0],attack=sec-walkTime
 const text=attack<0?['交替疾跑','振翅悬飞','负重爬行','六足推进','八足交错'][t]:['双镰交斩','卷尾连射','蓄毒喷吐','蓄力冲撞','四镰重斩'][t]
 $('caption').innerHTML='<span style="color:#ffb961;font:italic bold 22px Arial">0'+(t+1)+'</span>　'+units[t][0]+'<span style="float:right;color:#9deeff;font:italic bold 15px Arial;letter-spacing:4px">ORBITAL BASTION</span><div style="position:absolute;bottom:30px;left:42px;font-size:18px;letter-spacing:.12em">'+text+'</div><div style="position:absolute;bottom:0;left:0;height:4px;background:#6be8ff;width:'+((f+1)/1.47)+'%"></div>'
 window.motionView(u,sec)
}
`,`
const review=new T.PerspectiveCamera(29,16/9,.1,160)
const tile=document.createElement('canvas')
tile.width=tile.height=256
const pen=tile.getContext('2d')
pen.fillStyle='#12293e';pen.fillRect(0,0,256,256)
pen.strokeStyle='#224359';pen.lineWidth=3;pen.strokeRect(0,0,256,256)
pen.fillStyle='#427899';pen.fillRect(0,0,5,5);pen.fillRect(252,252,4,4)
const map=new T.CanvasTexture(tile)
map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(200,200);map.anisotropy=8
const floor=new T.Mesh(new T.PlaneGeometry(240,240,12,12),new T.MeshBasicMaterial({map}))
floor.rotation.x=-Math.PI/2;floor.position.y=-.011
window.motionView=(u,sec)=>{
 if(!floor.parent){
  sc.add(floor)
  sc.background=new T.Color(0x061120)
  sc.fog=new T.Fog(0x061120,20,49)
  for(const pair of gear)for(const g of pair)g.root.visible=false
 }
 for(const item of pool)item.visible=item.model.visible=item.shade.visible=false
 const t=u.type,k=u.spec[4]
 const {model,shade}=place(t,u.x,u.y,u.z,k,0,u.age+u.id,u)
 for(const p of model.userData.motion.parts)p.geometry=p.userData.close
 keyLight.visible=true
 prints.count=frost.count=0
 contacts(model,k,t);finishContacts()
 const h=[1.21,1.535,1.31,1.85,3.08][t]
 const pos=new T.Vector3(u.x,u.y+h*k,-u.z)
 const dist=[9.27,11.85,10.61,15.35,18.89][t]*k
 const turn=[-.86,-.36,-.62,.824,.536][t]*(1-.74*rampView(sec))
 review.position.copy(pos).add(new T.Vector3(Math.sin(turn),.167,Math.cos(turn)).multiplyScalar(dist))
 review.lookAt(pos)
 renderer.render(sc,review)
}
function rampView(t){const p=clamp((t-1.27)/2.18);return p*p*(3-2*p)}
`)
writeFileSync(join(dir,'camera.html'),html)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const p=await browser.newPage({viewport:{width:1152,height:648}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,320))})
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await p.goto(pathToFileURL(join(dir,'camera.html')).href)
 await p.waitForFunction(()=>document.getElementById('load').hidden,null,{polling:50})
 for(let t=0;t<5;t++){
  for(let f=0;f<147;f++){
   await p.evaluate(([t,f])=>window.inspectFrame(t,f),[t,f])
   const path=join(dir,String(t*147+f).padStart(4,'0')+'.jpg')
   await p.screenshot({path,quality:94})
   if(f===32||f===[98,105,107,111,108][t])copyFileSync(path,'previews/'+(f===32?'move':'attack')+t+'.jpg')
  }
  console.log('Rendered',t)
 }
 assert.deepEqual(errors,[])
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','30','-i',join(dir,'%04d.jpg'),'-an','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart','previews/虫族动作.mp4'])
}finally{await browser.close();rmSync(dir,{recursive:true,force:true})}
