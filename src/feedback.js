import {copy} from './i18n.mjs'
import {stardust,wave,phaseImpact,glass,enemyShots} from './projectiles.js'
import {play} from './sound.js'
import {clamp,weapons} from './sim.mjs'
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
export const combat={}
let effects=[],seq=0
export function resetFX(){
 Object.assign(combat,{orb:null,kick:0,hit:0,kill:0,shake:0,rumble:0,remains:[],punch:[0,0]})
 effects=[];seq=0
}
resetFX()
function add(type,x,y,life,info){
 effects.push({type,x,y,life,t:0,...info})
}
function shower(x,y,c,num,speed,shell=false){
 for(let j=0;j<num;j++){
  const a=Math.random()*6.28,v=speed*(.28+.72*Math.random())
  add(shell?'chip':'spark',x,y,(shell?.33:.15)+Math.random()*(shell?.35:.21),{c,dx:v*Math.cos(a),dy:v*Math.sin(a)-speed*.28,spin:a*4,size:(.002+Math.random()*.005)*(shell?1.45:.6)})
 }
}
export function feedback(type,d){
 const {x,y,n}=d
 if(type==='fire'){
  const {side,duration,from,flight}=d
  seq++
  combat.kick=n===0?.48:1
  combat.punch[side]=combat.kick
  if(n===1){
   combat.orb={from,x,y,duration,flight,age:0}
   play('eject',.42,-.18,1,.052)
  }
  combat.shake=Math.max(combat.shake,[.0018,.006,.004][n])
  add('shot',x,y,[.09,duration,duration+.34][n],{n,side,duration,from,flight})
  play(n===0?'pulse'+seq%4:n===1?'launch':'phase',[.38,.65,.59][n],n===0?(side?.22:-.22):0)
 }else if(type==='venom'||type==='sting'){
  play(type==='venom'?'spit':'needle',type==='venom'?.5:.32,x)
 }else if(type==='hurt'){
  const {kind,side}=d
  const [audio,life,shake,level]={
   slash:['slash',1.36,.009,.46],rend:['slash',1.79,.023,.72],
   ram:['damage',1.12,.079,.97],venom:['splat',1.74,.006,.62],sting:['tick',.49,.003,.31]
  }[kind]
  combat.shake=Math.max(combat.shake,shake)
  if(kind==='ram')combat.rumble=.49
  add('glass',x,y,life,{kind,side})
  play(audio,level,x,kind==='rend'?.63:1)
  if(kind==='rend')play('slash',.46,-x,.84,.105)
 }else if(type==='impact'){
  if(d.count)combat.hit=.155
  add('waveHit',x,y,[.078,.35,.28][n],{n})
  if(n===1){
   play('blast',.86,x)
   combat.shake=Math.max(combat.shake,.015)
   shower(x,y,'#ffb438',38,.79)
   for(let j=0;j<15;j++)add('plume',x,y,.27+Math.random()*.265,{a:j*2.39,r:.038+Math.random()*.051})
  }
  if(n===2)shower(x,y,'#cd80ff',17,.46)
  if(!d.count&&y>.46&&n!==1)shower(x,y,'#bcd6e3',4,.17)
 }else if(type==='strike'){
  const {kind,px,py,id}=d,special=kind!=='hit'
  const c={critical:'#ff5050',guard:'#82dfff',shatter:'#ffcc5c',hit:'#fff5cd'}[kind]
  if(kind==='guard')play('guard',.42,x,1,.022)
  else if(kind==='shatter'){
   play('shatter',.7,x,1,.02);shower(px,py,c,14,.42,true)
  }else if(!d.dead)play('crack'+seq%3,.4,x,kind==='critical'?1.22:1,.023)
  shower(px,py,c,special?16:9,special?.39:.27)
  add('impact',px,py,.132,{c})
  if(!d.dead){
   const old=effects.find(f=>f.type==='label'&&f.id===id&&f.kind===kind&&f.t<.22)
   if(old){old.value+=d.damage;old.t=0;old.x=x;old.y=y-d.ry-(kind==='critical'?.039:0)}
   else add('label',x,y-d.ry-(kind==='critical'?.039:0),.43,{kind,id,c,value:d.damage})
  }
 }else if(type==='kill'||type==='intercept'){
  const c=type==='kill'?['#ff8039','#d78fff','#c9ff39','#ffb74b','#ff3253'][d.type]:'#aeff58'
  const boss=d.type===4
  combat.kill=.23;combat.hit=.225
  combat.shake=Math.max(combat.shake,boss?.016:.004)
  if(d.unit){
   combat.remains.push({u:d.unit,t:0,duration:boss?.84:.42})
   effects=effects.filter(f=>f.id!==d.unit.id)
   add('label',x,y-d.ry,.66,{kind:'kill',value:d.points,c:'#ffcd61'})
  }
  add('burst',x,y,.41,{c,r:clamp((d.rx||.04)*1.03,.045,.189)})
  shower(x,y,c,boss?36:16,boss?.64:.4,true)
  shower(x,y,c,21,.5)
  play('burst'+(seq%3),.61,x,boss?.62:d.type===3?.8:1,.038)
  if(boss)play('roar',.71,0,.69)
 }
}
export function decayFX(dt){
 if(combat.orb&&(combat.orb.age+=dt)>.82)combat.orb=null
 combat.hit-=dt;combat.kill=Math.max(0,combat.kill-dt)
 combat.kick*=Math.exp(-14*dt)
 combat.punch=combat.punch.map(k=>k*Math.exp(-15*dt))
 combat.rumble=Math.max(0,combat.rumble-dt)
 combat.shake*=Math.exp(-18*dt)
 combat.remains=combat.remains.filter(r=>(r.t+=dt)<r.duration)
}
export function paintEffects(ctx,dt,line,ring,glow,muzzle,aim,b){
 enemyShots(ctx,b,glow)
 const selected=b.selected
 const shake=motion?Math.max(combat.shake,.041*(combat.rumble/.49)**1.65)*innerHeight:0
 document.getElementById('world').style.transform=shake>.08?'translate('+((Math.random()-.5)*shake)+'px,'+((Math.random()-.5)*shake)+'px) scale('+(1+1.15*shake/Math.min(innerWidth,innerHeight))+')':'none'
 for(const f of effects){
  const {x,y,life,n,c}=f,t=f.t/life,k=1-t
  ctx.globalAlpha=k
  if(f.type==='shot'){
   ctx.globalAlpha=1
   if(n===0&&selected===0&&!b.swap){
    const drift=Math.hypot(aim.x-x,aim.y-y)
    if(drift<.045)drawLaser(ctx,line,glow,muzzle[f.side],aim,t,k,1-drift/.045)
   }else if(n===1&&f.flight.elapsed<f.duration){
    stardust(ctx,f,f.flight.elapsed/f.duration)
   }else if(n===2){
    wave(ctx,f,Math.max(f.t,f.flight.elapsed))
   }
   if(n!==0&&f.t<.11)glow(f.from.x,f.from.y,.065*(1-f.t/.115),weapons[n][1])
  }else if(f.type==='waveHit'){
   const color=weapons[n][1]
   if(n===1){
    glow(x,y,.14*Math.sqrt(k),color);ring(x,y,.123*Math.sqrt(t),color,.01*k)
    ring(x,y,.095*Math.sqrt(t),'#fff6a8',.002)
   }else if(n===2){
    phaseImpact(ctx,x,y,t)
   }else glow(x,y,.024,color)
  }else if(f.type==='plume'){
   const px=x+Math.cos(f.a)*Math.sqrt(t)*f.r,py=y+Math.sin(f.a)*Math.sqrt(t)*f.r*.8-t*.047
   const r=f.r*(.4+t*.46),g=ctx.createRadialGradient(px,py,0,px,py,r)
   g.addColorStop(0,t<.37?'#ffffd3':'#f77829')
   g.addColorStop(.49,t<.42?'#ff9a11c4':'#744337ab')
   g.addColorStop(1,'#34151200')
   ctx.fillStyle=g;ctx.globalAlpha=k*.71;ctx.fillRect(px-r,py-r,r*2,r*2)
  }else if(f.type==='impact'||f.type==='burst'){
   ctx.globalCompositeOperation='lighter'
   const s=f.r||.036
   glow(x,y,s*1.26*k,c)
   line(x-s*k,y,x+s*k,y,c,.0028*k)
   if(f.r)ring(x,y,s*Math.sqrt(t)*1.42,c,.006*k)
   ctx.globalCompositeOperation='source-over'
  }else if(f.type==='chip'||f.type==='spark'){
   const ft=f.t+.016,px=x+f.dx*ft,py=y+f.dy*ft+.59*ft*ft
   if(f.type==='spark'){
    line(px,py,px-f.dx*.046*k,py-(f.dy+f.t)*.046*k,c,f.size*k)
   }else{
    ctx.save();ctx.translate(px,py);ctx.rotate(f.spin*t)
    ctx.beginPath();ctx.moveTo(-f.size,0);ctx.lineTo(0,-f.size*.6);ctx.lineTo(f.size*.91,f.size*.47);ctx.closePath()
    ctx.fillStyle='#271829';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=.0014*k;ctx.stroke();ctx.restore()
   }
  }
  f.t+=dt
 }
 for(const f of effects){
  if(f.type!=='label')continue
  const t=clamp(f.t/f.life),kill=f.kind==='kill'
  const str=copy.hits[f.kind]+f.value
  ctx.save();ctx.globalAlpha=clamp((1-t)*2.6)
  ctx.translate(f.x,f.y-.026-.052*t);ctx.scale(.001,.001)
  ctx.font='italic 900 '+((kill?29:23)+6*(1-t)**8)+'px "PingFang SC", sans-serif'
  ctx.textAlign='center';ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle='#170f1e'
  ctx.strokeText(str,0,0);ctx.fillStyle=f.c;ctx.fillText(str,0,0);ctx.restore()
 }
 effects=effects.filter(f=>f.t<f.life)
 ctx.globalAlpha=1
 for(const f of effects)if(f.type==='glass')glass(ctx,f)
}

function drawLaser(ctx,line,glow,from,{x,y},t,k,intensity){
 ctx.globalAlpha=k*intensity
 const color=weapons[0][1],a=t*.85
 const sx=from.x+(x-from.x)*a,sy=from.y+(y-from.y)*a
 ctx.globalCompositeOperation='lighter'
 line(sx,sy,x,y,color+'55',.013*k)
 line(sx,sy,x,y,color,.005*k)
 line(sx,sy,x,y,'white',.0016)
 glow(from.x,from.y,.074*k,color)
 ctx.globalCompositeOperation='source-over'
}
