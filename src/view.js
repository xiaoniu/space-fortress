import {bindMotion,animate} from './motion.mjs'
import {distantGeometry} from './distance.mjs'
import {pointAtReticle} from './aim.mjs'
import * as T from 'three'
import {createStarburst} from './starburst.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import razor from '../models/razor.glb'
import wasp from '../models/wasp.glb'
import spore from '../models/spore.glb'
import bulwark from '../models/bulwark.glb'
import queen from '../models/queen.glb'
import {horizon,clamp,mountCounts} from './sim.mjs'

const noiseSize=256,noiseData=new Uint8Array(noiseSize**2)
let seed=337
for(let i=0;i<noiseData.length;i++){seed=(seed*16807)%2147483647;noiseData[i]=seed%256}
const grain=new T.DataTexture(noiseData,noiseSize,noiseSize,T.RedFormat)
grain.wrapS=grain.wrapT=T.RepeatWrapping
grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true
const atlas=new T.Texture(document.querySelector('#art img'))
atlas.colorSpace=T.SRGBColorSpace
atlas.anisotropy=4
const loader=new GLTFLoader(),templates=[]
export async function loadModels(){
 await atlas.image.decode()
 atlas.needsUpdate=true
 for(const data of [razor,wasp,spore,bulwark,queen]){
  const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  const groups={}
  scene.updateMatrixWorld(true)
  scene.traverse(m=>{
   if(!m.isMesh)return
   const [name,paint]=m.name.split('_'),g=m.geometry.clone().applyMatrix4(m.matrixWorld),c=m.material.color
   const glow=paint==='fire'||paint==='core'?1:paint==='heart'?.24:paint.endsWith('wing')?.37:paint==='sac'?.35:0
   const tint=paint.endsWith('wing')?.93:paint==='sac'?.86:paint==='ivory'?.59:paint==='plate'?.377:paint==='shell'?.32:0
   const n=g.attributes.position.count,arr=new Float32Array(n*3),surface=new Float32Array(n*3)
   for(let i=0;i<n;i++){
    arr.set([c.r,c.g,c.b],i*3)
    surface.set([glow,tint,g.attributes.color?.getX(i)??1],i*3)
   }
   if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2))
   g.setAttribute('color',new T.BufferAttribute(arr,3))
   g.setAttribute('surface',new T.BufferAttribute(surface,3))
   const far=distantGeometry(g,templates.length,name,paint)
   ;(groups[name]??=[]).push({g,far})
  })
  const rig=scene.userData.rig
  const meshes=Object.entries(groups).map(([name,parts])=>{
   const g=mergeGeometries(parts.map(p=>p.g))
   const far=mergeGeometries(parts.map(p=>p.far))
   const pivot=new T.Vector3(...rig[name].pivot)
   g.translate(-pivot.x,-pivot.y,-pivot.z)
   far.translate(-pivot.x,-pivot.y,-pivot.z)
   return {name,g,far}
  })
  templates.push({meshes,rig})
 }
}
function bug(t){
 const root=new T.Group()
 const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x695957,shininess:37})
 mat.onBeforeCompile=s=>{
  s.uniforms.grain={value:grain}
  s.uniforms.chitin={value:atlas}
  const vary='varying vec3 skin; varying vec3 finish; varying vec2 detailUV;\n'
  s.vertexShader=vary+'attribute vec3 surface;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinish=surface;skin=position;detailUV=uv;')
  s.fragmentShader=vary+'uniform sampler2D grain;uniform sampler2D chitin;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=finish.x*diffuseColor.rgb*2.25;')
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  vec2 p=vec2(skin.x+skin.z*.43,skin.y+skin.z*.67);
  float d=texture2D(grain,p*.071).r;
  float scratch=texture2D(grain,p*vec2(.91,.17)+.004*d).r;
  float grainValue=texture2D(grain,p*1.72).r;
  vec3 plate=texture2D(chitin,detailUV).rgb;
  float relief=dot(plate,vec3(.3,.6,.1));
  float occlusion=finish.z;
  float grooves=texture2D(grain,vec2(p.x*.32+.012*d,p.y*.078)).r;
  diffuseColor.rgb=mix(diffuseColor.rgb,plate,finish.y);
  diffuseColor.rgb*=.72+.56*grooves;
  diffuseColor.rgb*=occlusion*(.11+1.01*d+.51*grainValue+.32*scratch);
  diffuseColor.rgb+=vec3(.171,.109,.067)*smoothstep(.615,.875,scratch)*occlusion;
  `).replace('#include <normal_fragment_maps>',`
  #include <normal_fragment_maps>
  normal=normalize(normal+vec3(d+grooves-1.,grainValue-.5,scratch-.5)*.302);
  `).replace('#include <opaque_fragment>',`
  float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
  outgoingLight+=edge*vec3(.171,.126,.1)*(.5+scratch)*occlusion;
  outgoingLight-=reflectedLight.directSpecular*(1.-occlusion*(.65+relief));
  #include <opaque_fragment>
  `)
 }
 const {meshes,rig}=templates[t]
 const parts=meshes.map(({name,g,far})=>{
  const part=new T.Mesh(g,mat)
  part.userData.close=g;part.userData.far=far
  part.name=name
  return part
 })
 bindMotion(root,parts,rig)
 root.userData.mat=mat
 return root
}
const guideCam=new T.PerspectiveCamera(26,1,.1,140)
const sc=new T.Scene(),cam=new T.PerspectiveCamera(53.130102,1,.1,140)
cam.position.y=5.6
sc.add(new T.HemisphereLight(0xc3e3ff,0x9563a1,1.56))
function sun(x,y,z,color,i){const l=new T.DirectionalLight(color,i);l.position.set(x,y,z);sc.add(l)}
sun(6,7,-5,0xffc07d,4.3);sun(-6,3,1,0x72caff,2.2);sun(1,5,5,0xffe1cc,1.26)
const keyLight=new T.DirectionalLight(0xffdfbf,1.72)
keyLight.position.set(4,2,6)
sc.add(keyLight)
sc.fog=new T.FogExp2(0x93b9d6,.008)
function shadowTexture(){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#040717ff');grad.addColorStop(.46,'#050818bd');grad.addColorStop(1,'#06162800')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}
const shadeMap=shadowTexture(),plane=new T.PlaneGeometry(1,1)
const pool=[]
let aspect=1,renderer,gear=[],starburst
// One shared set of contact shadows, fading as the individual feet lift.
const prints=new T.InstancedMesh(plane,new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false,opacity:.77}),192)
const stamp=new T.Object3D()
stamp.rotation.x=-Math.PI/2
prints.frustumCulled=false
const frost=new T.InstancedMesh(plane,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),192)
// A soft alpha falloff for brief powder kicked up at a landing.
const dustCanvas=document.createElement('canvas')
dustCanvas.width=dustCanvas.height=64
const brush=dustCanvas.getContext('2d')
const fade=brush.createRadialGradient(32,32,0,32,32,32)
fade.addColorStop(0,'#ffffff');fade.addColorStop(.42,'#757575');fade.addColorStop(1,'#000000')
brush.fillStyle=fade;brush.fillRect(0,0,64,64)
frost.material.alphaMap=new T.CanvasTexture(dustCanvas)
const puff=new T.Object3D(),tint=new T.Color()
frost.frustumCulled=false
sc.add(prints,frost)
function contacts(model,size,type){
 for(const {contact,landed,side} of model.userData.motion.legs){
  if(prints.count>=prints.instanceMatrix.count)break
  const w=size*[.57,0,.8,1.09,.55][type]*(1-.81*contact.y)
  stamp.position.set(contact.x*size,.019,contact.z*size)
  stamp.scale.set(w,w*1.15,1)
  stamp.updateMatrix()
  prints.setMatrixAt(prints.count++,stamp.matrix)
  if(landed<.22&&contact.y<.08&&model.position.z>-38){
   const f=landed/.22,h=size*(type===3?.84:.5)
   puff.position.set(contact.x*size+side*h*.23*f,h*(.065+.16*f),contact.z*size+.085*size)
   puff.scale.set(h*(.48+.85*f),h*(.19+.33*f),1)
   puff.updateMatrix()
   frost.setMatrixAt(frost.count,puff.matrix)
   frost.setColorAt(frost.count++,tint.setRGB(.34,.59,.86).multiplyScalar(.48*(1-f)**2))
  }
 }
}
function finishContacts(){
 prints.instanceMatrix.needsUpdate=frost.instanceMatrix.needsUpdate=true
 if(frost.instanceColor)frost.instanceColor.needsUpdate=true
}
function place(t,x,y,z,size,yaw,time,u=null,flash=0,recoil=0){
 const ground=!!u
 let item=pool.find(o=>!o.visible&&o.type===t)
 if(!item){
  const shade=new T.Mesh(plane,new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false}))
  shade.rotation.x=-Math.PI/2
  const model=bug(t)
  item={type:t,model,shade}
  pool.push(item);sc.add(model,shade)
 }
 const {model,shade}=item
 item.visible=model.visible=true
 model.position.set(x,y,-z);model.scale.setScalar(size);model.rotation.set(0,yaw,0)
 model.userData.mat.emissive.setRGB(flash*1.36,flash*.64,flash*.29)
 const distant=ground&&z>24&&size*innerHeight/z<54
 for(const part of model.userData.motion.parts)part.geometry=distant?part.userData.far:part.userData.close
 animate(model,t,time,u,recoil)
 shade.visible=ground;shade.position.set(model.position.x-.095*size,.01,model.position.z+.09*size)
 const w=[4.1,3,4.9,6.4,7.1][t]*size
 shade.scale.set(w,w*.86,1);shade.material.opacity=t===1?.26:.92
 return item
}
// Pulse uses two mounts. Starburst and Phase each use a single central mount.
function emitter(kind){
 const root=new T.Group(),parts={},shutters=[]
 const light=[0x51f8ff,0xffaa26,0xc583ff][kind]
 const mats=[0x151f2e,0x36445c,0x718398,0x080e1a,light,0xff7324,0xbcd1df,0x392855,0xffb741,0x133753]
 function add(g,c,x,y,z,rot=0){
  g.rotateZ(rot);g.translate(x,y,z);(parts[c]??=[]).push(g.index?g.toNonIndexed():g)
 }
 function box(c,x,y,z,w,h,d,r=0){add(new RoundedBoxGeometry(w,h,d,1,.025),c,x,y,z,r)}
 function drum(c,z,r,len,x=0,y=0){add(new T.CylinderGeometry(r,r,len,12).rotateX(Math.PI/2),c,x,y,z)}
 drum(3,-.12,.26,1.65)
 for(let j=0;j<8;j++)drum(j===2?4:1,-.85+j*.095,.293-j*.003,.068)
 if(kind===0){
  for(let i=0;i<6;i++){
   const x=.138*Math.cos(i*Math.PI/3),y=.138*Math.sin(i*Math.PI/3)
   drum(2,-1.35,.064,1,x,y);drum(3,-1.81,.079,.17,x,y)
  }
  for(const z of [-1.68,-1.43,-1.08]){drum(0,z,.253,.12);drum(4,z+.068,.242,.021)}
 }else if(kind===1){
  // Segmented ceramic collars, recessed vents and illuminated containment bands.
  drum(3,-1.20,.383,1.16)
  for(const z of [-1.805,-1.46,-1.08,-.79]){
   drum(2,z,.426,.066);drum(4,z+.049,.418,.034)
   drum(0,z+.115,.429,.088)
  }
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4
   const tile=(c,r,z,w,h,d)=>box(c,-Math.sin(a)*r,Math.cos(a)*r,z,w,h,d,a)
   tile(j%2?1:6,.407,-1.245,.184,.075,.83)
   tile(0,.452,-1.28,.115,.026,.47)
   tile(4,.47,-1.34,.046,.016,.259)
   tile(5,.454,-.992,.17,.02,.057)
  }
  const hatch=new T.Group()
  hatch.position.set(-.307,.388,-.39);hatch.rotation.z=.59;root.add(hatch)
  function inset(parent,x,y,z,w,h,d,c,lit=false){
   const mat=lit?new T.MeshBasicMaterial({color:mats[c]}):new T.MeshPhongMaterial({color:mats[c],shininess:35})
   const strip=new T.Mesh(new RoundedBoxGeometry(w,h,d,1,.009),mat)
   strip.position.set(x,y,z);parent.add(strip)
  }
  inset(hatch,0,0,0,.345,.118,.622,3)
  for(let i=-2;i<=2;i++)inset(hatch,0,.061,i*.086,.206,.009,.022,4,true)
  for(const s of [-1,1]){
   inset(hatch,s*.155,.066,0,.035,.044,.64,8)
   const door=new T.Group();hatch.add(door);shutters.push(door)
   inset(door,0,.083,0,.264,.031,.271,1)
   inset(door,0,.103,s*.084,.214,.009,.039,6)
   for(let i=-1;i<=1;i++)inset(door,i*.061,.103,-s*.034,.027,.01,.086,3)
  }
 }else{
  // One box-section emitter, framed by violet inset squares.
  box(0,0,0,-1.48,.59,.59,1.46)
  for(const [j,z] of [-2.18,-1.96,-1.54,-1.14,-.84].entries()){
   box(3,0,0,z,.705,.705,.14)
   box(4,0,0,z+.075,.684,.684,.052)
   box(j%2?7:2,0,0,z+.134,.696,.696,.08)
  }
  for(let j=0;j<4;j++){
   const a=j*Math.PI/2
   const panel=(c,x,y,z,w,h,d)=>box(c,x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z,w,h,d,a)
   panel(7,0,.359,-1.42,.32,.076,1.37)
   panel(3,0,.406,-1.41,.218,.036,1.23)
   panel(4,0,.43,-1.44,.064,.014,1.11)
   panel(6,.294,.348,-1.395,.121,.072,1.32)
   for(let i=0;i<4;i++)panel(4,-.202,.37,-1.83+i*.218,.036,.018,.116)
  }
 }
 box(0,0,0,.29,.82,.73,1.24)
 box(1,0,.34,.22,.51,.14,1.17)
 box(3,0,.42,.11,.34,.045,.86)
 for(let k=0;k<7;k++)box(k<5?4:2,0,.448,-.22+k*.103,.22,.014,.053)
 for(const s of [-1,1]){
  box(2,s*.314,.255,.31,.265,.19,1.06,-s*.72)
  box(kind===2?7:5,s*.316,.26,-.09,.27,.202,.095,-s*.72)
  box(1,s*.4,0,.28,.23,.36,1.16)
  box(3,s*.5,.087,.17,.08,.15,.76)
  box(4,s*.541,.08,.17,.012,.04,.64)
  for(let i=0;i<6;i++)box(3,s*.39,.24,.13+i*.093,.155,.048,.04,-s*.72)
 }
 for(const [key,geos] of Object.entries(parts)){
  const mat=key==='4'?new T.MeshBasicMaterial({color:light}):new T.MeshPhongMaterial({color:mats[key],specular:0x52647c,shininess:16})
  root.add(new T.Mesh(mergeGeometries(geos),mat))
 }
 const point=new T.Object3D();point.position.z=[-1.91,-1.85,-2.25][kind];root.add(point)
 const vent=new T.Object3D()
 vent.position.set(-.367,.487,-.39);root.add(vent)
 return {root,point,vent,shutters}
}
export function initView(){
 renderer=new T.WebGLRenderer({canvas:document.querySelector('#field'),alpha:true,antialias:true,powerPreference:'high-performance'})
 starburst=createStarburst(sc,cam)
 gear=mountCounts.map((count,k)=>Array.from({length:count},()=>{const gun=emitter(k);sc.add(gun.root);return gun}))
}
export function resize(){
 aspect=innerWidth/innerHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight,false)
 cam.aspect=aspect;cam.updateProjectionMatrix()
 cam.projectionMatrix.elements[9]=2*horizon-1
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
}
// Capture once on the frame of launch. A switch or a new aim cannot
// pull an airborne shell or the wave train along with the barrel.
export function launchOrigin(b,shot){
 const recoil=[0,0];recoil[shot.side]=shot.n===0?.48:1
 const from=pointAtReticle(cam,gear[shot.n],b.units,shot,recoil)[shot.side]
 if(shot.n===1){
  const {vent,point}=gear[1][0]
  const slot=vent.getWorldPosition(new T.Vector3())
  const depth=-slot.z
  slot.project(cam)
  from.vent={x:slot.x*aspect/2,y:(1-slot.y)/2,depth}
  from.depth=-point.getWorldPosition(new T.Vector3()).z
 }
 return from
}
export function draw(mode,b,time,aim,combat,codex,turn){
 // The menu has its own fortress artwork. Only the field and guide need WebGL.
 if(mode==='home')return []
 prints.count=frost.count=0
 for(const p of pool)p.visible=p.model.visible=p.shade.visible=false
 for(const pair of gear)for(const g of pair)g.root.visible=false
 let muzzle=[]
 if(mode==='guide'){
  const narrow=aspect<1.15
  // Shift the optical centre to the model so symmetrical anatomy stays symmetrical.
  const z=25,scale=[.15,.133,.143,.104,.092][codex]*(narrow?Math.min([.83,.72,.81,.737,.6][codex],aspect*1.25):Math.min(1,aspect*.8))
  guideCam.aspect=aspect;guideCam.updateProjectionMatrix()
  guideCam.projectionMatrix.elements[8]=narrow?0:.376
  guideCam.projectionMatrix.elements[9]=2*(narrow?.298:.482)-1
  guideCam.projectionMatrixInverse.copy(guideCam.projectionMatrix).invert()
  const k=z*scale/guideCam.projectionMatrix.elements[5]*2
  const yaw=[.443,.232,-.34,.336,0][codex]+turn+.055*Math.sin(time*.7)
  place(codex,0,-k*[1.18,1.18,1.32,1.81,3.0][codex],z,k,yaw,time)
 }else{
  function enemy(u,death=0){
   const impulse=death?0:u.flash/.136
   const recoil=Math.sin(impulse*Math.PI)*(u.recoil||0)
   const size=u.spec[4]
   const {model,shade}=place(u.type,u.x,u.y,u.z,size,0,u.age+u.id,u,death?Math.max(0,1-death*5):impulse**2,recoil)
   if(!death)contacts(model,size,u.type)
   if(death){
    const q=death*death
    model.position.y-=(u.y+u.spec[6]*2.8)*q
    model.position.z-=1.2*death
    model.rotation.z=death*(u.id%2?.91:-.91)
    model.rotation.x=-death*.85
    shade.material.opacity*=1-death
    model.scale.multiplyScalar(1-q)
    model.children.forEach((part,j)=>{
     part.position.x+=Math.sin(j*6.9+u.id)*death*2.6
     part.position.y+=Math.sin(death*Math.PI)*(.44+.15*j)
     part.rotation.z+=Math.sin(17*j)*death*1.75
    })
   }
  }
  for(const u of b.units)enemy(u)
  for(const r of combat.remains)enemy(r.u,r.t/r.duration)
  if(b.selected===1){
   const age=combat.orb?.age??1
   const open=clamp(age/.052)*clamp((.42-age)/.17)
   gear[1][0].shutters.forEach((door,i)=>door.position.z=(2*i-1)*(.142+.24*open))
  }
  muzzle=pointAtReticle(cam,gear[b.selected],b.units,aim,combat.punch,b.swap)
 }
 finishContacts()
 starburst(mode==='play'||mode==='dialog'?combat.orb:null)
 keyLight.visible=mode==='guide'
 sc.fog.density=mode==='guide'?.002:.008
 renderer.render(sc,mode==='guide'?guideCam:cam)
 return muzzle
}
