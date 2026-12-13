import {starPosition} from './starburst.js'
import {clamp} from './sim.mjs'

// Positions are in viewport heights, shared by the reticle and hit tests.
const tau=Math.PI*2
function ellipse(ctx,x,y,rx,ry,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);ctx.fill()
}
function soft(ctx,x,y,r,color){
 const fade=ctx.createRadialGradient(x,y,0,x,y,r)
 fade.addColorStop(0,color);fade.addColorStop(1,color.slice(0,7)+'00')
 ctx.fillStyle=fade;ctx.fillRect(x-r,y-r,2*r,2*r)
}
function path(ctx,pts,color,width){
 ctx.beginPath()
 pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
 if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 else{ctx.closePath();ctx.fillStyle=color;ctx.fill()}
}
// Light and sparks only. The Starburst orb and its ejected sleeve are meshes.
export function stardust(ctx,f,t){
 const head=starPosition(f,t),size=Math.min(1,innerWidth/innerHeight/1.15)
 ctx.save()
 ctx.globalCompositeOperation='lighter'
 const r=size*.33/(f.from.depth+6.2*t)
 soft(ctx,head.x,head.y,r*2.48,'#ff861543')
 for(let j=0;j<27;j++){
  const lag=(1+j%9)*.022+(j%3)*.012,u=t-lag
  if(u<0)continue
  const p=starPosition(f,u),a=j*2.4+t*7
  const x=p.x+Math.sin(a)*lag*.195*size,y=p.y+Math.cos(a)*lag*.17*size
  if(Math.hypot(x-head.x,y-head.y)<r*.92)continue
  const w=(1-lag*3.2)*.006*size
  soft(ctx,x,y,w*3,j%4?'#ff8829c9':'#4edaffc4')
  ellipse(ctx,x,y,w*.54,w*.54,j%4?'#ffe28d':'#b9faff')
 }
 ctx.restore()
}

