import {units,weapons,waves} from './sim.mjs'

const zh={
 lang:'zh-CN',language:'切换到英文',page:'太空堡垒 · 第一关 暮环前哨',
 loading:'正在接入前哨…',loadError:'无法加载 3D 场景，请使用支持 WebGL 2 的浏览器打开。',
 sound:'音效',fullscreen:'全屏',pause:'暂停',brand:'星环防卫军',title:'太空堡垒',
 mission:'关卡 01',outpost:'暮环前哨',start:'开始防守',manual:'作战图鉴',back:'返回',
 armor:'堡垒耐久',concept:'虫族原画',close:'关闭原画',art:'五种虫族概念设计原画',
 arsenal:'堡垒武装',rotate:'拖动旋转模型',
 desktop:'按住左键射击　 ·　 数字键 1 / 2 / 3 或滚轮切换　 ·　 ESC 暂停',
 touch:'按住并滑动射击　·　轻触下方武器切换',
 paused:'战斗暂停',won:'防守成功',lost:'堡垒失守',resume:'继续防守',retry:'重新挑战',exit:'返回主界面',
 stats:(wave,kills,score)=>'第 '+wave+' 波　·　歼灭 '+kills+'　·　得分 '+score,
 rest:'本波已肃清',summon:'虫后正在召唤援军',
 countdown:s=>'防线稳固　/　下一波 '+s+' 秒',
 hits:{guard:'抵挡 ',shatter:'破甲 ',critical:'核心 ×2  ',hit:'',kill:'+'},
 hints:['守住前哨，抵挡五波虫群','紫翼蜂悬停后会连射四枚尾针','击碎绿色毒团，拦截毒液','用 3 号炮的方形能量波剥落背甲','瞄准虫后胸口，阻止四镰重斩'],
 waves:waves.map(w=>w[0]),
 bugs:units.map(u=>[u[0],u[8],u[0]]),
 gear:weapons.map(w=>[w[0],w[4]])
}
const en={
 lang:'en',language:'Switch to Chinese',page:'Orbital Bastion · Mission 01 · Duskring Outpost',
 loading:'Connecting to the outpost…',loadError:'Unable to load the 3D scene. Open the game in a browser with WebGL 2 support.',
 sound:'Sound effects',fullscreen:'Full screen',pause:'Pause',brand:'ORBITAL DEFENSE',title:'ORBITAL\nBASTION',
 mission:'MISSION 01',outpost:'Duskring Outpost',start:'Start Defense',manual:'Field Manual',back:'Back',
 armor:'Hull',concept:'Concept Art',close:'Close art',art:'Concept art for the five alien species',
 arsenal:'Bastion Arsenal',rotate:'Drag to rotate',
 desktop:'Hold the left mouse button to fire   ·   1 / 2 / 3 or scroll to switch   ·   Esc to pause',
 touch:'Hold and drag to fire   ·   Tap a weapon to switch',
 paused:'Paused',won:'Outpost Secured',lost:'Outpost Lost',resume:'Resume',retry:'Try Again',exit:'Main Menu',
 stats:(wave,kills,score)=>'Wave '+wave+'   ·   Kills '+kills+'   ·   Score '+score,
 rest:'Wave cleared',summon:'The Queen is calling reinforcements!',
 countdown:s=>'Next wave in '+s+'s',
 hits:{guard:'BLOCKED ',shatter:'ARMOR BREAK ',critical:'CORE ×2  ',hit:'',kill:'+'},
 hints:['Hold the outpost for five waves','Watch for four stingers from each hovering wasp','Shoot the green venom globules before they hit','Use the Phase Cannon to strip armor','Aim for the glowing core in the Queen’s chest'],
 waves:['First Contact','Air Assault','Acid Rain','Armored Advance','Queen’s Arrival'],
 // Each entry includes a full name, field guide text and compact label.
 bugs:[
  ['Razorclaw','Closes in and slashes with both claws. Each strike deals 6 damage.','Razorclaw'],
  ['Violet Wasp','Hovers and fires four stingers from its tail. Each hit deals 2 damage.','Wasp'],
  ['Acid Spitter','Spits venom from midrange. Shoot down the green globules or take 6 damage per hit.','Spitter'],
  ['Ironhide','Winds up and rams the outpost for 16 damage. Use the Phase Cannon to strip its armor.','Ironhide'],
  ['Thorn Queen','Calls reinforcements and slashes for 24 damage. Hit her chest core with lasers or phase waves for double damage.','Queen']
 ],
 gear:[
  ['Pulse Cannon','Hold to fire rapid blue lasers at fast targets. Unlimited energy.'],
  ['Starburst Launcher','Launches an explosive core and ejects a spent cell. Deals area damage. Recharges in 1.68s.'],
  ['Phase Cannon','Fires seven square energy waves that pierce targets and strip armor. Recharges in 1.15s.']
 ]
}
const key='orbital-bastion.language'
export let copy=zh
try{if(localStorage.getItem(key)==='en')copy=en}catch{/* Storage is optional on file URLs. */}
export function toggleLanguage(){
 copy=copy===zh?en:zh
 try{localStorage.setItem(key,copy.lang)}catch{/* The current session still works. */}
}
