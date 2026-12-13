import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Battle,project,units,weapons,attacks,travel} from '../src/sim.mjs'
function wait(b,seconds){for(let i=0;i<Math.round(seconds*100);i++)b.step(.01)}
function fixture(){const b=new Battle();b.units=[];b.queue=[];return b}
function fire(b,n,u){const {x,y}=project(u);b.selected=n;return b.shoot(x,y)}
test('rapid fire hits only the closest unit and respects charge, area damage hits both',()=>{
 const b=fixture(),a=b.spawn(0,0,.1),c=b.spawn(0,0,.11)
 a.x=c.x=0
 assert(fire(b,0,a));assert.equal(c.hp,30);assert.equal(a.hp,45)
 assert(!fire(b,0,a))
 assert(fire(b,1,c));b.selected=0;wait(b,travel[1]-.01);assert.equal(b.kills,0);wait(b,.01);assert.equal(b.kills,2);assert.equal(b.score,200)
})
test('armour reduces rapid damage, phase wave pierces multiple targets',()=>{
 const b=fixture(),a=b.spawn(3,0,.1),c=b.spawn(3,0,.11)
 a.x=c.x=0;fire(b,0,a)
 assert(c.hp>270-weapons[0][3]);fire(b,2,c);assert.equal(a.hp,270);wait(b,travel[2])
 assert.equal(a.hp,108);assert(c.hp<108)
})
test('acid can be intercepted, missed acid damages the fort',()=>{
 const b=fixture();b.spawn(2,.5,.5)
 for(let i=0;i<17;i++)b.step(.1)
 const [a]=b.acid
 assert(a);b.shoot(a.x,a.y);assert.equal(b.acid.length,0)
 for(let i=0;i<60;i++)b.step(.1)
 assert.equal(b.hp,94)
})
test('queen summons pairs, winds up and slashes repeatedly',()=>{
 const b=fixture();b.spawn(4);for(let i=0;i<52;i++)b.step(.1)
 assert.equal(b.units.length,3)
 b.units[0].progress=.999;b.step(.1);assert.equal(b.hp,100);assert.equal(b.end,'')
 wait(b,1);assert.equal(b.hp,76);wait(b,2.9);assert.equal(b.hp,52)
})
test('failure without input, new game resets all state',()=>{
 const b=new Battle();for(let i=0;i<600;i++)b.step(.1)
 assert.equal(b.end,'lost');assert.equal(b.hp,0)
 const next=new Battle();assert.equal(next.wave,0);assert.equal(next.hp,100)
})
test('all five waves are winnable using standard input and cooldowns',()=>{
 const events=[],seen=new Set(),b=new Battle((e,d)=>events.push([e,d]))
 let slow=0
 for(let tick=0;tick<12000&&!b.end;tick++){
  b.step(1/60)
  for(const u of b.units){
   seen.add(u.type)
   const {x,y}=project(u)
   assert(Math.abs(x)<.88&&y>.12&&y<.89)
  }
  if(!b.units.length||--slow>0)continue
  const u=b.units.slice().sort((a,c)=>c.progress-a.progress)[0]
  const n=u.type>=3&&!b.charges[2]?2:u.type===2&&!b.charges[1]?1:0
  if(fire(b,n,u))slow=u.hp<=0?19:6
 }
 assert.equal(b.end,'won');assert.equal(b.wave,4)
 assert.equal(seen.size,units.length)
 assert.equal(events.filter(([e])=>e==='wave').length,5)
 console.log({duration:b.time,hp:b.hp,kills:b.kills,score:b.score})
})
test('a phase hit removes the carapace and restores full pulse damage',()=>{
 const hits=[],b=new Battle((e,d)=>{if(e==='strike')hits.push(d)})
 b.units=[];b.queue=[]
 const tank=b.spawn(3,0,1)
 fire(b,2,tank);assert(!tank.broken);wait(b,travel[2])
 assert.equal(tank.broken,true);assert.equal(hits[0].kind,'shatter')
 const hp=tank.hp;fire(b,0,tank)
 assert.equal(tank.hp,hp-weapons[0][3])
})
test('the queen chest is a double damage target, the outer body is not',()=>{
 const b=fixture(),q=b.spawn(4,0,.72),p=project(q)
 b.shoot(p.x,p.y-.37/q.z)
 assert.equal(q.hp,q.spec[1]-2*weapons[0][3])
 b.step(.1);b.shoot(p.x+.55*p.rx,p.y)
 assert.equal(q.hp,q.spec[1]-3*weapons[0][3])
})
for(const [type,spec] of attacks.entries()){
 test(spec.kind+' holds position and attacks more than once until killed',()=>{
  const hits=[],shots=[]
  const b=fixture()
  b.emit=(e,d)=>{if(e==='hurt')hits.push(d);if(e===spec.kind)shots.push(d)}
  const u=b.spawn(type,.5,spec.range-.0001)
  b.step(.02)
  assert(u.stationed)
  const {x,z}=u
  wait(b,spec.windup+spec.period+(type===2?2.24:type===1?1.22:.1))
  assert.equal(u.z,z);assert.equal(u.x,x);assert(b.units.includes(u))
  assert.equal(hits.length,type===1?8:2)
  if(type===1||type===2)assert.equal(shots.length,hits.length)
  assert(hits.every(h=>h.kind===spec.kind&&h.amount===u.spec[3]))
  assert.equal(b.hp,100-hits.length*u.spec[3])
  u.hp=1
  fire(b,0,u)
  assert(!b.units.includes(u))
  const hp=b.hp
  wait(b,2)
  assert.equal(b.hp,hp)
 })
}
test('incoming shell uses its original endpoint and arrival time after a switch',()=>{
 const b=fixture(),u=b.spawn(0,.36,.3)
 b.selected=1;b.shoot(-.64,.4)
 b.selected=0
 assert.equal(b.flights[0].n,1)
 wait(b,.55)
 assert.equal(b.flights.length,0);assert.equal(u.hp,u.spec[1])
})
test('fort is not hit if a slashing unit dies during windup',()=>{
 const b=fixture(),u=b.spawn(0,0,1)
 wait(b,.43);assert(u.stationed)
 u.hp=1;fire(b,0,u);wait(b,1.5);assert.equal(b.hp,100)
})
test('single emitters always fire from their own mount and preserve pulse alternation',()=>{
 const shots=[]
 const b=new Battle((e,d)=>{if(e==='fire')shots.push([d.n,d.side])})
 b.units=[];b.queue=[{at:30,type:0}]
 for(const n of [0,1,2,0,1,2,0]){
  b.selected=n
  assert(b.shoot(.05,.25))
  wait(b,.6)
 }
 assert.deepEqual(shots,[[0,0],[1,0],[2,0],[0,1],[1,0],[2,0],[0,0]])
})
test('switch fully stows before showing the new model and gates fire until lock',()=>{
 const cues=[]
 const b=new Battle((e,d)=>{if(e==='slide')cues.push(d.phase)})
 b.switchTo(1);b.step(.1)
 assert.equal(b.selected,0);assert.equal(b.requested,1);assert(!b.shoot(0,.5))
 b.step(.09)
 assert.equal(b.selected,1);assert.equal(b.swap.lift,0)
 assert(!b.shoot(0,.5))
 wait(b,.22);assert.equal(b.swap.phase,'lock')
 assert(!b.shoot(0,.5));wait(b,.05)
 assert.equal(b.swap,null);assert(b.shoot(0,.5))
 assert.deepEqual(cues,['retract','extend','lock'])
})
test('rapid choices retarget a stowed mount and reverse partial travel without snapping',()=>{
 const b=new Battle()
 b.switchTo(1);b.step(.1)
 const progress=b.swap.lift
 b.switchTo(2);assert.equal(b.swap.lift,progress)
 b.step(.16);assert.equal(b.selected,2)
 const raised=b.swap.lift
 b.switchTo(0);assert.equal(b.swap.lift,raised)
 b.step(.02);assert(b.swap.lift<raised)
 b.switchTo(2);assert.equal(b.swap.phase,'extend')
 wait(b,.32)
 assert.equal(b.swap,null);assert.equal(b.selected,2)
 b.switchTo(2);assert.equal(b.swap,null)
})
test('switching does not move airborne shots or bypass independent cooldowns',()=>{
 const b=new Battle()
 b.switchTo(1);wait(b,.46)
 assert(b.shoot(.4,.38))
 b.switchTo(2);wait(b,.26)
 assert.equal(b.flights[0].x,.4);assert.equal(b.flights[0].n,1)
 wait(b,.2);assert.equal(b.flights.length,0)
 assert(b.shoot(.1,.6))
 b.switchTo(1);wait(b,.46)
 assert(!b.shoot(0,.5))
 b.switchTo(0);wait(b,.46);assert(b.shoot(0,.5))
})
