import {bake} from './bake.mjs'
import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
// Author in lateral, forward, up. Sculta uses Z up and GLB uses Y up.
const rad=180/Math.PI, num=x=>+x.toFixed(5), xyz=a=>a.map(num).join(',')
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
let script,group,palette,id,rig
// Keep pivots in the exported GLB beside the articulated mesh names.
// Convert the author's lateral / forward / up coordinates to Three.js.
function bind(name,[x,f,h],parent='body'){
 rig[name]={pivot:[x,h,f],parent}
 group=name
}
function shape(geo,pos,paint='shell',rot=[0,0,0]){
  const c=palette[paint],rgb=xyz(c.match(/../g).map(v=>parseInt(v,16)/255))
  const glow=paint=='fire'||paint=='core'
  script+=group+'_'+paint+'_'+(++id)+' = '+geo+' | rot('+xyz(rot)+') | move('+xyz([pos[0],-pos[1],pos[2]])+') | mat("'+paint+'",color=('+rgb+'),metallic=0.19,roughness=0.36'+(glow?',emissive=('+rgb+')':'')+')\n'
}
function dome(p,size,c,rot=[0,0,0],n=14){
 shape('revolve([(0.1,-1),(0.56,-0.84),(0.91,-0.47),(1,-0.06),(0.96,0.29),(0.78,0.62),(0.46,0.89),(0.08,1)],segs='+n+') | scale('+xyz(size)+') | smooth(angle=64)',p,c,rot)
}
function lance(a,b,r,R,c='shell',flat=1,n=7){
 const d=b.map((x,i)=>x-a[i]),len=Math.hypot(...d)
 const theta=Math.acos(d[2]/len)*rad,phi=Math.atan2(d[0],d[1])*rad
 shape('cone('+xyz([r,Math.max(R,.008),len])+',segs='+n+') | scale('+xyz([flat,1,1])+')',mix(a,b,.5),c,[theta,0,phi])
}
function save(name){
 const f='models/'+name+'.sculta'
 if(!process.argv.includes('--from-source'))writeFileSync(f,script)
 try{
 const log=execFileSync('sculta',['eval','--strict','--scene','--out','models/'+name+'.glb',f],{encoding:'utf8'})
 console.log(name,log.split('\n')[0],(log.match(/WT=ok NM=0/g)||[]).length,'verified')
 }catch(e){console.error(e.message,String(e.stdout).slice(0,500));process.exit(1)}
}
// Organic tapered rails. The two quadratic arcs of each scythe carry teeth along the inside.
const v=(p,...offset)=>p.map((x,i)=>x+offset[i])
const quad=(a,b,c,t)=>mix(mix(a,b,t),mix(b,c,t),t)
function arc(a,b,c,r,paint='bone',end=.035,n=8,segments=8){
 const points=[a,b,c].map(([x,y,z])=>'('+xyz([x,-y,z])+')')
 const profile=Array.from({length:n},(_,i)=>{
  const t=i*Math.PI*2/n,k=r*(i%2?.91:1)
  return '('+xyz([k*Math.cos(t),k*Math.sin(t)])+')'
 })
 shape('sweep(['+profile+'],bezier(['+points+'],segs='+segments+'),scale_end='+end+') | smooth(angle=52)',[0,0,0],paint)
}
function pod(a,b,r,c='shell',flat=1){
 const [x,y,z]=b.map((q,i)=>q-a[i]),l=Math.hypot(x,y,z)
 dome(mix(a,b,.5),[r*flat,r,l*.57],c,[Math.acos(z/l)*rad,0,Math.atan2(x,y)*rad],10)
}
function bead(p,r,c='core'){dome(p,[r,r,r],c,[0,0,0],10)}
function spur(a,b,r,c='plate'){lance(a,b,r,.005,c,1,8)}
// Curved chitin plates, defined by sections (centre, half-span, half-thickness).
// Lift each station into the local frame of the chord, then return to Z-up.
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k)
const norm=a=>a.map(x=>x/Math.hypot(...a))
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const section=[ [0,1.2],[-.27,.81],[-.7,.64],[-1,0],[-.82,-.51],[-.38,-.78],[0,-.9],[.38,-.78],[.82,-.51],[1,0],[.7,.64],[.27,.81] ]
function sculpt(rows,paint='shell',face=[0,1,0],edge=49){
 const a=rows[0][0],axis=norm(sub(rows.at(-1)[0],a)),phi=Math.atan2(axis[0],axis[1]),theta=Math.acos(axis[2])
 const u=[Math.cos(phi),-Math.sin(phi),0],w=cross(u,axis)
 if(Math.abs(dot(face,axis))>.98)face=[0,0,1]
 const right=norm(cross(axis,face)),out=cross(right,axis)
 let prev=-1
 const rings=rows.map(([p,r,h])=>{
  const c=sub(p,a),height=dot(c,axis)
  if(height<=prev+.00001)throw Error('Folded loft '+JSON.stringify(rows))
  prev=height
  const ring=section.map(([x,y])=>{
   const q=add(add(c,right,x*r),out,y*h)
   return '('+xyz([dot(q,u),dot(q,w)])+')'
  })
  return '('+num(height)+',['+ring+'])'
 })
 shape('loft(['+rings+']) | smooth(angle='+edge+')',a,paint,[theta*rad,0,phi*rad])
}
// A curved spear with a central keel and flared guards.
function keel(a,b,c,r,paint='shell',thick=.48,face=[0,1,0],end=.02){
 const front=norm(sub(c,a)),len=Math.hypot(...sub(c,a))
 const bend=add(b,front,Math.max(.055*len,Math.min(.945*len,dot(sub(b,a),front)))-dot(sub(b,a),front))
 sculpt([[0,.44],[.15,.83],[.33,1],[.56,.79],[.78,.43],[1,end]].map(([t,k])=>[quad(a,bend,c,t),Math.max(.002,r*k),Math.max(.002,r*k*thick)]),paint,face)
}
function barb(a,b,c,r,paint='plate',end=.035){
 arc(a,b,c,r,paint,end,7,5)
}
function flank(s){return s>0?'R':'L'}
function tendon(a,b,r){
 pod(a,b,r*.79,'void')
 for(const side of [-1,1]){
  const offset=([x,y,z],k)=>[x+side*r*k*.36,y+r*k*.45,z+r*k*side*.48]
  barb(offset(a,.54),offset(mix(a,b,.5),1),offset(b,.64),r*.29,'bone',.79)
 }
 bead(b,r*.83,'joint')
}
function segment(s,a,b,r,heavy=false){
 tendon(a,b,r)
 const P=(t,x,y,z)=>v(mix(a,b,t),s*x*r,y*r,z*r)
 keel(a,P(.58,0,.44,.13),P(1.08,0,.32,0),r*1.02,'shell',.86,[.48*s,1,.3],.46)
 for(const sign of [-1,1]){
  const tip=P(.91,.95*sign,.52,.37)
  keel(P(.12,0,.41,.32),P(.56,.57*sign,.96,.32),tip,.32*r,heavy?'gold':'plate')
 }
 barb(P(.56,0,.06,.52),P(.83,.14,0,1.21),P(1.05,.55,-.42,1.86),r*.37)
}
function foot(s,i,hip,knee,ankle,r,heavy=false,pointed=false){
 const key=flank(s)+i
 bind(key,hip,'ground')
 segment(s,hip,knee,r,heavy)
 bind(key+'shin',knee,'ground')
 rig[key].ankle=[ankle[0],ankle[2],ankle[1]]
 const P=(t,x,y,z)=>v(mix(knee,ankle,t),s*r*x,r*y,r*z)
 if(pointed){
  // Spider tarsi continue into the ground as a curved point, with no toe joint.
  const bow=P(.45,1.14,0,.05)
  arc(knee,bow,ankle,r*.867,'bone',.011,10,11)
  for(let j=0;j<3;j++){
   const t=j*.254,base=quad(knee,bow,ankle,t),end=quad(knee,bow,ankle,t+.302)
   const w=r*(1-t),ridge=v(mix(base,end,.49),s*w*.375,w*.483,0)
   keel(base,ridge,end,w,'shell',.943)
   barb(base,v(ridge,0,w*.996,0),end,w*.194,'plate')
   for(const side of [-1,1]){
    const tip=v(ridge,side*w*1.254,.016,-w*.752)
    barb(base,v(ridge,side*w*.907,.017,0),tip,.424*w,'shell')
   }
  }
  group='body'
  return
 }
 tendon(knee,ankle,r*.86)
 const n=heavy?3:2
 for(let j=0;j<n;j++){
  const t=j/n,rad=r*(heavy?1-.11*j:.87-.23*j)
  const a=P(t-.085,0,0,0),b=P(t+.8/n,0,.09,0)
  keel(a,P(t+.36/n,.14,.54,0),b,rad,'shell',.98,[s*.36,1,0],.57)
  if(heavy){
   const tip=P(t+1.12/n,0,.94,0)
   keel(P(t-.13,0,.44,0),P(t+.48/n,0,1.46,0),tip,rad*.88,'plate',.56)
   barb(P(t-.09,0,.74,0),P(t+.51/n,0,1.64,0),tip,rad*.13,'gold')
  }
  for(const k of [-1,1]){
   const tip=P(t+.89/n,.94*k*rad/r,.53,.19)
   keel(P(t,.14*k,.21,.08),P(t+.51/n,.56*k,.82,0),tip,rad*.38,'plate')
   if(heavy)barb(P(t+.47/n,.02,.9,0),P(t+.52/n,.57*k,1,0),tip,r*.078,'gold')
  }
  barb(P(t+.15/n,.33,0,.12),P(t+.49/n,1.04,0,.45),P(t+.56/n,1.45,0,.77),rad*.34)
 }
 const z=ankle[2]
 if(z>.07){
  bind(key+'foot',ankle,'ground')
  dome(ankle,[r*1.04,r*.92,z*.81],'bone')
  for(let j=-1;j<=1;j++){
   const base=v(ankle,j*r*.64,r*.34,0),knuckle=v(ankle,j*r*.92,r*1.02,-z*.32)
   pod(base,knuckle,r*.311,'bone')
   barb(knuckle,v(knuckle,j*r*.24,r*.57,z*.23),[ankle[0]+j*r*1.42,ankle[1]+r*(1.97-.31*Math.abs(j)),.006],r*.22,heavy?'gold':'ivory')
  }
 }else barb(P(.52,0,0,0),P(.76,0,.1,0),ankle,r*.57,'bone')
 group='body'
}
// Scythes have a lenticular cross section, a dark cutting bevel and hooked teeth.
function sickle(s,shoulder,elbow,wrist,outer,tip,r){
 const key=group
 bind(key,shoulder)
 segment(s,shoulder,elbow,r*.72)
 bind(key+'fore',elbow,key)
 segment(s,elbow,wrist,r*.88)
 for(let j=0;j<3;j++){
  const a=mix(elbow,wrist,j*.247),b=mix(elbow,wrist,j*.247+.201)
  const p=v(b,s*r,0,-r*.03)
  keel(a,p,v(p,s*r*.32,.026,-r*1.44),r*.43,'shell',.756)
  barb(v(a,0,r*.78,0),v(b,r*s*.51,r*.856,0),v(p,s*r*.32,.026,-r*1.44),.016,'plate')
 }
 barb(elbow,v(elbow,0,.018,-.86*r),v(elbow,-s*r*.53,0,-r*1.8),r*.58,'shell')
 bind(key+'blade',wrist,key+'fore')
 const Q=t=>quad(wrist,outer,tip,t)
 const E=(t,k=0,f=0)=>{
  const [x,,z]=norm(sub(Q(t+.004),Q(t-.004)))
  return v(Q(t),-z*s*k*r,r*f,x*s*k*r)
 }
 const ts=[0,.09,.18,.27,.36,.45,.54,.63,.72,.81,.90,1]
 const width=t=>.016+1.13*(1-t)**.82
 sculpt(ts.map(t=>[Q(t),r*width(t),r*width(t)*.39]),'ivory')
 for(const [k,y,color] of [[-.81,.12,'tooth'],[.65,.28,'gold'],[0,.44,'enamel']]){
  sculpt(ts.map(t=>[E(t,k*width(t),y*width(t)),.113*r*width(t)+.002,.067*r*width(t)+.002]),color)
 }
 for(let j=0;j<10;j++){
  const t=.058+j*.073,w=width(t)
  barb(E(t,-.61*w),E(t+.023,-1.33*w),E(t+.008,-(j%3===0?1.94:1.58)*w),r*.25*w,'tooth')
  if(j<5)barb(E(t,.46*w),E(t+.012,1.09*w),E(t+.064,1.52*w),r*.33*w,j<3?'plate':'gold')
  if(j<6)pod(E(t,.04,.416*w),E(t+.041,.235,.396*w),r*.092*w,'bone',.66)
 }
 keel(E(-.044,.32),E(.063,.91),E(.315,.83),r*.64,'shell',.68)
 barb(wrist,E(.052,-.72),E(.045,-2.19),r*.53,'plate')
 barb(wrist,E(-.028,.87),E(-.118,.87),r*.62,'plate')
}
function eye(p,r,outer='fire',hot='core'){
 bead(p,r*1.29,'void')
 bead(v(p,0,.51*r,0),r*.89,outer)
 bead(v(p,0,1.12*r,.07*r),r*.39,hot)
}
// The visor is a pointed, chiseled insect skull, with the mouth behind the palps.
function skull(y,z,w,kind){
 const P=(x,f,h)=>[x*w,y+f*w,z+h*w]
 const bee=kind==='wasp'
 dome(P(0,-.1,.05),[w,w*.94,w*.93],'void')
 dome(P(0,.69,-.52),[.51*w,.37*w,.63*w],'void')
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   const x=.41+j*.19,h=1.86-j*.38
   const a=P(.16*s,1.03,-.12+j*.014),b=P(x*s,.76,.73-j*.053),tip=P(s*(.71+j*.31),bee?-.94:-1.51,h)
   keel(a,b,tip,.279*w,'shell',.75)
   barb(v(a,0,.045*w,.04*w),v(b,0,.24*w,.27*w),tip,w*.069,'plate')
  }
  for(let j=0;j<3;j++)eye(P(s*(.28+.194*j),.99-.089*j,-.26+j*.194),w*(.091+.036*j))
  keel(P(s*.82,.2,.17),P(s*1.02,.97,-.55),P(s*.24,1.39,-1.31),.214*w,'shell',.84)
  barb(P(s*.54,.93,-.66),P(s*.59,1.36,-1.23),P(.13*s,1.36,-1.19),.106*w,'tooth')
  for(let j=0;j<3;j++)barb(P(s*(.091+.128*j),1,-.48),P(s*.23,1.18,-.58),P(s*(.05+.13*j),1.12,-.77-.095*j),.064*w,'ivory')
 }
 keel(P(0,.22,1.02),P(0,1.17,.63),P(0,1.21,-.49),.301*w,'plate',.79)
}

