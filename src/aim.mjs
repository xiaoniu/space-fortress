import {Matrix4,Vector3} from 'three'
import {aimDepth} from './sim.mjs'

const orientation=new Matrix4(),tip=new Vector3(),target=new Vector3()

// The reticle is measured in screen heights, with x=0 at the center.
// Unproject using the actual off-center lens, including its horizon offset.
export function pointAtReticle(camera,mounts,units,aim,punch,swap=null){
 const aspect=camera.aspect
 camera.updateMatrixWorld()
 target.set(2*aim.x/aspect,1-2*aim.y,.5).applyMatrix4(camera.projectionMatrixInverse)
 target.multiplyScalar(-aimDepth(units,aim)/target.z).applyMatrix4(camera.matrixWorld)

 const width=Math.min(1,aspect/1.37)
 const single=mounts.length===1
 return mounts.map(({root,point},i)=>{
  root.visible=true
  const offset=single?0:(i*2-1)*.403
  root.position.set(offset*aspect*2.94,single?-1.48:-1.51,-2.94).applyMatrix4(camera.matrixWorld)
  root.scale.set(width,width,1)
  // The artwork extends down local -Z. Recoil translates along that same line.
  root.quaternion.setFromRotationMatrix(orientation.lookAt(root.position,target,camera.up))
  root.translateZ(punch[i]*.38)
  if(swap){
   const u=swap.lift
   // A rigid slide, then a dip behind the bottom edge. Exchange models
   // only when fully stowed. The small lock pulse seats the new mount.
   const stow=(1-u)**1.65
   const latch=swap.phase==='lock'?Math.sin(Math.PI*swap.settle):0
   root.translateZ(.92*stow+.105*latch)
   root.rotateX(-.17*stow)
   root.position.y-=(.76+.86*(.65-aim.y))*stow
   root.visible=u>0
  }
  root.updateMatrixWorld(true)
  point.getWorldPosition(tip).project(camera)
  return {x:tip.x*aspect/2,y:(1-tip.y)*.5}
 })
}
