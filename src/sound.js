// Decode our 16-bit mono PCM bank once on first user interaction.
import samples from 'sound-bank'
let context,bus,wind,enabled=true,playing=false
const buffers={},last={}
export function initAudio(){
 if(!enabled||!window.AudioContext)return
 if(!context){
  const c=context=new AudioContext({latencyHint:'interactive'})
  bus=c.createGain();bus.gain.value=.82
  const limiter=c.createDynamicsCompressor()
  limiter.threshold.value=-12;limiter.ratio.value=5;limiter.knee.value=9
  limiter.attack.value=.002;limiter.release.value=.12
  bus.connect(limiter).connect(c.destination)
  for(const [name,raw] of Object.entries(samples)){
   const pcm=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
   const sample=c.createBuffer(1,pcm.getUint32(40,true)/2,pcm.getUint32(24,true))
   const dst=sample.getChannelData(0)
   for(let i=0;i<dst.length;i++)dst[i]=pcm.getInt16(44+i*2,true)/32768
   buffers[name]=sample
  }
  const loop=c.createBufferSource()
  loop.buffer=buffers.air;loop.loop=true
  wind=c.createGain();wind.gain.value=playing?.075:0
  loop.connect(wind).connect(bus);loop.start()
 }
 if(context.state==='suspended')context.resume().catch(()=>{})
}
export function ambience(on){
 playing=on
 if(wind)wind.gain.setTargetAtTime(on?.075:0,context.currentTime,.09)
}
export function toggle(){
 enabled=!enabled
 if(enabled)initAudio()
 if(bus)bus.gain.setTargetAtTime(enabled?.82:0,context.currentTime,.012)
 return enabled
}
export function play(id,level=1,pan=0,rate=1,delay=0){
 if(!context||!enabled)return
 const c=context,at=c.currentTime+delay
 // Keep nearby multi-kills from stacking the same transient on top of itself.
 if(at-(last[id]??-1)<.025)return
 last[id]=at
 const src=c.createBufferSource(),gain=c.createGain(),stereo=c.createStereoPanner()
 src.buffer=buffers[id];src.playbackRate.value=rate*(.974+.052*Math.random())
 gain.gain.value=level
 stereo.pan.value=Math.min(.89,Math.max(-.89,pan))
 src.connect(gain).connect(stereo).connect(bus);src.start(at)
}
export function cue(name){
 const notes={wave:[.57,.86],rest:[.75,1],lost:[.71,.53,.35],won:[.67,.84,1,1.34]}[name]
 notes.forEach((n,i)=>play('confirm',.16+i*.028,0,n,i*.133))
}
