import {Vector3,Quaternion} from 'three'
import {attacks,clamp} from './sim.mjs'

const TAU=2*Math.PI, V=Vector3
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const ramp=(x,start,end)=>smooth((x-start)/(end-start))
const peak=(x,a,b,c)=>ramp(x,a,b)*(1-ramp(x,b,c))
const drift=new WeakMap()

// Cycle length is in unscaled model units. Offsets run front to back, except
// the queen whose leg indices run from the rear to the front.
const gaits=[
 {stride:1.485,lift:.33,swing:.44,hz:1.28,offset:[0,.5],bounce:.066,sway:.059},
 null,
 {stride:1.335,lift:.235,swing:.36,hz:1.1,offset:[0,.32],bounce:.056,sway:.092},
 {stride:1.379,lift:.258,swing:.4,hz:.87,offset:[0,.5,.025],bounce:.084,sway:.08},
 {stride:1.04,lift:.42,swing:.315,hz:.72,offset:[0,.6,.21,.81],bounce:.071,sway:.097}
]

// The GLB contains bind positions in the same coordinates as the meshes.
// Body parts inherit their parent's motion. Legs solve separately against the floor.
export function bindMotion(root,parts,rig){
 const bones=Object.create(null),legs=[]
 for(const part of parts)bones[part.name]=part
 for(const part of parts){
  const spec=rig[part.name],parent=bones[spec.parent]
  const origin=new V(...spec.pivot)
  if(parent)origin.sub(new V(...rig[spec.parent].pivot))
  part.position.copy(origin)
  part.userData.rest=origin
  ;(parent||root).add(part)
  if(!spec.ankle)continue
  const id=part.name,side=id[0]==='R'?1:-1
  const hip=new V(...spec.pivot),knee=new V(...rig[id+'shin'].pivot),ankle=new V(...spec.ankle)
  const thigh=knee.clone().sub(hip),shin=ankle.clone().sub(knee)
  const axis=ankle.clone().sub(hip).normalize()
  const pole=thigh.clone().addScaledVector(axis,-thigh.dot(axis)).normalize()
  legs.push({id,side,index:Number(id[1]),hip,ankle,axis,pole,
   a:thigh.length(),b:shin.length(),upper:thigh.normalize(),lower:shin.normalize(),
   thigh:part,shin:bones[id+'shin'],foot:bones[id+'foot'],contact:new V()})
 }
 root.userData.motion={bones,legs,parts}
}

// Signed time relative to damage or projectile emission. Negative is windup,
// zero is contact, positive is follow-through. No independent attack timer.
export function strikeTime(u){
 if(!u?.stationed)return -Infinity
 const {period,windup}=attacks[u.type]
 return u.until<=windup?-u.until:period-u.until
}
function action(t,u){
 const x=strikeTime(u)
 const load=peak(x,-attacks[t].windup,-.19,-.018)
 const hit=peak(x,-.172,.045,.56)
 const follow=peak(x,.08,.3,.67)
 return {x,load,hit,follow}
}

