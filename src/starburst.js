import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp,horizon} from './sim.mjs'

const TAU=Math.PI*2
const alloy=(color,shine=38)=>new T.MeshPhongMaterial({
 color,specular:0xcde2ff,shininess:shine,fog:false,side:T.DoubleSide
})
const luminous=color=>new T.MeshBasicMaterial({color,fog:false,side:T.DoubleSide})
function mesh(parent,geo,mat,x=0,y=0,z=0){
 const obj=new T.Mesh(geo,mat)
 obj.position.set(x,y,z)
 parent.add(obj)
 return obj
}

// A luminous sphere in a rotating cage. Slits between the ceramic tiles
// expose the hot inner shell from every viewing angle.
function starCore(m){
 const core=new T.Group(),cage=new T.Group(),gyro=new T.Group()
 core.add(cage,gyro)
 mesh(cage,new T.SphereGeometry(.818,36,18),m.amber)
 mesh(cage,new T.TorusGeometry(.835,.081,9,48),m.sun).rotation.x=Math.PI/2
 for(let i=0;i<6;i++){
  const az=i*TAU/6
  for(const polarity of [1,-1]){
   const phi=az+(polarity>0?.035:.11)
   const theta=polarity>0?.47:Math.PI/2+.19
   // Stepped dark backing and beveled outer segments.
   mesh(cage,new T.SphereGeometry(.933,10,7,phi, .908,theta,.916),m.carbon)
   mesh(cage,new T.SphereGeometry(.966,10,7,phi+.066,.79,theta+.065,.782),i%3===0?m.silver:m.graphite)
   mesh(cage,new T.SphereGeometry(.981,9,3,phi+.111,.7,theta+.119,.065),m.gold)
   mesh(cage,new T.SphereGeometry(.986,6,4,phi+.265,.38,theta+.416,.098),m.ice)
  }
 }
 for(const side of [-1,1]){
  const cap=new T.Group()
  cage.add(cap);cap.rotation.x=side<0?Math.PI:0
  mesh(cap,new T.CylinderGeometry(.32,.49,.22,12),m.graphite,0,.818)
  mesh(cap,new T.CylinderGeometry(.28,.28,.036,12),m.sun,0,.941)
  mesh(cap,new T.TorusGeometry(.36,.043,7,20),m.gold,0,.919).rotation.x=Math.PI/2
  mesh(cage,new T.TorusGeometry(.921,.048,8,40),m.gold,0,.17*side).rotation.x=Math.PI/2
 }
 // An independently turning orbital ring and its small counterweights.
 for(let i=0;i<3;i++){
  mesh(gyro,new T.TorusGeometry(1.178,.049,8,32,1.76),m.carbon).rotation.z=i*TAU/3
  mesh(gyro,new T.TorusGeometry(1.188,.031,7,32,1.74),m.sun,0,0,.047).rotation.z=i*TAU/3
  const angle=i*TAU/3-.154
  mesh(gyro,new RoundedBoxGeometry(.172,.323,.185,1,.04),m.silver,1.178*Math.cos(angle),1.178*Math.sin(angle)).rotation.z=angle
 }
 mesh(gyro,new T.TorusGeometry(1.082,.025,8,54),m.ice).rotation.x=1.41
 return {core,cage,gyro}
}

function spentCell(m){
 const cell=new T.Group()
 // Hollow faceted sleeve with a recessed, dark inner opening.
 mesh(cell,new T.CylinderGeometry(.4,.4,1.41,8,1,true),m.graphite)
 mesh(cell,new T.CylinderGeometry(.325,.325,1.36,8,1,true),m.carbon)
 mesh(cell,new T.CylinderGeometry(.4,.4,.178,8),m.carbon,0,-.68)
 for(const y of [-.71,.71]){
  mesh(cell,new T.CylinderGeometry(.454,.454,.104,8,1,true),m.gold,0,y)
  mesh(cell,new T.RingGeometry(.318,.455,8),m.silver,0,y+Math.sign(y)*.051).rotation.x=-Math.PI/2
  mesh(cell,new T.CylinderGeometry(.419,.419,.059,8,1,true),m.amber,0,y*.72)
 }
 for(let i=0;i<8;i++){
  const a=(i+.5)*TAU/8
  const band=new T.Group()
  band.rotation.y=a
  cell.add(band)
  mesh(band,new RoundedBoxGeometry(.229,.715,.073,1,.028),i%2?m.gold:m.silver,0,0,.37)
  mesh(band,new T.BoxGeometry(.103,.427,.029),m.carbon,0,0,.412)
  mesh(band,new T.BoxGeometry(.054,.254,.031),m.sun,0,-.05,.414)
 }
 return cell
}

export function starPosition(f,u){
 const {from,x,y}=f,dx=x-from.x,dy=y-from.y
 const lift=Math.min(.172,.094+.106*Math.hypot(dx,dy),Math.max(.02,(from.y+y)/2-.075))
 return {x:from.x+dx*u,y:from.y+dy*u-4*lift*u*(1-u)}
}

export function createStarburst(scene,camera){
 const m={carbon:alloy(0x090f1e),graphite:alloy(0x25334e,19),gold:alloy(0xe89840),
  silver:alloy(0xb5c7dc),sun:luminous(0xffffba),ice:luminous(0x87faff),amber:luminous(0xff8b09)}
 const {core,cage,gyro}=starCore(m),cell=spentCell(m)
 const light=new T.PointLight(0xff9422,0,2,1.5)
 scene.add(core,cell,light)
 function position(obj,x,y,depth){
  obj.position.set(x*depth,(horizon-y)*depth,-depth).applyMatrix4(camera.matrixWorld)
 }
 return f=>{
  core.visible=cell.visible=false;light.intensity=0
  if(!f)return
  const time=f.age,t=clamp(f.flight.elapsed/f.duration)
  const size=Math.min(1,camera.aspect/1.15)
  if(t<1){
   const a=starPosition(f,t),depth=f.from.depth+6.2*t
   core.visible=true
   position(core,a.x,a.y,depth)
   core.scale.setScalar(.33*size)
   cage.rotation.set(.58+t*3.9,.3+t*7.33,.47+t*2.6)
   gyro.rotation.set(1.11+.55*Math.sin(t*5),t*4.85,.32+t*6.2)
   light.position.copy(core.position)
   light.intensity=1.4*(1-t)**2
  }
  const a=f.from.vent,u=(time-.052)/.75
  if(u>=0&&u<1){
   cell.visible=true
   // The empty power cell spins away from the side hatch independently.
   const depth=a.depth*(1-u*.34)
   position(cell,a.x-u*1.16*size,a.y-1.08*u+1.53*u*u,depth)
   cell.scale.setScalar(.139*size)
   cell.rotation.set(.42+.48*Math.sin(u*9),.36+u*10,.89+u*8.67,'ZXY')
  }
 }
}