function square(ctx,r,width,color){
 ctx.strokeStyle=color;ctx.lineWidth=width
 ctx.strokeRect(-r,-r,r*2,r*2)
}
export function phaseImpact(ctx,x,y,t){
 ctx.save();ctx.translate(x,y);ctx.rotate(.08)
 square(ctx,.018+.076*t,.011*(1-t),'#ae67ff7d')
 square(ctx,.018+.076*t,.003*(1-t),'#f9edff')
 square(ctx,.011+.052*t,.003*(1-t),'#de88ff')
 ctx.restore()
}
export function wave(ctx,f,seconds){
 const {from,x,y,duration}=f,dx=x-from.x,dy=y-from.y
 const length=Math.hypot(dx,dy)
 const strength=clamp(length/.47,.62,1)
 ctx.save()
 ctx.lineJoin='miter'
 for(let i=0;i<7;i++){
  const t=(seconds-i*.053)/duration
  if(t<0||t>1)continue
  const r=(.021+.035*t)*strength
  ctx.save()
  ctx.translate(from.x+dx*t,from.y+dy*t)
  // A shallow foreshortening keeps all four corners legible from the cockpit.
  ctx.transform(.91,.13*dx,-.105,.98,0,0)
  ctx.globalAlpha=clamp((1-t)*10)*(.99-.046*i)
  square(ctx,r,.018,'#8325ff45')
  square(ctx,r,.009,'#812dffe8')
  square(ctx,r,.0045,'#d6a4ff')
  square(ctx,r,.0021,'#fffaff')
  for(let j=0;j<4;j++){
   ctx.rotate(Math.PI/2)
   path(ctx,[[-r*.45,-r*.78],[-r*.78,-r*.78],[-r*.78,-r*.45]],'#96eeff',.0023)
   soft(ctx,r,r,.013,'#eabaffc2')
  }
  ctx.restore()
 }
 ctx.restore()
}
export function enemyShots(ctx,b,glow){
 for(const a of b.acid){
  const {x,y,t}=a,r=.017+.031*t*t
  soft(ctx,x,y,r*2.28,'#9cf91ccf')
  for(let j=1;j<=8;j++){
   const u=Math.max(0,t-j*.008)
   const tx=a.sx+(a.tx-a.sx)*u,ty=a.sy+(a.ty-a.sy)*u-.19*Math.sin(u*Math.PI)
   ellipse(ctx,tx+Math.cos(j*5+t*8)*r*.36,ty,r*(1-j/10),r*(1-j/10),'#8ad812cf')
  }
  const goo=ctx.createRadialGradient(x-r*.39,y-r*.48,0,x,y,r)
  ;['#ffffff','#e9ff59','#97e70d','#366d12','#c1ff40'].forEach((c,i)=>goo.addColorStop(i*.25,c))
  ellipse(ctx,x,y,r,r,goo)
  for(let j=0;j<5;j++){
   const p=t*6+j*1.25
   ellipse(ctx,x+Math.sin(p)*r*1.49,y+Math.cos(p)*r*1.44,r*.16,r*.18,'#cbff36')
  }
 }
 for(const a of b.stings){
  const {x,y,t}=a,s=.006+.011*t
  glow(a.sx,a.sy,.032*clamp(1-t*2)+.0001,'#ffbf27')
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(a.ty-a.sy,a.tx-a.sx));ctx.scale(s,s)
  soft(ctx,0,0,2.6,'#ff9222ef')
  path(ctx,[[-5,0],[-.82,-.42],[1.5,0],[-.82,.42]],'#ffac1d')
  path(ctx,[[-1.66,0],[-.6,-.33],[1.64,0],[-.6,.33]],'#fffede')
  ctx.restore()
 }
}
function scratches(ctx,f,heavy){
 const t=f.t/f.life,count=heavy?4:2
 const d=heavy?.32:.22
 ctx.scale(f.side,1)
 for(let j=0;j<count;j++){
  const u=(j-(count-1)/2)*.071
  const flip=heavy&&j%2?-1:1
  ctx.save();ctx.translate(u,0);ctx.scale(flip,1)
  const p=clamp((f.t-j*.016)*11)
  const top=[-d*.73,-d],tip=[d*(1.48*p-.73),d*(2*p-1)+Math.sin(j)*.034]
  const mid=[-d*.73+d*p*.67,-d+d*p]
  const points=[top,[mid[0]-.008,mid[1]],tip,[mid[0]+.009,mid[1]-.002]]
  path(ctx,points,'#190c19db')
  path(ctx,[top,points[1],tip],'#e7faff',.0023)
  path(ctx,[top,points[3],tip],'#740727',.004)
  if(t<.3){
   ctx.globalAlpha=1-t/.3
   path(ctx,[top,mid,tip],'#ff3b2188',.026);path(ctx,[top,mid,tip],'#ffedbd',.006)
   soft(ctx,...tip,.06,'#ff4f22eb')
  }
  ctx.restore()
 }
}
function splatter(ctx,t){
 ctx.globalAlpha=clamp((1-t)*1.6)
 soft(ctx,0,0,.26,'#88ce239a')
 for(let i=0;i<30;i++){
  const a=i*2.4,r=.041+.135*(i%7)/7
  const x=r*Math.cos(a),y=r*Math.sin(a)
  const w=.004+.024*((i*17)%11)/11,h=w+t*t*.08*(i%3)/2
  ellipse(ctx,x,y+h-w,w,h,'#598309ab')
  ellipse(ctx,x-.002,y-w*.22,w*.8,w*.76,'#b9ef28ca')
  ellipse(ctx,x-w*.27,y-w*.54,w*.33,w*.16,'#f3ff99ca')
 }
}
export function glass(ctx,f){
 const t=clamp(f.t/f.life)
 ctx.save();ctx.translate(f.x,f.y);ctx.globalAlpha=clamp((1-t)*2.2)
 if(f.kind==='slash'||f.kind==='rend')scratches(ctx,f,f.kind==='rend')
 else if(f.kind==='venom')splatter(ctx,t)
 else{
  const ram=f.kind==='ram',r=ram?.212:.061
  soft(ctx,0,0,r*(1-t),ram?'#eef9ffb2':'#ffc230b3')
  for(let i=0;i<(ram?13:7);i++){
   const a=i*2.4,l=r*(.4+i%5*.19)
   const arm=[[0,0],[l*.26,l*.08],[l*.46,-l*.04],[l*.67,l*.05],[l,0]]
   ctx.save();ctx.rotate(a)
   path(ctx,arm,'#14253cbf',.004);path(ctx,arm,ram?'#ecffff':'#fff6ae',.0016)
   if(ram)path(ctx,[arm[2],[l*.58,-l*.28],[l*.89,-l*.32]],'#dcf9ffb3',.0017)
   ctx.restore()
  }
  ellipse(ctx,0,0,ram?.012:.006,ram?.012:.006,'#071224cf')
 }
 ctx.restore()
}