// Pool slots can change on every kill. Remember footprints on the simulation
// entity itself, never on the pooled meshes. A paused frame advances no phase.
function travel(root,t,u,attack){
 const {legs}=root.userData.motion,age=u.age,k=u.spec[4]
 let state=drift.get(u)
 const dt=state?age-state.age:0
 const yaw=-Math.atan2(u.x,u.z)
 const ram=t===3?-.355*peak(attack.x,-1.12,-.31,-.021)+.87*peak(attack.x,-.236,.017,.707):0
 const x=u.x/k+Math.sin(yaw)*ram,z=-u.z/k+Math.cos(yaw)*ram
 if(!state||dt<0||dt>.24||Math.hypot(x-state.x,z-state.z)>2.5){
  state={x,z,age,yaw,clock:(u.id*.381966)%1,steps:{},weight:0,vx:0,vz:0,bank:0}
  // Incoming units spawn partway through a stride, including reinforcements.
  if(legs.length&&!u.stationed){
   const gait=gaits[t]
   state.weight=1;state.moving=true
   state.vx=Math.sin(yaw)*gait.stride*gait.hz
   state.vz=Math.cos(yaw)*gait.stride*gait.hz
   const initial=state.clock+1
   for(let j=24;j>=0;j--){
    state.clock=initial-j/24
    state.x=x-state.vx*j/(24*gait.hz);state.z=z-state.vz*j/(24*gait.hz)
    for(const leg of legs)stride(leg,state,gait)
   }
  }
  drift.set(u,state)
 }
 if(dt>0&&age!==state.age){
  const dx=x-state.x,dz=z-state.z,speed=Math.hypot(dx,dz)/dt
  const bank=clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))*.19/dt,-1,1)
  // Advance foot contacts at high temporal resolution even on a slow display.
  // A short swing can otherwise be skipped altogether between two frames.
  const n=Math.max(1,Math.ceil(dt*100)),step=dt/n
  const blend=1-Math.exp(-step*13)
  for(let i=0;i<n;i++){
   state.x=x-dx*(n-i-1)/n;state.z=z-dz*(n-i-1)/n
   state.vx+=(dx/dt-state.vx)*blend
   state.vz+=(dz/dt-state.vz)*blend
   state.bank+=(bank-state.bank)*blend
   state.yaw+=(yaw+state.bank*(t===1?.26:.32)-state.yaw)*blend
   state.weight+=(smooth(speed/.71)-state.weight)*blend
   if(legs.length){
    const gait=gaits[t],hz=Math.max(gait.hz,speed/gait.stride)
    state.clock+=hz*step
    state.moving=speed>.036
    for(const leg of legs)stride(leg,state,gait)
   }
  }
  state.age=age
 }
 root.position.x=x*k;root.position.z=z*k;root.rotation.y=state.yaw
 return state
}
const line=new V(),bend=new V(),target=new V(),hip=new V(),knee=new V(),rotation=new Quaternion()
function align(mesh,from,to,bind,length){
 mesh.position.copy(from)
 line.subVectors(to,from)
 mesh.scale.setScalar(line.length()/length)
 mesh.quaternion.setFromUnitVectors(bind,line.normalize())
}
// Analytic two-link IK. Preserve the original outward knee plane. When a long
// lunge reaches full extension, share the residual over both links.
function solve(leg,body,ankle){
 hip.copy(leg.hip).sub(body.userData.rest).applyQuaternion(body.quaternion).add(body.position)
 line.subVectors(ankle,hip)
 const d=Math.max(.001,line.length())
 line.divideScalar(d)
 rotation.setFromUnitVectors(leg.axis,line)
 bend.copy(leg.pole).applyQuaternion(rotation)
 const {a,b}=leg
 const reach=clamp(d,Math.abs(a-b)+.001,a+b-.001)
 const along=(a*a-b*b+reach*reach)/(2*reach)
 knee.copy(hip).addScaledVector(line,along*d/reach).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
 align(leg.thigh,hip,knee,leg.upper,a)
 align(leg.shin,knee,ankle,leg.lower,b)
 if(leg.foot)leg.foot.position.copy(ankle)
}
function stride(leg,state,gait){
 const {x,z,yaw,steps,clock}=state,{side,index,id}=leg
 // Keep a little knee flexion in reserve when reaching forward.
 const ankle=target.copy(leg.ankle)
 const tuck=state.weight*.137
 ankle.x+=(leg.hip.x-ankle.x)*tuck
 ankle.z+=(leg.hip.z-ankle.z)*tuck
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const homeX=x+c*ankle.x+s*ankle.z,homeZ=z-s*ankle.x+c*ankle.z
 const phase=(clock+gait.offset[index]+(side>0?.5:0))%1
 const foot=steps[id]??={x:homeX,z:homeZ,yaw,last:phase,raised:false}
 const landing=phase>=gait.swing||phase<foot.last
 if(foot.raised&&landing){
  foot.raised=false
  foot.landed=state.age
  foot.x=foot.endX;foot.z=foot.endZ
 }
 if(phase<.14*gait.swing&&!foot.raised){
  const error=Math.hypot(foot.x-homeX,foot.z-homeZ)
  if(state.moving||error>.056){
   foot.raised=true;foot.fromX=foot.x;foot.fromZ=foot.z;foot.fromYaw=foot.yaw
  }
 }
 let lift=0,toe=0
 if(foot.raised){
  const p=phase/gait.swing,f=smooth(p)
  const lead=(1-gait.swing)*.51/Math.max(gait.hz,Math.hypot(state.vx,state.vz)/gait.stride)
  const tx=homeX+lead*state.vx,tz=homeZ+lead*state.vz
  // Commit to the landing spot near the end of swing, even if the body
  // suddenly brakes or reverses partway through a ram.
  const adjust=1-ramp(p,.58,.96)
  const endX=tx*adjust+(foot.endX??tx)*(1-adjust)
  const endZ=tz*adjust+(foot.endZ??tz)*(1-adjust)
  foot.endX=endX;foot.endZ=endZ
  const amount=clamp(Math.hypot(endX-foot.fromX,endZ-foot.fromZ)/gait.stride,.28,1)
  lift=Math.sin(p*Math.PI)**2*amount
  toe=(.24*Math.sin(TAU*p))*lift
  foot.x=foot.fromX+(endX-foot.fromX)*f+side*lift*.075*c
  foot.z=foot.fromZ+(endZ-foot.fromZ)*f-side*lift*.075*s
  foot.yaw=foot.fromYaw+(yaw-foot.fromYaw)*f
 }
 foot.last=phase
 foot.lift=lift;foot.toe=toe
}
function plant(leg,state,gait){
 const {x,z,yaw}=state,c=Math.cos(yaw),s=Math.sin(yaw)
 if(!state.steps[leg.id])stride(leg,state,gait)
 const foot=state.steps[leg.id],{lift,toe}=foot
 const dx=foot.x-x,dz=foot.z-z
 target.set(c*dx-s*dz,leg.ankle.y+lift*gait.lift,s*dx+c*dz)
 if(leg.foot)leg.foot.rotation.set(toe,foot.yaw-yaw,0,'YXZ')
 leg.contact.set(foot.x,lift,foot.z)
 leg.landed=state.age-(foot.landed??-Infinity)
}

