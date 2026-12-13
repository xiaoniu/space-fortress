// Bake cosine-weighted visibility into vertex colors. Preserve separate rigid parts
// for moving limbs and breakable armor while batching identical paints per limb.
import {readFileSync,writeFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Box3,Vector3,BufferAttribute} from 'three'

// Sample small material regions in the original concept sheet. UVs are fixed to
// each individual Sculta part before merging, so joint motion never slides them.
const tiles=[
 [[145,182,23,12],[180,196,11,16]],
 [[766,218,26,12],[765,247,25,11]],
 [[1381,217,17,13],[1417,192,12,12]],
 [[352,515,32,26],[315,490,37,22]],
 [[1135,816,29,31],[1181,692,18,24]]
]
function surfaceUV(g,paint,type){
 const a=g.attributes.position,uv=new Float32Array(a.count*2)
 g.computeBoundingBox()
 const center=g.boundingBox.getCenter(new Vector3()),size=g.boundingBox.getSize(new Vector3())
 const tile=paint==='sac'?[1315,91,47,41]:paint==='ivory'||paint==='enamel'?[528,510,18,47]:tiles[type][paint==='plate'||paint==='gold'?1:0]
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
  const u=(x-center.x)*1.72/size.x,v=(y-center.y)*1.72/size.y,h=(z-center.z)*1.72/size.z
  let px=tile[0]+tile[2]*(u+.24*h),py=tile[1]-tile[3]*(v-.28*h)
  if(paint==='wing'||paint==='hindwing'){
   const hind=paint==='hindwing',dx=(Math.abs(x)-.206)/.0088,dy=(y-1.85)/.0088
   px=840+dx*(hind?.789:.788)
   py=101-dy*(hind?.93:.89)
  }
  uv[i*2]=px/1536;uv[i*2+1]=1-py/1024
 }
 g.setAttribute('uv',new BufferAttribute(uv,2))
}

