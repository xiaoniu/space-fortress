import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Object3D,PerspectiveCamera,Vector3} from 'three'
import {aimDepth,horizon,project,units,mountCounts} from '../src/sim.mjs'
import {pointAtReticle} from '../src/aim.mjs'

function cameraFor(aspect){
 const cam=new PerspectiveCamera(53.130102,aspect,.1,140)
 cam.position.y=5.6
 cam.projectionMatrix.elements[9]=2*horizon-1
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 return cam
}
function rig(length,count=2){
 return Array.from({length:count},()=>{
  const root=new Group(),point=new Object3D()
  point.position.z=-length
  root.add(point)
  return {root,point}
 })
}
test('all active axes pass through the reticle, including the reported right-side aim',()=>{
 let maxError=0,checks=0
 for(const [w,h] of [[1005,759],[1920,1080],[390,844],[2560,1080]]){
  const aspect=w/h,cam=cameraFor(aspect)
  for(const [weapon,length] of [1.91,1.85,2.25].entries()){
   const pair=rig(length,mountCounts[weapon])
   for(const [u,v] of [[846/1005,366/759],[.5,.5],[.04,.06],[.95,.76],[.11,.88],[.5,.17]]){
    const aim={x:(u-.5)*aspect,y:v}
    for(const punch of [[0,0],[.48,0],[1,0],[0,1]]){
     const tips=pointAtReticle(cam,pair,[],aim,punch)
     pair.forEach(({root},i)=>{
      const base=root.position.clone().project(cam)
      const x=base.x*aspect/2,y=(1-base.y)/2
      const dx=tips[i].x-x,dy=tips[i].y-y
      const error=h*Math.abs(dx*(v-y)-dy*(aim.x-x))/Math.hypot(dx,dy)
      assert.ok(error<.01,'projected error '+error+' px')
      assert.ok(dx*(aim.x-tips[i].x)+dy*(v-tips[i].y)>0)
      maxError=Math.max(error,maxError);checks++
     })
    }
   }
  }
 }
 console.log({checks,maxErrorPixels:maxError})
})
test('both sides converge at the nearer creature and recoil keeps the same world line',()=>{
 const near={spec:units[0],x:4,y:0,z:21}
 const aim=project(near),far={...near,x:4.1,z:21.5}
 assert.equal(aimDepth([far,near],aim),near.z)
 const cam=cameraFor(1.6),pair=rig(1.91)
 const target=new Vector3(near.x,near.spec[6],-near.z)
 for(const punch of [[0,0],[1,.48]]){
  pointAtReticle(cam,pair,[far,near],aim,punch)
  for(const {root,point} of pair){
   const tip=point.getWorldPosition(new Vector3())
   const axis=tip.clone().sub(root.position).normalize()
   assert.ok(target.clone().sub(tip).normalize().distanceTo(axis)<1e-7)
  }
 }
})
test('both single mounts stay at screen center through recoil and deployment',()=>{
 for(const aspect of [390/844,1005/759,16/9,21/9]){
  const cam=cameraFor(aspect)
  for(const length of [1.85,2.25]){
   const guns=rig(length,1)
   const height=[]
   for(const u of [0,.3,.6,.9,1]){
    const [tip]=pointAtReticle(cam,guns,[],{x:0,y:.52},[0],{lift:u,phase:'extend'})
    assert(Math.abs(tip.x)<1e-9)
    assert.equal(guns[0].root.visible,u>0)
    height.push(tip.y)
   }
   assert(height.every((y,i)=>i===0||y<height[i-1]))
   const [tip]=pointAtReticle(cam,guns,[],{x:0,y:.52},[1])
   assert(Math.abs(tip.x)<1e-9)
  }
 }
})