function scythe(bones,key,side,queen,lower,time,beat,weight,action,delay){
 const arm=bones[key],fore=bones[key+'fore'],blade=bones[key+'blade']
 const x=action.x-delay
 const wind=peak(x,queen?-.83:-.55,-.176,-.022)
 const cut=peak(x,-.151,.048,queen?.63:.46)
 const recover=peak(x,.108,.35,.7)
 const drift=Math.sin(time*2.76+side+(lower?1.25:0))
 const pendulum=weight*Math.sin(beat-.55)*side
 arm.rotation.z=side*(.065*drift+.115*pendulum+.39*wind-.21*cut+.061*recover)
 arm.rotation.y=side*(.08*drift-.1*pendulum+.31*wind-.87*cut)
 arm.rotation.x=.04*drift-.18*wind+.02*cut
 fore.rotation.z=side*(-.062*pendulum+.24*wind-.32*cut)
 fore.rotation.y=side*(.08*drift+.17*wind-.37*cut)
 blade.rotation.z=side*(.054*Math.sin(time*2+side)-.17*wind-.27*cut+.13*recover)
 blade.rotation.y=side*(.17*wind-(lower?.45:.57)*cut)
 blade.rotation.x=-.2*wind-.22*cut+.065*pendulum
}

export function animate(root,t,time,u=null,recoil=0){
 const {bones,legs,parts}=root.userData.motion
 const {body,head}=bones
 for(const p of parts){
  p.position.copy(p.userData.rest);p.rotation.set(0,0,0);p.scale.setScalar(1);p.visible=true
 }
 const attack=action(t,u),{x,load,hit,follow}=attack
 const state=u?travel(root,t,u,attack):null
 const weight=state?.weight||0,beat=TAU*(state?.clock||0)
 const wave=Math.sin(beat),bob=Math.cos(2*beat-.77)
 const breath=Math.sin(time*[3.45,4.2,2.62,1.98,1.83][t])
 const gait=gaits[t]
 if(gait){
  body.position.y+=.019*breath+weight*(gait.bounce*bob-.027)
  body.position.x+=weight*wave*gait.sway
  body.rotation.z=-weight*wave*.051
  body.rotation.x=.02*breath+weight*(.028*Math.sin(beat*2)+.034)
  body.rotation.y=weight*Math.cos(beat)*.047
 }
 body.rotation.x-=recoil*(t===4?.047:.12)
 body.rotation.z+=recoil*.058*Math.sin((u?.id||0)*3)
 body.position.z-=.115*recoil
 if(head){
  head.rotation.x=-.55*body.rotation.x+.022*Math.sin(time*3.42)
  head.rotation.y=.048*Math.sin(time*1.72)-.6*body.rotation.y
 }
 if(t===0||t===4){
  const queen=t===4
  const sideFirst=((u?.swings||0)+(x<0?1:0))%2?1:-1
  const summon=queen&&u?peak(u.ability<1?-u.ability:7-u.ability,-.53,0,.59):0
  body.position.y+=-.123*load+.064*hit-.058*follow+.15*summon
  body.position.z+=-.14*load+(queen?.32:.282)*hit
  body.rotation.x+=-.128*load+(queen?.108:.122)*hit-.066*summon
  body.rotation.y+=sideFirst*(.096*load-.096*hit)
  head.rotation.x+=.092*load-.08*hit-.13*summon
  for(const s of [-1,1]){
   const side=s>0?'R':'L',lag=sideFirst===s?0:.056
   scythe(bones,'claw'+side,s,queen,false,time,beat,weight,attack,lag)
   if(queen){
    scythe(bones,'lower'+side,s,true,true,time,beat,weight,attack,.086+.056-lag)
    bones['claw'+side].rotation.z+=s*.314*summon
   }
  }
  if(!queen){
   bones.abdomen.rotation.y=.14*weight*Math.sin(beat-.76)+.059*breath
   bones.abdomen.rotation.x=.15*load-.101*hit-.046*bob*weight
   bones.tip.rotation.y=.143*weight*Math.sin(beat-1.66)+.086*Math.sin(time*2.64)
  }
 }else if(t===1){
  const bank=state?.bank||0
  const fold=ramp(x,-.79,-.065)*(1-ramp(x,.52,.98))
  let pulse=0
  for(let i=0;i<4;i++)pulse+=peak(x-i*.155,-.036,.017,.124)
  const flap=time*(u?34:9)
  body.position.y+=.089*breath+.021*Math.sin(flap*2)+.087*fold+.059*pulse
  body.position.z-=.113*pulse
  body.rotation.z+=-.29*bank+.076*Math.sin(time*3.31)
  body.rotation.x+=.081*weight-.104*fold-.083*pulse
  bones.tail.rotation.set(-1.11*fold+.097*breath+.12*pulse,0,.104*Math.sin(time*3.16)+bank*.12)
  for(const s of [-1,1]){
   const k=s>0?'R':'L'
   for(const rear of [0,1]){
    const wing=bones[(rear?'wingRear':'wing')+k],phase=flap-rear*.63
    wing.rotation.z=s*((u?.44:.153)*Math.sin(phase)+.047-.037*rear)
    wing.rotation.y=s*(.14*Math.cos(phase)+.024*bank)
    wing.rotation.x=.167*Math.cos(phase+.21)
    bones['hooks'+k+rear].rotation.x=.157*Math.sin(time*3.9+rear+s*.42)+.259*fold
   }
  }
 }else if(t===2){
  const swell=peak(x,-1,-.142,.088)
  body.position.z+=.201*hit-.126*swell
  body.rotation.x+=-.118*swell+.117*hit
  body.position.y+=-.081*swell-.09*hit
  bones.sacs.scale.set(1+.064*swell,1+.186*swell+.036*breath-.113*hit,1+.085*swell)
  bones.sacs.rotation.z=.085*weight*Math.sin(beat-.94)+.048*follow
  bones.mouth.position.z+=.216*hit-.047*swell
  bones.mouth.rotation.x=-.138*hit
  for(const i of [0,1]){
   const open=peak(x-i*.022,-.42,-.013,.291)
   const ring=bones['fang'+i]
   ring.scale.setScalar(.96+.221*open+.033*breath)
   ring.rotation.z=(i?1:-1)*.12*open
  }
 }else{
  const brace=peak(x,-1.12,-.271,-.032)
  const impact=peak(x,-.135,.012,.36)
  body.position.y+=-.187*brace-.129*impact+.062*follow
  body.position.z+=-.098*brace+.294*impact
  body.rotation.x+=.143*brace-.089*impact+.042*follow
  head.rotation.x+=.193*brace-.263*impact
  bones.armor.rotation.x=-.032*weight*Math.cos(beat*2-.38)+.058*impact-.028*follow
  bones.armor.position.y+=.045*weight*Math.sin(2*beat-.92)+.085*impact
  bones.armor.visible=!u?.broken
 }
 for(const leg of legs){
  if(state)plant(leg,state,gait)
  else target.copy(leg.ankle)
  solve(leg,body,target)
 }
}
