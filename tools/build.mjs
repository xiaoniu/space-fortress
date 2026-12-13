import {build} from 'esbuild'
import {readdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
export async function bundle(extra='',viewExtra=''){
const contents=read('src/main.js','utf8')+'\n'+extra
const {outputFiles:[js]}=await build({stdin:{contents,resolveDir:process.cwd()+'/src'},bundle:true,minify:true,write:false,loader:{'.glb':'binary','.wav':'binary'},plugins:[{name:'pcm',setup(b){
 if(viewExtra)b.onLoad({filter:/\/src\/view\.js$/},({path})=>({contents:read(path,'utf8')+'\n'+viewExtra}))
 b.onResolve({filter:/^sound-bank$/},()=>({path:'bank',namespace:'audio'}))
 b.onLoad({filter:/.*/,namespace:'audio'},()=>{
 const files=readdirSync('assets/sound').filter(f=>f.endsWith('.wav'))
 const imports=files.map((f,i)=>'import a'+i+' from \'./assets/sound/'+f+'\'').join('\n')
 const table=files.map((f,i)=>f.slice(0,-4)+':a'+i).join(',')
 return {contents:imports+'\nexport default {'+table+'}',resolveDir:process.cwd()}
 })
}}],target:'es2020'})
const page=read('src/index.html','utf8')
 .replace('/*style*/',()=>read('src/style.css','utf8')
  .replace(/url\((ice|fortress)\.png\)/g,(_,name)=>'url(data:image/png;base64,'+read('assets/'+name+'.png').toString('base64')+')'))
 .replace('bestiary.png',()=> 'data:image/png;base64,'+read('assets/bestiary.png').toString('base64'))
 .replace('/*bundle*/',()=>js.text.replace(/<\/script/gi,'<\\/script'))
return page
}
if(process.argv[1]?.endsWith('/tools/build.mjs'))write('太空堡垒.html',await bundle())
