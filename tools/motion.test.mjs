import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector3} from 'three'
import {animate,bindMotion,strikeTime} from '../src/motion.mjs'
import {Battle,attacks} from '../src/sim.mjs'

const species=['razor','wasp','spore','bulwark','queen']
function instance(t){
 const bytes=readFileSync(new URL('../models/'+species[t]+'.glb',import.meta.url))
 const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
 const {rig}=doc.scenes[0].extras,root=new Group()
 const groups=[...new Set(doc.nodes.map(n=>n.name.split('_')[0]))]
 assert.deepEqual(groups.sort(),Object.keys(rig).sort())
 bindMotion(root,groups.map(name=>Object.assign(new Group(),{name})),rig)
 return root
}
function encounter(t,progress){
 const b=new Battle()
 b.queue=[];b.units=[]
 b.spawn(t,.41,progress)
 const u=b.units[0]
 u.ability=999
 return {b,u}
}
function pose(root,u){
 root.scale.setScalar(u.spec[4]);root.position.y=u.y
 animate(root,u.type,u.age+u.id,u)
 root.updateMatrixWorld()
}
for(const t of [0,2,3,4]){
 test(species[t]+' plants the same world-space foot through travel, turns and contact',()=>{
  const root=instance(t),{legs}=root.userData.motion
  assert.equal(legs.length,[4,0,4,6,8][t])
  for(const fps of [24,60,120]){
   const {b,u}=encounter(t,.12)
   const last={},lifted=new Set()
   let fixed=0
   for(let i=0;i<(u.spec[2]+6)*fps&&u.swings<2;i++){
    b.step(1/fps);pose(root,u)
    assert(legs.some(l=>l.contact.y===0),'no supporting foot')
    for(const leg of legs){
     // Measure the actual rendered joint, not just the IK target.
     const p=leg.foot?leg.foot.getWorldPosition(new Vector3()):
      leg.shin.localToWorld(leg.lower.clone().multiplyScalar(leg.b))
     assert(Number.isFinite(p.length()))
     const y=leg.ankle.y*u.spec[4]
     assert(p.y>=y-1e-6,'foot below surface')
     if(p.y>y+.09)lifted.add(leg.id)
     const prev=last[leg.id]
     if(prev&&Math.abs(prev.y-y)<1e-7&&Math.abs(p.y-y)<1e-7){
      assert(p.distanceTo(prev)<1e-5,'planted foot drifted')
      fixed++
     }
     last[leg.id]=p
    }
   }
   assert.equal(lifted.size,legs.length)
   assert(fixed>fps*4)
   assert.equal(u.swings,2)
  }
 })
}
for(const [t,name] of species.entries()){
 test(name+' attacks follow simulation time, hold still when paused and recover',()=>{
  const root=instance(t),{parts,bones}=root.userData.motion
  const {b,u}=encounter(t,attacks[t].range)
  const named=['clawRblade','tail','sacs','head','lowerLfore'][t]
  const initial=bones[named].matrix.clone()
  const snapshots=[]
  let pulses=0,lastPulse=false
  for(let f=0;f<260;f++){
   b.step(1/120);pose(root,u)
   const x=strikeTime(u)
   if(f===0)initial.copy(bones[named].matrix)
   if(u.swings&&x<.009){
    assert(x>=0)
    assert(!initial.equals(bones[named].matrix))
    const frozen=parts.map(m=>m.matrixWorld.clone())
    pose(root,u)
    assert(parts.every((m,i)=>m.matrixWorld.equals(frozen[i])))
   }
   if(t===1){
    const pulsed=root.userData.motion.bones.body.position.z<-.06
    if(!lastPulse&&pulsed)pulses++
    lastPulse=pulsed
    assert.notEqual(bones.wingL.rotation.z,bones.wingRearL.rotation.z)
   }
   if(t===4&&x>0&&x<.07)assert.notEqual(bones.clawR.rotation.y,bones.lowerR.rotation.y)
   if(t===3&&x>0&&x<.4){u.broken=true;pose(root,u);assert(!bones.armor.visible)}
   if(t===2)snapshots.push(bones.sacs.scale.y)
   assert(parts.every(m=>m.matrixWorld.elements.every(Number.isFinite)))
  }
  assert.equal(u.swings,1)
  if(t===1)assert.equal(pulses,4)
  if(t===2)assert(Math.max(...snapshots)-Math.min(...snapshots)>.2)
  assert(Math.abs(bones.body.position.z)<.05)
 })
}
