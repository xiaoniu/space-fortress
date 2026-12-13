import {copy,toggleLanguage} from './i18n.mjs'
import {initAudio,toggle,play,cue,ambience} from './sound.js'
import {feedback,paintEffects,resetFX,decayFX,combat} from './feedback.js'
import {Battle,units,weapons,waves,project,clamp} from './sim.mjs'
import {loadModels,initView,resize,draw,launchOrigin} from './view.js'
const $=id=>document.getElementById(id)
const ctx=$('fx').getContext('2d'),aim={x:0,y:.53},motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
let mode='home',prior='home',b,trigger=null,pending=null,age=0,last=0,codex=0,turn=-.3,drag,damage=0,notice=0
let aspect=1,ready=false,muzzle=[]
function ping(){play('confirm',.19)}
let noticeText='',loadFailed=false
function refreshNotice(){
 $('notice').textContent=notice<=0?'':typeof noticeText==='function'?noticeText():noticeText
}
function message(text,ttl=2){noticeText=text;notice=ttl;refreshNotice()}
function event(type,data){
 if(type==='slide'){
  const {phase,weapon}=data
  const sound={retract:'retract',extend:'extend',lock:'select'}[phase]
  play(sound,phase==='lock'?.55:.43,0,[1.06,.93,1][weapon])
  if(phase==='extend'){combat.punch.fill(0);combat.kick=0}
 }else if(type==='fire'){
  feedback(type,{...data,flight:data,from:launchOrigin(b,data)})
 }else if(['strike','kill','intercept','impact','venom','sting'].includes(type)){
  feedback(type,data)
 }else if(type==='hurt'){
  damage=Math.min(.77,.2+data.amount*.035);feedback(type,data)
 }else if(type==='rest'){message(()=>copy.rest);cue('rest')}
 else if(type==='wave'){
  const i=waves.findIndex(w=>w[0]===data)
  message(()=>copy.hints[i],3);cue('wave');if(i===4)play('roar',.58)
 }else if(type==='summon'){message(()=>copy.summon,1.45);play('roar',.46)}

}
function screen(state){
 $('world').style.transform='none'
 ambience(state==='play');$('art').hidden=true
 mode=document.body.dataset.mode=state;trigger=pending=drag=null;last=performance.now()
 for(const [id,match] of Object.entries({home:'home',hud:'play',guide:'guide',dialog:'dialog'}))$(id).hidden=state!==match
 document.activeElement?.blur()
}
function choose(n){
 if(mode!=='play')return
 if(b.requested===n&&$('weapons').children[n].classList.contains('active'))return
 b.switchTo(n)
 Array.from($('weapons').children).forEach((el,i)=>el.classList.toggle('active',i===n))
}
function start(){
 initAudio();screen('play')
 b=new Battle(event);b.aspect=aspect
 damage=0;resetFX();aim.x=0;aim.y=.535
 choose(0);hud()
}
function refreshDialog(){
 $('status').textContent=copy[b.end||'paused']
 $('stats').textContent=copy.stats(b.wave+1,b.kills,b.score)
 $('again').textContent=b.end?copy.retry:copy.resume
}
function dialog(){
 screen('dialog')
 refreshDialog()
 if(b.end)cue(b.end)
}
function resume(){if(!b.end){screen('play');ping()}else start()}
function openGuide(){prior=mode;screen('guide');showUnit(0)}
function showUnit(n){
 codex=n;turn=0
 refreshUnit()
}
function refreshUnit(){
 const n=codex,spec=copy.bugs[n]
 $('unitName').textContent=spec[0]
 $('unitText').textContent=spec[1]
 Array.from($('list').children).forEach((el,i)=>el.classList.toggle('active',i===n))
}
function hud(){
 $('hp').textContent=b.hp;$('fill').style.width=b.hp+'%';$('fill').style.background=b.hp<=30?'#ff594e':''
 $('wave').textContent='WAVE  0'+(b.wave+1)+' / 05'
 $('waveName').textContent=copy.waves[b.wave]
 $('score').textContent=String(b.score).padStart(6,'0')
 $('help').hidden=b.time>3.8
 if(b.breakTime>0)message(()=>copy.countdown(Math.ceil(b.breakTime)),.18)
 else if(notice<=0)$('notice').textContent=''
 const swap=b.swap
 $('weapons').classList.toggle('moving',!!swap)
 Array.from($('weapons').children).forEach((el,i)=>{
  const ready=1-b.charges[i]/weapons[i][2]
  const progress=swap&&i===swap.next?(swap.phase==='retract'?1-swap.lift:1+swap.lift)/2:1
  el.lastChild.style.width=Math.min(ready,progress)*100+'%'
 })
}
for(const [i,w] of weapons.entries()){
 const el=document.createElement('button');el.className='slot'
 el.style.setProperty('--accent',w[1]);el.innerHTML='<b>'+(i+1)+'</b><span></span><i></i>'
 el.onclick=()=>choose(i)
 $('weapons').append(el)
 const row=document.createElement('div')
 row.innerHTML='<b></b><span></span>'
 row.firstChild.style.color=w[1]
 $('arsenal').append(row)
}
units.forEach((u,i)=>{
 const el=document.createElement('button')
 el.onclick=()=>{showUnit(i);ping()};$('list').append(el)
})
function localize(){
 document.documentElement.lang=copy.lang
 document.title=copy.page
 document.querySelectorAll('[data-text]').forEach(el=>{el.textContent=copy[el.dataset.text]})
 for(const [id,label,shortcut] of [['language',copy.language,''],['audio',copy.sound,'M'],['full',copy.fullscreen,'F'],['pause',copy.pause,'Esc'],['art',copy.close,'']]){
  $(id).setAttribute('aria-label',label)
  $(id).title=label+(shortcut?' ('+shortcut+')':'')
 }
 $('art').querySelector('img').alt=copy.art
 $('load').textContent=loadFailed?copy.loadError:copy.loading
 $('help').textContent=matchMedia('(pointer:coarse)').matches?copy.touch:copy.desktop
 copy.gear.forEach(([name,desc],i)=>{
  const button=$('weapons').children[i],row=$('arsenal').children[i]
  button.querySelector('span').textContent=name
  button.title=name;button.setAttribute('aria-label',name)
  row.firstChild.textContent=(i+1)+'　'+name
  row.lastChild.textContent=desc
 })
 copy.bugs.forEach(([name,desc,short],i)=>{
  const button=$('list').children[i]
  button.textContent=short;button.title=name;button.setAttribute('aria-label',name)
 })
 refreshUnit()
 if(b){refreshDialog();$('waveName').textContent=copy.waves[b.wave];refreshNotice()}
}
$('language').onclick=()=>{
 toggleLanguage();localize();ping()
 $('language').blur()
}
localize()
$('concept').onclick=()=>{$('art').hidden=false}
$('art').onclick=()=>{$('art').hidden=true}
$('manual').onclick=$('read').onclick=openGuide
document.querySelector('.return').onclick=()=>screen(prior)
$('inspect').onpointerdown=e=>{drag=e.clientX;e.target.setPointerCapture(e.pointerId)}
$('inspect').onpointermove=e=>{if(drag!=null){turn+=(e.clientX-drag)*.015;drag=e.clientX}}
$('start').onclick=start
$('exit').onclick=()=>screen('home')
$('again').onclick=resume
$('pause').onclick=dialog
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{$('full').hidden=true}
}
if(!document.fullscreenEnabled)$('full').hidden=true
$('audio').onclick=()=>{const sound=toggle();$('audio').querySelector('use').setAttribute('href',sound?'#sound':'#quiet');initAudio();ping()}
function cursor(e){aim.x=(e.clientX-innerWidth*.5)/innerHeight;aim.y=e.clientY/innerHeight}
// Only the pointer that is firing may release the trigger. A second touch
// can change weapons without moving the reticle or cancelling continuous fire.
function press(e){
 cursor(e);trigger=e.pointerId;pending=null
 b.shoot(aim.x,aim.y)
}
$('hud').onpointerdown=e=>{
 if(mode!=='play'||e.button!==0)return
 const slot=e.target.closest('.slot')
 initAudio()
 if(slot){
  choose([...$('weapons').children].indexOf(slot))
  if(trigger==null)pending=e.pointerId
  return
 }
 if(trigger!=null||e.target.closest('button'))return
 e.preventDefault()
 $('hud').setPointerCapture(e.pointerId)
 press(e)
}
window.onpointermove=e=>{
 if(mode!=='play')return
 if(pending===e.pointerId&&trigger==null){
  if((e.buttons&1)&&!document.elementFromPoint(e.clientX,e.clientY)?.closest('button')){
   $('hud').setPointerCapture(e.pointerId);press(e)
  }
  return
 }
 if(trigger===e.pointerId||trigger==null)cursor(e)
}
window.onpointerup=window.onpointercancel=e=>{
 if(trigger===e.pointerId)trigger=null
 if(pending===e.pointerId)pending=null
 drag=null
}
let lastScroll=-Infinity
window.addEventListener('wheel',e=>{
 if(mode!=='play'||!e.deltaY)return
 e.preventDefault()
 const now=performance.now()
 if(now-lastScroll>110)choose((b.requested+(e.deltaY>0?1:2))%3)
 lastScroll=now
},{passive:false})
window.onkeydown=e=>{
 if(!ready||e.repeat)return
 if(e.code==='KeyM')$('audio').click()
 if(e.code==='KeyF')$('full').click()
 if(e.key==='Escape'||e.code==='KeyP'){
  if(mode==='play')dialog()
  else if(mode==='dialog'&&!b.end)resume()
  else if(mode==='guide'){if(!$('art').hidden)$('art').hidden=true;else screen(prior)}
 }else if(mode==='play'&&['1','2','3'].includes(e.key))choose(+e.key-1)
 else if(e.key==='Enter'&&!document.activeElement.closest('button')){
  if(mode==='home')start()
  else if(mode==='dialog')resume()
 }
}
window.onblur=()=>{if(mode==='play')dialog()}
document.onvisibilitychange=()=>{if(document.hidden&&mode==='play')dialog()}
$('field').addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='play')dialog()})
function size(){
 resize();aspect=innerWidth/innerHeight
 if(b)b.aspect=aspect
 const d=Math.min(1.7,devicePixelRatio)
 $('fx').width=innerWidth*d;$('fx').height=innerHeight*d
}
function line(x,y,x2,y2,c,w=.002){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
}
function ring(x,y,r,c,w=.002){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
}
function glow(x,y,r,c){
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffff');g.addColorStop(.19,c);g.addColorStop(1,c+'00');ctx.fillStyle=g
 ctx.fillRect(x-r,y-r,2*r,2*r)
}
function overlay(dt){
 const {width:w,height:h}=ctx.canvas
 ctx.setTransform(h,0,0,h,w*.5,0);ctx.clearRect(-aspect/2-1,0,aspect+2,1)
 if(mode==='guide'||mode==='dialog')return
 if(motion){
  for(let i=0;i<90;i++){
   let x=((i*.3741+age*.011)%1-.5)*aspect,y=(i*.519+age*.024)%1
   ctx.fillStyle='rgba(205,245,255,'+(.25+.19*Math.cos(i+age))+')'
   ctx.fillRect(x,y,.0018,.0018)
  }
 }
 if(mode==='home')return
 for(const u of b.units){
  const p=project(u),x=p.x,y=p.y-p.ry-.016,ww=clamp(p.rx*1.42,.04,.16)
  if(u.stationed&&u.type!==4){
   const a=y-.014
   ctx.globalAlpha=.7+.3*Math.cos(age*15)
   line(x-.012,a-.008,x,a,'#ff5721',.005);line(x,a,x+.012,a-.008,'#ff5721',.005)
   ctx.globalAlpha=1
  }
  if(u.hp<u.spec[1]||u.type===4||u.type===2||u.stationed||u.progress>.8){
   ctx.fillStyle='#051325cb';ctx.fillRect(x-ww/2-.002,y-.002,ww+.004,.009)
   ctx.fillStyle=u.type===2?'#bcff42':'#ff5849';ctx.fillRect(x-ww/2,y,ww*u.hp/u.spec[1],.005)
   if(u.type===4){ctx.fillStyle='white';ctx.save();ctx.scale(.001,.001);ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.fillText(copy.bugs[4][0],x*1000,y*1000-10);ctx.restore()}
  }
 }
 paintEffects(ctx,dt,line,ring,glow,muzzle,aim,b)
 const {kick,hit}=combat
 if(damage>0){
  const g=ctx.createRadialGradient(0,.5,.24,0,.5,.85)
  g.addColorStop(0,'#ff221100');g.addColorStop(1,'rgba(255,38,20,'+damage+')')
  ctx.fillStyle=g;ctx.fillRect(-aspect/2,0,aspect,1)
 }
 const {x,y}=aim,c=weapons[b.selected][1],r=b.selected===1?.093:.022+kick*.009
 if(b.selected===2){
  ctx.lineWidth=.004;ctx.strokeStyle='#161232a6';ctx.strokeRect(x-r,y-r,2*r,2*r)
  ctx.lineWidth=.0018;ctx.strokeStyle=c;ctx.strokeRect(x-r,y-r,2*r,2*r)
 }else{ring(x,y,r,'#001729a6',.004);ring(x,y,r,c,.0016)}
 for(let i=0;i<4;i++){
  const dx=Math.cos(i*Math.PI/2),dy=Math.sin(i*Math.PI/2)
  line(x+dx*(r-.006),y+dy*(r-.006),x+dx*(r+.01),y+dy*(r+.01),'white',.0024)
  if(hit>0){const d=.018+hit*.041;line(x+(dx+dy)*.01,y+(dy-dx)*.01,x+(dx+dy)*d,y+(dy-dx)*d,combat.kill>0?'#ff442b':'#ffef93',combat.kill?.005:.0035)}
 }
 ring(x,y,.002,'white',.003)
}
function frame(now){
 const dt=clamp((now-last)/1000,0,.1);last=now
 if(mode!=='dialog')age+=dt
 if(mode==='play'){
  if(trigger!=null)b.shoot(aim.x,aim.y)
  b.step(dt)
  notice-=dt;damage=Math.max(0,damage-dt)
  hud()
  if(b.end)dialog()
 }
 muzzle=draw(mode,b,age,aim,combat,codex,turn)
 overlay(dt)
 if(mode==='play')decayFX(dt)
 requestAnimationFrame(frame)
}
async function boot(){
 try{
  initView();await loadModels()
  size();window.onresize=size;ready=true;screen('home');frame(performance.now());$('load').hidden=true
 }catch(e){console.error(e);loadFailed=true;$('load').textContent=copy.loadError}
}
boot()