function visibility(geo){
 const pos=geo.attributes.position.array,norm=geo.attributes.normal.array,index=geo.index.array
 const count=pos.length/3,N=512
 const depth=new Float32Array(N*N),x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count)
 const light=new Float32Array(count),weight=new Float32Array(count)
 const box=new Box3().setFromBufferAttribute(geo.attributes.position)
 const center=box.getCenter(new Vector3()),k=(N-8)/box.getSize(new Vector3()).length()
 for(let i=0;i<48;i++){
  const theta=i*2.3999632,ny=(i+.5)/24-1,r=Math.sqrt(1-ny*ny),c=Math.cos(theta),s=Math.sin(theta)
  depth.fill(-Infinity)
  for(let j=0;j<count;j++){
   const a=(pos[3*j]-center.x)*k,b=(pos[3*j+1]-center.y)*k,h=(pos[3*j+2]-center.z)*k
   x[j]=N/2+a*s-h*c;y[j]=N/2+b*r-(a*c+h*s)*ny;z[j]=(a*c+h*s)*r+b*ny
  }
  for(let j=0;j<index.length;j+=3){
   const a=index[j],b=index[j+1],d=index[j+2]
   const x0=x[a],y0=y[a],xx=x[b]-x0,xy=y[b]-y0,yx=x[d]-x0,yy=y[d]-y0,det=xx*yy-xy*yx
   if(Math.abs(det)<.00001)continue
   const u=Math.ceil(Math.min(x0,x[b],x[d])),v=Math.ceil(Math.min(y0,y[b],y[d]))
   const right=Math.max(x0,x[b],x[d]),bottom=Math.max(y0,y[b],y[d])
   for(let row=v;row<=bottom;row++)for(let col=u;col<=right;col++){
    const t=((col-x0)*yy-(row-y0)*yx)/det,q=((row-y0)*xx-(col-x0)*xy)/det
    if(t<0||q<0||t+q>1)continue
    const pixel=row*N+col
    depth[pixel]=Math.max(depth[pixel],z[a]+t*(z[b]-z[a])+q*(z[d]-z[a]))
   }
  }
  for(let j=0;j<count;j++){
   const cosine=(norm[j*3]*c+norm[j*3+2]*s)*r+norm[j*3+1]*ny
   if(cosine<=0)continue
   weight[j]+=cosine
   if(depth[Math.round(y[j])*N+Math.round(x[j])]<z[j]+1.55)light[j]+=cosine
  }
 }
 return light.map((n,i)=>.19+.81*Math.pow(n/Math.max(.001,weight[i]),.85))
}
const pad=n=>(n+3)&~3
export async function bake(path,type,rig){
 const raw=readFileSync(path),{scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'')
 const groups=new Map(),paints=new Map()
 scene.updateMatrixWorld()
 scene.traverse(m=>{
  if(!m.isMesh)return
  const [group,paint]=m.name.split('_'),key=group+'_'+paint
  if(!groups.has(key))groups.set(key,[])
  const g=m.geometry.clone().applyMatrix4(m.matrixWorld)
  surfaceUV(g,paint,type)
  groups.get(key).push(g)
  paints.set(paint,m.material)
 })
 const parts=Array.from(groups,([name,items])=>({name,g:mergeGeometries(items)}))
 const whole=mergeGeometries(parts.map(p=>p.g)),ao=visibility(whole)
 const nodes=[],meshes=[],materials=[],accessors=[],bufferViews=[],chunks=[]
 let length=0,vertex=0
 function write(data,componentType,type,count,extra={}){
  const b=Buffer.alloc(pad(data.byteLength))
  b.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength))
  chunks.push(b)
  bufferViews.push({buffer:0,byteOffset:length,byteLength:data.byteLength,target:type==='SCALAR'?34963:34962})
  length+=b.length
  return accessors.push({bufferView:bufferViews.length-1,componentType,type,count,...extra})-1
 }
 for(const [name,m] of paints){
  materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...m.color.toArray(),1],metallicFactor:m.metalness,roughnessFactor:m.roughness},emissiveFactor:m.emissive.toArray()})
 }
 for(const {name,g} of parts){
  const paint=name.split('_')[1],n=g.attributes.position.count
  const colors=new Uint8Array(4*n)
  for(let j=0;j<n;j++){
   const k=ao[vertex++]
   const val=['core','fire','wing','hindwing'].includes(paint)?255:Math.round(255*k)
   colors.set([val,val,val,255],j*4)
  }
  g.computeBoundingBox()
  const attributes={
   POSITION:write(g.attributes.position.array,5126,'VEC3',n,{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()}),
   TEXCOORD_0:write(g.attributes.uv.array,5126,'VEC2',n),
   NORMAL:write(g.attributes.normal.array,5126,'VEC3',n),
   COLOR_0:write(colors,5121,'VEC4',n,{normalized:true})
  }
  const indices=write(g.index.array,g.index.array.BYTES_PER_ELEMENT===2?5123:5125,'SCALAR',g.index.count)
  nodes.push({mesh:meshes.length,name})
  meshes.push({name,primitives:[{attributes,indices,material:materials.findIndex(m=>m.name===paint)}]})
 }
 const doc={asset:{version:'2.0',generator:'Sculta + Orbital Bastion surface bake'},scene:0,scenes:[{extras:{rig},nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,accessors,bufferViews,buffers:[{byteLength:length}]}
 const json=Buffer.from(JSON.stringify(doc)),header=Buffer.alloc(20),bin=Buffer.alloc(8)
 const size=28+pad(json.length)+length
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(size,8);header.writeUInt32LE(pad(json.length),12);header.write('JSON',16)
 bin.writeUInt32LE(length);bin.write('BIN',4)
 writeFileSync(path,Buffer.concat([header,json,Buffer.alloc(pad(json.length)-json.length,32),bin,...chunks]))
 console.log('Baked',vertex,'vertices,',whole.index.count/3,'triangles,',parts.length,'batches')
}
