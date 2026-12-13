// Contact sheet from the real in-game guide captures, alongside the unmodified source.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch()
const rows=[
 ['刃足虫','Razorclaw','0 0 495 360'],
 ['紫翼蜂','Violet Wasp','495 0 562 374','495,0 1057,0 1057,150 924,374 565,374 495,325'],
 ['酸囊虫','Acid Spitter','989 0 547 314','1058,0 1536,0 1536,314 994,314 994,237 1045,189 1058,144'],
 ['盾甲虫','Ironhide','0 359 765 652','0,359 710,359 752,512 735,765 764,1011 0,1011'],
 ['棘冠虫后','Thorn Queen','739 309 772 710','739,407 925,375 972,309 1288,309 1511,347 1511,1019 776,1019 739,717']
]
try{
 const p=await browser.newPage({viewport:{width:1376,height:2100}})
 await p.goto(pathToFileURL("README.md").href)
 await p.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
 <base href="${pathToFileURL(process.cwd()+'/').href}">
 <style>
 *{box-sizing:border-box}body{color:#eff7ff;background:#07121e;margin:0;padding:38px 40px;font-family:"PingFang SC",sans-serif}
 header{display:flex;align-items:center;justify-content:space-between;padding:0 0 24px;border-bottom:1px solid #547289}
 h1{font-size:32px;letter-spacing:.09em;margin:0}small{font:700 14px Arial;letter-spacing:.2em;color:#80e5f3}
 article,nav{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
 nav{font-size:18px;font-weight:600;color:#a4cede;letter-spacing:.1em;margin:19px 0 5px}
 section{padding:18px 0;border-bottom:1px solid #243b4d}
 h2{font-size:20px;display:flex;align-items:center;gap:14px;margin:0 0 12px}
 b{font:italic 800 16px Arial;color:#ffb750}h2 small{color:#87a5bf;font-size:12px}
 article>*{width:100%;height:338px;object-fit:contain;background:#071520}
 svg{background:#bcaea7}
 </style>
 <header><h1>太空堡垒　/　虫族造型对照</h1><small>ORBITAL BASTION　 •　 01</small></header>
 <nav><span>概念原画</span><span>游戏图鉴</span><span>模型侧面</span></nav>
 ${rows.map(([name,en,box,points],i)=>`<section>
 <h2><b>0${i+1}</b>${name}<small>${en.toUpperCase()}</small></h2>
 <article><svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg">
 <defs><clipPath id="art${i}"><polygon points="${points||'0,0 495,0 495,360 0,360'}"/></clipPath></defs>
 <image clip-path="url(#art${i})" href="assets/bestiary.png" width="1536" height="1024"/>
 </svg><img src="previews/species${i}.jpg"><img src="previews/side${i}.jpg"></article></section>`).join('')}`)
 await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
 await p.locator('body').screenshot({path:'previews/虫族造型对照.jpg',quality:94})
}finally{await browser.close()}
