export const units=[
 // name, hull, travel time, damage, model scale, hitbox half width, center, vertical radius
 ['刃足虫',45,11,6,1.25,1.77,1.49,1.29,'抵近堡垒后反复挥动双镰，留下爪痕。每次斩击造成 6 点伤害。'],
 ['紫翼蜂',58,12,2,1.26,1.88,1.59,1.31,'在半空悬停，尾刺四连射。每根蜂针造成 2 点伤害。'],
 ['酸囊虫',115,14,6,1.12,1.87,1.43,1.58,'停在中距离反复喷吐毒液，每团造成 6 点伤害。瞄准绿色毒团可提前击碎。'],
 ['盾甲虫',270,18,16,1.19,2.84,1.91,2.06,'蓄力后冲撞堡垒，每次造成 16 点伤害。相位能量波能剥落背甲。'],
 ['棘冠虫后',2350,33,24,1.45,4.13,4.21,4.24,'召唤援军，近身后四镰重斩，每次造成 24 点伤害。激光或能量波击中核心造成双倍伤害。']
]
export const weapons=[
 ['脉冲速射炮','#55eeff',.087,15,'按住发射蓝色激光，适合追踪快速目标。能量无限。'],
 ['星爆榴弹炮','#ffad45',1.68,116,'抛射旋转的星核弹，弹出空能量匣。落点范围爆炸。充能 1.68 秒。'],
 ['相位能量炮','#d6a3ff',1.15,162,'连续释放七道方形能量波，贯穿目标并破甲。充能 1.15 秒。']
]
// Distance along the approach, time to first strike, repeat period.
export const attacks=[
 {kind:'slash',range:1,windup:.67,period:2.55},
 {kind:'sting',range:.45,windup:.82,period:4.1},
 {kind:'venom',range:.48,windup:1,period:3.6},
 {kind:'ram',range:1,windup:1.12,period:3.6},
 {kind:'rend',range:1,windup:.94,period:2.9}
]
export const changeTime={retract:.19,extend:.22,lock:.05}
export const mountCounts=[2,1,1]
export const travel=[0,.45,.34]
export const waves=[
 ['前沿接触','0000 00 000 000',.92],
 ['低空突袭','100 011 1001 0100 11',.86],
 ['酸雨来袭','200 0120 0021 110 2000',.78],
 ['重甲推进','300 102 0310 002 31100',.75],
 ['虫后降临','400 11 20 300 12 003 110',.86]
]
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
export const horizon=.463
// Coordinates in viewport heights, x relative to center. Projection matches the WebGL camera.
export function project(u){
 return {x:u.x/u.z,y:horizon+(5.6-u.y-u.spec[6])/u.z,rx:u.spec[5]/u.z,ry:u.spec[7]/u.z}
}
function covers(p,x,y,padding){
 return ((x-p.x)/(p.rx+padding))**2+((y-p.y)/(p.ry+padding))**2<=1
}
export function aimDepth(units,{x,y}){
 let near=Infinity
 for(const u of units){
  if(u.z<near&&covers(project(u),x,y,0))near=u.z
 }
 if(Number.isFinite(near))return near
 return y>horizon?clamp(5.6/(y-horizon),12,90):90
}
export class Battle {
 constructor(emit=()=>{}){
  this.emit=emit;this.hp=100;this.time=0;this.kills=0;this.score=0;this.wave=0;this.charges=[0,0,0];this.selected=0;this.swap=null
  this.units=[];this.acid=[];this.stings=[];this.flights=[];this.side=0;this.seq=0;this.end='';this.breakTime=0;this.aspect=1.78;this.begin()
 }
 get requested(){return this.swap?.next??this.selected}
 switchTo(n){
  if(this.end||!weapons[n]||n===this.requested)return
  const progress=this.swap?.lift??1
  // A new choice replaces a pending one. Reversing direction keeps the
  // carriage in its current position, even halfway through a slide.
  const phase=n===this.selected?'extend':'retract'
  const changed=phase!==this.swap?.phase
  this.swap={next:n,phase,lift:progress,settle:0}
  if(changed)this.emit('slide',{phase,weapon:this.selected})
 }
 stepMount(dt){
  const s=this.swap
  if(!s)return
  if(s.phase==='retract'){
   const remaining=s.lift*changeTime.retract
   if(dt+1e-9<remaining){s.lift-=dt/changeTime.retract;return}
   dt=Math.max(0,dt-remaining)
   this.selected=s.next;s.lift=0;s.phase='extend'
   this.emit('slide',{phase:'extend',weapon:this.selected})
  }
  if(s.phase==='extend'){
   const remaining=(1-s.lift)*changeTime.extend
   if(dt+1e-9<remaining){s.lift+=dt/changeTime.extend;return}
   dt=Math.max(0,dt-remaining)
   s.lift=1;s.phase='lock'
   this.emit('slide',{phase:'lock',weapon:this.selected})
  }
  s.settle+=dt/changeTime.lock
  if(s.settle>=1-1e-9)this.swap=null
 }
 begin(){
  const [name,pattern,delay]=waves[this.wave]
  this.queue=[...pattern].flatMap((c,i)=>c===' '?[]:[{at:i*delay+.45,type:+c}])
  // Scouts already on the field signal the approach before the first wave.
  if(this.wave===0){
   this.spawn(0,-.52,.48);this.spawn(0,.26,.32);this.spawn(0,.72,.17)
  }
  this.elapsed=0;this.emit('wave',name)
 }
 spawn(type,lane,progress=0){
  const id=++this.seq,spec=units[type]
  const u={type,spec,id,hp:spec[1],progress,age:0,flash:0,broken:false,ability:5,stationed:false,until:attacks[type].windup,swings:0,burst:0,gap:0,
    lane:lane??(type===4?0:[-.57,.31,.68,-.22,.54,-.71,.04,.43,-.42][(id*4+this.wave)%9])}
  this.move(u);this.units.push(u)
  return u
 }
 move(u){
  const t=clamp(u.progress),fly=u.type===1,queen=u.type===4
  const stop=attacks[u.type].range
  const scale=Math.min(1,this.aspect/1.55)
  u.z=queen?55-39*t:14+47*(1-t)**1.62
  u.y=fly?Math.min(u.z*.32,(12+Math.sin(u.age*2+u.id)*1.5)*(1-t*.59)):0
  const approach=u.lane*(.8+.1*t)+(queen?0:(fly?.19:.053)*Math.sin(u.age*(fly?2.2:1.6)+u.id))
  // Settle into an open lane before attacking, avoiding a single overlapping pile.
  if(t>=stop*.7&&u.slot==null){
   const peers=this.units.filter(o=>o!==u&&o.slot!=null&&
    (stop===1?attacks[o.type].range===1:u.type===o.type))
   const slots=queen?[0]:stop<1?[-.48,-.23,0,.23,.48]:[-.43,-.21,0,.21,.43]
   const cost=x=>Math.abs(x-approach*.54)+peers.reduce((a,o)=>a+(x===o.slot?3:0),0)
   u.slot=slots.reduce((best,x)=>cost(x)<cost(best)?x:best)
   const occupied=new Set(peers.filter(o=>o.slot===u.slot).map(o=>o.row))
   u.row=0
   while(occupied.has(u.row))u.row++
  }
  const blend=clamp((t/stop-.7)/.3),ease=blend*blend*(3-2*blend)
  u.z+=ease*((u.row||0)*4.1+(u.type===3?1:0))
  const lateral=approach*(.68*u.z+1.45)*(1-.3*t*t)
  u.x=scale*(lateral*(1-ease)+(u.slot||0)*u.z*ease)
 }
 hurt(kind,amount,x,y,side=1){
  if(this.end)return
  this.hp=Math.max(0,this.hp-amount)
  this.emit('hurt',{kind,amount,x,y,side})
  if(!this.hp)this.end='lost'
 }
 shoot(x,y){
  const n=this.selected
  if(this.end||this.swap||this.breakTime>0||this.charges[n]>0)return false
  this.charges[n]=weapons[n][2]
  const shot={x,y,n,side:mountCounts[n]===1?0:this.side,elapsed:0,duration:travel[n]}
  if(mountCounts[n]===2)this.side=1-this.side
  this.emit('fire',shot)
  if(n===0)this.impact(shot)
  else this.flights.push(shot)
  return true
 }
 impact({x,y,n}){
  const w=weapons[n]
  let count=0,killed=0
  for(const a of this.acid){
    if(Math.hypot(x-a.x,y-a.y)<(n===1?.113:.033)){
      a.dead=true;this.emit('intercept',a);count++
    }
  }
  this.acid=this.acid.filter(a=>!a.dead)
  const sorted=[...this.units].sort((a,b)=>a.z-b.z)
  for(const u of sorted){
   const p=project(u),dx=x-p.x,dy=y-p.y
   const extra=n===1?.093:n===2?.015:.008
   if(!covers(p,x,y,extra))continue
   const armour=u.type===3&&!u.broken
   const critical=u.type===4&&n!==1&&Math.hypot(dx,dy+.37/u.z)<1.08/u.z
   const damage=w[3]*(armour&&n===0?.36:critical?2:1)
   u.hp-=damage;u.flash=.136;count++
   const broken=armour&&(n===2||u.hp<=u.spec[1]*.5)
   if(broken)u.broken=true
   const kind=broken?'shatter':armour?'guard':critical?'critical':'hit'
   u.recoil=n===0?.53:1
   this.emit('strike',{...p,id:u.id,kind,damage:Math.round(damage),n,dead:u.hp<=0,
     px:n===1?p.x:x,py:n===1?p.y:y})
   if(u.hp<=0){
    this.kills++;this.score+=[100,150,250,400,2000][u.type]
    killed++;this.emit('kill',{...p,type:u.type,points:[100,150,250,400,2000][u.type],unit:{...u}})
   }
   if(n===0)break
  }
  this.units=this.units.filter(u=>u.hp>0)
  this.emit('impact',{x,y,n,count,killed})
 }
 launch(u,kind){
  const p=project(u),isBee=kind==='sting',k=u.spec[4]/u.z
  const i=isBee?4-u.burst:0
  const sx=p.x,sy=p.y+(isBee?1.42:.35)*k
  const target=clamp(p.x*.56+Math.sin(u.id*5+u.swings*2)*.128+(i-1.5)*.036,-this.aspect*.38,this.aspect*.38)
  const shot={sx,sy,x:sx,y:sy,tx:target,ty:.51+.15*Math.cos(u.id+u.swings+i*.97),
   kind,damage:u.spec[3],duration:isBee?.63:2.15,t:0}
  const incoming=isBee?this.stings:this.acid
  incoming.push(shot)
  this.emit(kind,shot)
 }
 attack(u,dt){
  const {kind,period}=attacks[u.type]
  u.until-=dt
  if(u.until<=0){
   u.until+=period;u.swings++
   if(kind==='sting'){u.burst=4;u.gap=0}
   else if(kind==='venom')this.launch(u,kind)
   else {
    const p=project(u)
    this.hurt(kind,u.spec[3],p.x*.65,clamp(p.y-.15,.38,.63),u.swings%2?1:-1)
   }
  }
  if(u.burst>0){
   u.gap-=dt
   if(u.gap<=0){this.launch(u,'sting');u.burst--;u.gap+=.155}
  }
 }
 advanceShot(a,dt){
  a.t=Math.min(1,a.t+dt/a.duration)
  const t=a.t
  a.x=a.sx+(a.tx-a.sx)*t
  a.y=a.sy+(a.ty-a.sy)*t-(a.kind==='venom'?.19*Math.sin(t*Math.PI):0)
  if(t===1)this.hurt(a.kind,a.damage,a.x,a.y)
  return t<1
 }
 step(dt){
  if(this.end)return
  this.stepMount(dt)
  this.time+=dt
  this.charges=this.charges.map(t=>Math.max(0,t-dt))
  if(this.breakTime>0){
    this.breakTime-=dt
    if(this.breakTime<=0){this.breakTime=0;this.wave++;this.begin()}
    return
  }
  this.elapsed+=dt
  while(this.queue.length&&this.queue[0].at<=this.elapsed)this.spawn(this.queue.shift().type)
  for(const u of [...this.units]){
   u.age+=dt;u.flash=Math.max(0,u.flash-dt)
   const spec=attacks[u.type]
   if(!u.stationed){
    u.progress=Math.min(spec.range,u.progress+dt/u.spec[2])
    if(u.progress>=spec.range)u.stationed=true
   }
   this.move(u)
   if(u.type===4&&(u.ability-=dt)<=0){
    this.spawn(0,-.48,.28);this.spawn(0,.48,.28);u.ability+=7;this.emit('summon')
   }
  }
  // Arrivals resolve before contact attacks. A kill can interrupt a windup.
  this.flights=this.flights.filter(f=>{
   f.elapsed+=dt
   if(f.elapsed+1e-8<f.duration)return true
   this.impact(f)
   return false
  })
  this.acid=this.acid.filter(a=>this.advanceShot(a,dt))
  this.stings=this.stings.filter(a=>this.advanceShot(a,dt))
  for(const u of this.units){
   if(this.end)break
   if(u.stationed)this.attack(u,dt)
  }
  if(!this.end&&!this.units.length&&!this.queue.length&&!this.acid.length&&!this.stings.length&&!this.flights.length){
   if(this.wave===waves.length-1)this.end='won'
   else {this.breakTime=3.8;this.emit('rest')}
  }
 }
}
