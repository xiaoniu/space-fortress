import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {distantGeometry} from '../src/distance.mjs'
for(const [type,file] of ['razor','wasp','spore','bulwark','queen'].entries()){
 const raw=readFileSync('models/'+file+'.glb')
 const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'')
 const parts=new Set()
 let near=0,far=0
 scene.traverse(m=>{
  if(!m.isMesh)return
  const [name,paint]=m.name.split('_')
  parts.add(name)
  const g=m.geometry,p=g.attributes.position
  for(const key of ['normal','color','uv']){
   assert.equal(g.attributes[key].count,p.count)
   assert(g.attributes[key].array.every(Number.isFinite))
  }
  assert(g.index.array.every(i=>i<p.count))
  near+=g.index.count/3
  const low=distantGeometry(g,type,name,paint)
  far+=low.index.count/3
  assert(low.attributes.position.array.every(Number.isFinite))
  assert(low.index.array.every(i=>i<low.attributes.position.count))
 })
 const expected=[['clawL','clawR'],['tail','wingL','wingR'],['L1','R1'],['armor'],['clawL','clawR','R3','L3']]
 for(const part of ['body',...expected[type]])assert(parts.has(part))
 assert(far<near)
 console.log(file,parts.size,'groups;',near,'triangles, distant',far)
}
