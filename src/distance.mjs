import {BufferGeometry,BufferAttribute} from 'three'

// A distant enemy is only a few dozen pixels high. Collapse subpixel detail
// inside each paint/limb batch, never across an articulated joint or an eye.
export function distantGeometry(g,type,name,paint){
 if(paint==='fire'||paint==='core'||name.startsWith('wing'))return g
 const cell=[.047,.043,.066,.081,.074][type]
 const p=g.getAttribute('position'),bins=new Map(),mapping=new Uint32Array(p.count)
 let count=0
 for(let i=0;i<p.count;i++){
  const key=Math.round(p.getX(i)/cell)*1048576+Math.round(p.getY(i)/cell)*1024+Math.round(p.getZ(i)/cell)
  let bin=bins.get(key)
  if(!bin){
   bin={id:count++,size:0}
   bins.set(key,bin)
  }
  bin.size++
  mapping[i]=bin.id
 }
 const triangles=[],ix=g.index.array
 for(let i=0;i<ix.length;i+=3){
  const a=mapping[ix[i]],b=mapping[ix[i+1]],c=mapping[ix[i+2]]
  if(a!==b&&b!==c&&c!==a)triangles.push(a,b,c)
 }
 if(!triangles.length)return g
 const out=new BufferGeometry()
 for(const [key,attribute] of Object.entries(g.attributes)){
  const n=attribute.itemSize,buf=new Float32Array(n*count)
  for(let i=0;i<p.count;i++)for(let j=0;j<n;j++)buf[mapping[i]*n+j]+=attribute.array[i*n+j]
  for(const bin of bins.values())for(let j=0;j<n;j++)buf[bin.id*n+j]/=bin.size
  out.setAttribute(key,new BufferAttribute(buf,n))
 }
 out.setIndex(triangles)
 out.normalizeNormals()
 return out
}