const themes={
 razor:['491c22','863535','ff4a00','ffc335','c98360'],
 wasp:['301837','713781','ff5800','ffd545','b784ea'],
 spore:['383229','797833','aeff03','efff58','b7ad55'],
 bulwark:['423331','8f6336','ff4002','ffdb39','e4ac64'],
 queen:['451428','842339','ef0021','ff5359','cf956e']
}
const selected=process.argv.slice(2).filter(a=>a!=='--from-source')
for(const name of selected)if(!Object.hasOwn(themes,name))throw Error('Unknown species: '+name)
for(const [type,[shell,plate,fire,core,gold]] of Object.entries(themes)){
 if(selected.length&&!selected.includes(type))continue
 script='';id=0;group='body';rig={body:{pivot:[0,[1,1.64,1.05,1.28,1.96][Object.keys(themes).indexOf(type)],0]}}
 palette={heart:'8f041d',shell,plate,fire,core,gold,void:'0e0911',bone:'251a22',joint:'34202a',ivory:'dbb486',tooth:'945c43',enamel:'ffe1ba',wing:'c681f2',hindwing:'b976e9',vein:'442349',sac:'9eb912',membrane:'6b7220',gum:'633037'}
 if(type==='razor'){
  pod([0,-.516,.914],[0,.693,1.547],.317,'bone')
  for(let j=0;j<6;j++){
   if(j===0)bind('abdomen',[0,.04,.942])
   if(j===3)bind('tip',[-.18,-.9,1.03],'abdomen')
   const p=[-.029*j*j,-.22-j*.274,.953+.116*j-.031*j*j],w=.382-j*.031
   dome(p,[w,.398,w],'bone',[j*9,0,0])
   keel(v(p,0,.294,0),v(p,0,-.063,w*1.61),v(p,0,-.593,w*1.323-j*.063),w*.95,'shell',.56,[0,0,1])
   for(const s of [-1,1]){
    const c=v(p,s*w*1.19,-.399,w*.714)
    keel(v(p,s*w*.82,.171,0),v(p,s*w*1.14,-.049,w*.532),c,w*.437,'shell',.7,[s,0,1])
    barb(v(p,s*w,.14,0),v(p,s*w*1.23,-.089,w*.62),c,.039,'plate')
   }
  }
  barb([-.701,-1.548,.778],[-1.071,-1.86,.527],[-1.236,-2.106,.284],.181,'shell')
  group='body'
  for(let i=0;i<4;i++)for(const s of [-1,1]){
   const a=[s*.02,.297+i*.152,.799+.123*i],b=[s*.53,.206+i*.134,.938+.147*i],c=[s*.198,-.189+i*.131,1.298+i*.131]
   keel(a,b,c,.147,'shell',.812)
   barb(a,v(b,0,.071,.083),c,.024,'tooth')
  }
  for(let i=0;i<4;i++){
   const y=-.19+i*.24
   barb([0,y,1.18+.13*i],[0,y-.11,1.5+.13*i],[0,y-.33,1.58+.131*i],.086,'plate')
  }
  bind('head',[0,.647,1.49])
  skull(.91,1.588,.336,type)
  for(const s of [-1,1]){
   foot(s,0,[.23*s,.09,.928],[1.044*s,.494,1.007],[1.511*s,1.21,.104],.153)
   foot(s,1,[.27*s,-.531,.973],[.938*s,-.867,.879],[1.393*s,-1.598,.098],.146)
   group='claw'+flank(s)
   sickle(s,[s*.2,.38,1.331],[s*.869,.452,1.433],[s*.941,.793,2.271],[s*2.303,1.015,1.935],[s*1.818,1.167,.501],.132)
   group='body'
  }
 }
 if(type==='wasp'){
  dome([0,-.04,1.72],[.316,.49,.373],'bone')
  for(let j=0;j<3;j++)keel([0,.31-j*.17,1.67],[0,.12-j*.17,2.16],[0,-.34-j*.17,2.01],.295,'shell',.57,[0,0,1])
  bind('tail',[0,-.28,1.395])
  // Overhanging skirts with a scalloped lower edge and a needle sting.
  for(let i=0;i<5;i++){
   const w=[.28,.35,.344,.274,.164][i],p=[0,-.29-.127*i,1.37-i*.188]
   dome(p,[w,w,.285],'shell',[-28,0,0])
   for(const s of [-1,1]){
    const h=v(p,w*s*.97,0,-.115)
    arc(v(p,0,w,.008),v(p,s*w*.84,w*.95,.045),h,.016,'gold',.66)
    barb(v(p,s*w*.85,0,0),h,v(h,s*.02,0,-.117),.04,'bone')
    keel(v(p,0,w*.92,.127),v(p,s*w*.41,w*1.12,.072),v(p,0,w,-.119),.055,'plate')
   }
  }
  lance([0,-.79,.563],[0,-.97,-.29],.079,.002,'bone',1,11)
  barb([0,-.73,.531],[0,-.8,.31],[0,-.97,-.29],.019,'plate')
  bind('head',[0,.31,1.781])
  skull(.477,1.863,.331,type)
  for(const s of [-1,1]){
   group='head'
   arc([.108*s,.55,2.02],[.46*s,.4,2.941],[.782*s,.655,2.288],.024,'plate',.27,8,16)
   for(let j=0;j<2;j++){
    const a=[s*.23,.21+j*.16,1.624],k=[s*(.665-j*.225),.305+j*.21,1.294-j*.146],t=[k[0]*1.33,k[1]+.14,.911-j*.057]
    bind('hooks'+flank(s)+j,a)
    segment(s,a,k,.064-j*.017);segment(s,k,t,.082-j*.026)
    const end=v(t,-.073*s,.18,-.399+j*.23)
    arc(t,v(t,.061*s,.03,-.349+j*.174),end,.067-j*.024,'shell',.43)
    arc(end,v(end,-.13*s,.078,-.031),v(end,-.153*s,.14,.194-j*.085),.033,'plate')
   }
   // The upper and lower membranes trace different contours. Each rib follows
   // the membrane in 3D. The reference coordinates also provide the UVs.
   const outlines=[
    [[0,0,2],[27,-1,18],[59,-3,37],[94,-5,58],[132,-4,77],[167,4,89],[198,17,96],[226,40,98],[246,67,96],[264,92,93]],
    [[0,-2,0],[25,-13,-3],[52,-29,-6],[81,-46,-10],[113,-64,-16],[145,-73,-26],[173,-76,-37],[198,-76,-48],[219,-75,-59],[235,-71,-70]]
   ]
   for(const [j,outline] of outlines.entries()){
    bind((j?'wingRear':'wing')+flank(s),[s*.206,-.12-j*.117,1.85])
    const rows=outline.map(([dx,lo,hi],i)=>[0,.33,.61,1].map(k=>{
     const dz=lo+(hi-lo)*k
     return [s*(.206+dx*.0088),-.12-j*.117-dx*.0028+dz*.0025+.04*Math.sin(k*Math.PI),1.85+dz*.0088]
    }))
    const pt=p=>'('+xyz([p[0],-p[1],p[2]])+')'
    shape('sheet(['+rows.map(row=>'['+row.map(pt)+']')+'],t=0.005)',[0,0,0],j?'hindwing':'wing')
    for(const k of [0,1,2,3])shape('tube(['+rows.map(r=>pt(r[k]))+'],r='+(k===3?.013:.006)+')',[0,0,0],'vein')
    for(let i=1;i<=7;i++)for(const m of [0,3])lance(rows[i][m?2:1],rows[i+1][m],.007,.004,'vein',1,5)
   }
   group='body'
  }
 }
 if(type==='spore'){
  dome([0,-.29,1.146],[1.53,1.64,1.04],'bone')
  dome([0,.644,1.108],[1.058,.902,.969],'shell')
  bind('sacs',[0,-.22,1.34])
  // Large posterior bladder, two shoulder sacs and irregular satellite pustules.
  for(const [x,y,h,r] of [[0,-.76,2.071,.735],[.041,.29,1.964,.571],[.777,-.47,1.84,.554],[-.824,-.52,1.75,.579],[1.163,.14,1.489,.357],[-1.1,.284,1.508,.282],[.725,-1.157,1.46,.456],[-.63,-1.231,1.361,.462],[.432,.583,1.814,.216],[-.43,.423,1.96,.165],[1.302,-.627,1.367,.21]]){
   const p=[x,y,h]
   dome(v(p,0,0,-r*.31),[r*1.16,r*1.17,r*.784],'shell')
   dome(p,[r,r,r],'sac',[0,0,0],23)
   for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7+x+Math.sin(y),P=(u,t,b)=>v(p,r*u*Math.sin(a+t),r*u*Math.cos(a+t),r*b)
    const start=P(.963,0,.15),end=P(.593,.193,.821)
    arc(start,P(1.03,-.088,.58),end,r*.023,'membrane',.47,6,6)
    if(i%2===0)arc(end,P(.47,.46,.955),P(.19,.41,.98),r*.012,'membrane',.24,6,5)
    barb(P(.92,0,-.51),P(1.22,.06,.054),P(1.057,.1,.32+(i%3)*.117),r*.195,'shell')
   }
  }
  group='body'
  for(const s of [-1,1]){
   for(let i=0;i<6;i++){
    const f=.915-.42*i,x=1.42-.085*(i-3)**2
    const a=[s*x*.84,f,1.654],b=[s*x*1.357,f-.16,1.008],c=[s*x*.74,f-.37,.49]
    keel(a,b,c,.287,'shell',.76,[s,0,0])
    barb(a,v(b,.19*s,0,-.048),v(c,s*.165,-.18,-.06),.081,'plate')
    bead(v(mix(a,b,.42),.06*s,.015,.045),.1,'sac')
   }
   for(let j=0;j<3;j++){
    const a=[s*.11,1.482-j*.125,1.417+j*.163]
    keel(a,v(a,.22*s,.024,.33),v(a,.295*s,-.49,.388),.207,'shell',.85)
    barb(a,v(a,.154*s,.103,.254),v(a,.24*s,-.289,.543),.057,'plate')
   }
  }
  bind('mouth',[0,1.374,.953])
  dome([0,1.492,.948],[.69,.24,.662],'void')
  shape('torus(.528,.131)',[0,1.651,.953],'gum',[90,0,0])
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7,P=(r,d,t=0)=>[r*Math.sin(a+t),d,.953+r*Math.cos(a+t)]
   group='mouth'
   pod(P(.702,1.463),P(.412,1.768),.141,'gum')
   const key='fang'+(i%2)
   if(i<2)bind(key,[0,1.65,.953],'mouth')
   group=key
   const end=P(.256+.043*Math.cos(i*5),1.735,.083)
   arc(P(.524,1.846),P(.384,2.018,-.078),end,.085,'ivory',.027,10,9)
   barb(P(.374,1.671),P(.244,1.814,-.16),P(.107,1.702,-.207),.059,'tooth')
   group='mouth'
   keel(P(.541,1.38),P(.678,1.68),P(.82,1.61),.136,'shell')
   barb(P(.686,1.475),P(.8,1.574),P(.904,1.667),.063,'bone')
  }
  for(const s of [-1,1]){
   foot(s,0,[s*.811,.467,.868],[s*1.642,.881,1.353],[s*1.448,1.606,.149],.243,true)
   foot(s,1,[s*.88,-.681,1.03],[s*1.852,-.943,.808],[s*2.109,-1.503,.128],.224,true)
   for(let i=0;i<3;i++){
    const p=[s*(.806-.127*i),1.268+i*.052,1.172+i*.175]
    eye(p,.084+.015*(i%2))
    barb(p,v(p,.17*s,0,.21),v(p,.19*s,-.27,.376),.099,'shell')
    keel(v(p,-.137*s,.06,.043),v(p,.022*s,-.03,.27),v(p,.1*s,-.63,.51),.157,'shell')
   }
   for(let i=0;i<8;i++){
    const p=[s*(.93+.074*i),.968-.225*i,1.219+Math.sin(i*.37)*.348]
    bead(p,.086+.028*Math.sin(i*2),'sac')
    if(i%2===0)barb(p,v(p,.189*s,0,.21),v(p,.272*s,-.168,.269),.074,'bone')
   }
  }
 }
 if(type==='bulwark'){
  dome([0,-.257,1.297],[1.94,2.051,1.202],'bone')
  for(let i=0;i<5;i++){
   const p=[0,1.017-i*.653,1.36],w=1.714+.204*Math.sin(i*.88)
   dome(p,[w,.74,1.019],'shell')
   for(const s of [-1,1])arc(v(p,s*w*.99,0,-.17),v(p,s*w*.93,0,1.136),v(p,0,0,1.085),.091,'joint',.82)
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
   const f=1.04-j*.49,x=1.74-.108*(j-3)**2
   keel([s*x*.94,f,1.447],[s*x*1.16,f-.09,.778],[s*x*.56,f-.31,.234],.339,'shell',.91,[s,0,.21])
   barb([s*x,f,1.138],[s*x*1.1,f-.18,.586],[s*x*.836,f-.16,.176],.116,'bone')
  }
  bind('armor',[0,-.35,1.51])
  // Shingled vaulted shields with a V notch at the leading edge.
  for(let j=0;j<4;j++){
   const h=[2.63,3.012,3.16,2.89][j],y=1.48-.795*j,w=[1.71,2.012,2.184,1.986][j]
   dome([0,y-.612,h-1.17],[w,.943,1.127],'shell',[-17,0,0])
   keel([0,y+.118,h-.12],[0,y-.427,h+.392],[0,y-1.226,h+.236],.408,'plate',.644,[0,0,1])
   for(const s of [-1,1]){
    const P=(a,b,c)=>[s*w*a,y+b,h+c]
    for(const [i,[x,z,dx,dz]] of [[0,[.005,-.049,.59,-.46]],[1,[.37,-.414,.568,-.562]],[2,[.754,-.874,.367,-.684]]]){
     const f=-i*.154,tip=P(x+dx,f+.155,z+dz-.168)
     const a=P(x,f+.014,z),b=P(x+.67*dx,.229+f,z+.474*dz)
     const tail=P(x+.57*dx,f-1.078,z+.137)
     sculpt([[P(x+.02*dx,f+.171,z-.04),.04,.054],[P(x+dx*.28,f+.025,z-.094),.36,.251],[P(x+dx*.55,f-.294,z-.203),.636-.048*i,.273],[P(x+dx*.62,f-.644,z-.125),.548,.232],[P(x+dx*.57,f-.947,z+.037),.244,.133],[tail,.018,.02]],'plate',[s*.47,.3,1])
     keel(a,b,tip,.216,'plate',1,[0,1,.19],.043)
     arc(v(a,0,.064,.056),v(b,0,.171,.07),tip,.062,'gold',.26)
     arc(v(a,0,0,-.078),v(b,0,.165,-.076),tip,.092,'shell',.066)
     keel(P(x+.182*dx,f-.497,z-.533),P(x+.91*dx,f+.135,z-.11),tip,.333,'plate',.478,[s*.35,1,.61])
     barb(tip,P(x+dx*.982,f-.42,z+dz+.56),tail,.048,'gold')
     for(let n=0;n<4;n++){
      const t=.15+n*.201
      const edge=quad(a,b,tip,t)
      const end=P(x+dx*(.39+.24*t),f-.91,z+.131)
      const mid=P(x+dx*(.38+.27*t),f-.381,z+.227-.49*t)
      barb(v(edge,0,.084,.115),mid,end,.039,n%3===0?'gold':'shell')
     }
     const ridge=P(x+.5*dx,f-.125,z-.073)
     barb(ridge,P(x+.584*dx,f-.56,z+.163),P(x+.7*dx,f-.875,z+.26),.13,'plate')
    }
   }
  }
  bind('head',[0,1.25,1.42])
  dome([0,1.661,1.43],[.945,.747,.704],'bone')
  dome([0,2.216,1.143],[.381,.24,.287],'void')
  for(const s of [-1,1]){
   group='head'
   const P=(x,f,z)=>[s*x,f,z]
   for(let j=0;j<3;j++){
    keel(P(.046,2.491,1.451),P(.478+j*.206,2.227,2.021-j*.138),P(.625+j*.254,1.21,2.521-j*.381),.318,'shell',.76)
    barb(P(.05,2.524,1.454),P(.42+j*.191,2.395,2.11-j*.151),P(.625+j*.254,1.21,2.521-j*.381),.062,'gold')
   }
   for(let j=0;j<2;j++)eye(P(.387+j*.202,2.467-j*.093,1.413+j*.086),.094)
   for(let j=0;j<3;j++){
    const a=P(.059+.103*j,2.438,1.335)
    barb(a,v(a,0,.072,-.099),v(a,-s*.015,.089,-.126-.052*j),.048,'ivory')
    barb(v(a,0,-.025,-.386),v(a,0,.036,-.339),v(a,0,.079,-.252),.037,'tooth')
   }
   arc(P(.575,2,1.344),P(.843,2.687,1.007),P(.212,2.818,.719),.173,'plate',.032,10,10)
   barb(P(.528,2.61,.899),P(.472,2.69,1.068),P(.387,2.711,1.105),.067,'gold')
   arc(P(.776,1.891,1.57),P(1.355,2.326,1.716),P(1.184,2.437,2.381),.268,'ivory',.015,12,14)
   foot(s,0,P(.88,1.118,1.243),P(1.71,1.512,1.23),P(1.849,2.16,.239),.458,true)
   foot(s,1,P(1.4,.09,1.3),P(2.28,.012,1.079),P(2.68,.21,.195),.367,true)
   foot(s,2,P(1.11,-1.02,1.116),P(1.967,-1.261,1.08),P(2.273,-1.781,.174),.338,true)
  }
  group='head'
  const a=[0,2.061,1.484],b=[0,3.437,2.409],c=[0,2.577,3.822]
  arc(a,b,c,.415,'ivory',.013,18,22)
  for(let j=0;j<11;j++){
   const f=j/11*2*Math.PI,O=(p,k)=>v(p,Math.sin(f)*k,Math.cos(f)*k,-Math.cos(f)*k*.43)
   arc(O(a,.377),O(b,.193),c,.031,j%3?'tooth':'enamel',.023,6,16)
  }
  keel([0,2.64,1.197],[0,2.751,1.651],[0,2.784,2.144],.336,'shell',.774)
  for(const s of [-1,1]){
   keel([0,2.704,1.196],[.177*s,3.122,1.617],[.333*s,2.591,1.96],.146,'plate',.64)
   barb([0,2.733,1.196],[.22*s,3.258,1.647],[.378*s,2.634,1.998],.046,'gold')
  }
 }
 if(type==='queen'){
  // The queen's landmarks use the same proportions as the front elevation.
  const Q=(x,y,d)=>[x*.0091,d,(985-y)*.0091]
  dome(Q(0,811,-.43),[1.01,1.203,1.151],'void')
  // Overlap the rear abdomen, spine and the back of the collar.
  for(const s of [-1,1]){
   for(let i=0;i<7;i++){
    const w=.934-.058*(i-3)**2,h=2.431-.237*i
    const a=[s*w*.69,-.166,h],b=[s*w*1.548,-1.06,h+.193],c=[s*w*.151,-.863-w*.976,h-.539]
    keel(a,b,c,.294,'shell',.87,[s,0,.1])
    barb(a,v(b,s*.161,-.154,.06),c,.056,'plate')
    barb(mix(a,b,.44),v(b,-.116*s,0,0),v(b,-.106*s,-.134,-.656),.145,'bone')
   }
   for(let i=0;i<7;i++){
    const h=4.349-i*.219
    const a=[.072*s,-.221,h]
    keel(a,v(a,s*.527,-.158,.141),v(a,s*.378,-.397,-.223),.163,'shell',.827)
    barb(a,v(a,s*.176,-.321,.092),v(a,s*.046,-.489,-.172),.075,'plate')
   }
  }
  pod(Q(0,786,0),Q(0,462,.119),.38,'bone')
  dome(Q(0,614,.236),[.419,.372,.69],'shell')
  dome(Q(0,608,.491),[.319,.291,.371],'heart')
  bead(Q(0,608,.754),.079,'core')
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6
   const P=(r,d)=>[Math.cos(a)*r,d,3.43+Math.sin(a)*r*1.15]
   barb(P(.02,.779),P(.23,.784),P(.31,.534),.016,'fire')
  }
  for(let j=0;j<8;j++){
   const w=.26+.492*Math.sin((j+1)*.388),z=2.54-.272*j
   dome([0,.29,z],[w,.564,w*.733],'bone')
   for(const s of [-1,1]){
    const a=[s*w*.87,.344,z+.134],b=[s*w*.74,1.024,z+.077],c=[0,.857,z-.36]
    keel(a,b,c,.224,'shell',.76)
    arc(v(a,0,.065,.137),v(b,0,.191,.096),c,.038,'plate')
    barb(a,v(a,s*.23,.21,-.08),v(a,s*.29,.08,-.42),.129,'shell')
   }
  }
  keel(Q(0,721,.795),Q(0,905,.965),Q(0,986,.646),.201,'plate',.793)
  keel(Q(0,520,.415),Q(0,619,1.152),Q(0,772,.911),.044,'gold')
  dome(Q(0,440,.291),[.419,.399,.426],'bone')
  for(const s of [-1,1]){
   const P=(x,y,d=.36-x*.0026)=>Q(x*s,y,d)
   for(let j=0;j<4;j++){
    const h=550+j*24
    arc(P(0,h+12+16*j,.843),P(77,h+4+11*j,.876),P(32,h-7,.191),.027,'gold',.91,8,11)
   }
   keel(P(0,564,.73),P(43,485,.38),P(93,533,.178),.111,'shell',.797)
   keel(P(7,690,.682),P(62,624,.393),P(102,724,.253),.294,'shell',.77)
   barb(P(6,688,.835),P(47,627,.79),P(96,723,.407),.049,'gold')
   for(let j=0;j<3;j++)barb(P(25,665+j*36,.431),P(75,625+j*36,.339),P(88,646+j*36,.243),.086,'plate')
   bind('head',Q(0,498,.196))
   // Ribbed arches meet at shared branch points, leaving real holes in the crest.
   const arch=(a,b,c,r,k=.24,col='shell')=>arc(P(...a),P(...b),P(...c),r,col,k,9,10)
   for(const [a,b,c,r,k] of [
    [[2,459],[71,409],[158,416],.169,.25],
    [[8,445],[79,378],[98,334],.125],
    [[7,434],[70,366],[26,314],.144],
    [[21,391],[59,381],[37,341],.069,.54],
    [[42,351],[63,368],[91,367],.04,.89],
    [[64,407],[97,427],[85,366],.073,.36],
    [[83,363],[86,395],[143,405],.066,.69],
    [[103,398],[151,426],[157,391],.042,.92],
    [[96,432],[148,437],[126,399],.056,.49],
    [[106,422],[169,419],[187,352],.079],
    [[151,404],[166,425],[183,413],.052,.65],
    [[123,427],[174,398],[237,429],.082],
    [[16,454],[120,391],[159,479],.111],
    [[24,454],[74,405],[104,472],.095],
    [[17,451],[38,476],[87,487],.106,.47],
    [[46,429],[52,486],[115,484],.078],
    [[53,479],[92,473],[131,519],.063],
    [[28,454],[65,447],[67,506],.081]
   ])arch(a,b,c,r,k??.024)
   for(let j=0;j<4;j++){
    const a=P(3,442,.663),b=P(26+j*14,394,.512),c=P(18+j*24,357+j*17,.2)
    keel(a,b,c,.093,'shell',.763)
    arc(a,v(b,0,.149,0),c,.022,'plate')
    eye(P(13+j*8,447-j*7,.671-j*.021),.035)
   }
   arch([2,463,.739],[49,448,.756],[83,402,.298],.029,.15,'gold')
   arch([12,448,.614],[28,471,.635],[12,499,.684],.051,.018,'tooth')
   const legs=[[77,754,119,686,205,984,-1.21],[83,776,171,704,273,984,-.614],[65,737,211,747,318,984,.176],[57,765,127,774,179,984,1.077]]
   for(const [i,[x,h,u,k,vv,t,f]] of legs.entries()){
    const a=P(x,h,f*.41),b=P(u,k,f),c=P(vv,t,f*1.57)
    foot(s,i,a,b,c,.168,false,true)
    group=flank(s)+i
    keel(mix(a,b,.59),v(b,0,.02,.214),v(b,-s*.21,-.057,.455),.177,'shell',.751)
    group=flank(s)+i+'shin'
    const knee=mix(b,c,.401)
    keel(b,v(knee,s*.086,.054,.157),v(knee,s*.16,.016,-.201),.154,'bone',.85)
    barb(v(b,0,.159,0),v(knee,0,.202,0),c,.037,'plate')
    group='body'
   }
   group='claw'+flank(s)
   sickle(s,P(46,535,.229),P(124,555,.183),P(203,482,.382),P(358,497,.556),P(377,695,.813),.118)
   group='lower'+flank(s)
   sickle(s,P(34,566,.189),P(117,649,.516),P(204,608,.714),P(344,640,1.118),P(335,832,1.421),.11)
   group='body'
  }
  group='head'
  for(let i=0;i<4;i++){
   const h=436-i*21
   for(const s of [-1,1]){
    const a=Q(0,h,.721-i*.061)
    barb(a,v(a,.15*s,.15,.108),v(a,.215*s,-.085,.302),.042,'gold')
   }
  }
  keel(Q(0,458,.578),Q(0,391,.428),Q(0,314,.122),.178,'plate',.81)
  keel(Q(0,365,.446),Q(0,438,.87),Q(0,499,.808),.079,'gold',.824)
  arc(Q(0,320,.235),Q(0,422,.8),Q(0,499,.809),.024,'enamel',.4)
 }
 save(type)
 await bake('models/'+type+'.glb',Object.keys(themes).indexOf(type),rig)
}
