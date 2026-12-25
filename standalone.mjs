// Build one offline HTML from the same static page and local media. Node 20+.
import fs from 'node:fs';
import {extname} from 'node:path';
import vm from 'node:vm';
const dir=new URL('.',import.meta.url);
const read=(path)=>fs.readFileSync(new URL(path,dir),'utf8');
const uri=file=>{
 const type={'.webp':'image/webp','.woff':'font/woff','.mp4':'video/mp4','.svg':'image/svg+xml'}[extname(file)];
 if(!type)throw Error(file);
 return 'data:'+type+';base64,'+fs.readFileSync(new URL(file,dir)).toString('base64')
}
let code='(()=>{"use strict";\n';
for(const name of ['model','icons','examples','coach','twin','studio','drive']){
 const file=name+(['icons','drive','studio'].includes(name)?'.js':'.mjs');
 const keys={icons:'icon',examples:'examples,current',coach:'mesh,build,soften,joints,groups,picks,closed,Wtex,Htex,vehiclePoint,halfHeight,pivot',twin:'draw,hardware,floorPoints,cameraPitch,frameY',studio:'mount',model:'shift,plusMonths,dateKey,schedule,advance,canRead,total,validateReading,delivery',drive:''};
 const src=read(file).replace(/^import \{([^}]+)\} from '\.\/(\w+)\.[^']+';/gm,(_,spec,dep)=>'const {'+spec.replace(/ as /g,':')+'}=mod_'+dep+';')
 .replace(/^export /gm,'').replace(/import\('\.\/(\w+)\.[^']+'\)/g,'Promise.resolve(mod_$1)')
 .replace("'images/'+src+'.webp'",'('+JSON.stringify(Object.fromEntries(['studio','panels','trim'].map(k=>[k,uri('images/'+k+'.webp')])))+')[src]');
 code+='const mod_'+name+'=(()=>{\n'+src+'\nreturn {'+keys[name]+'};})();\n';
}
code+='})();';
new vm.Script(code);
const html=read('index.html')
 .replace(/<!-- PWA:begin -->[\s\S]*?<!-- PWA:end -->\n/,'')
 .replace(/<link rel="preload"[^>]*>\n/g,'')
 .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>\n'+read('ui.css')+'</style>')
 .replace(/<script type="module"[^>]*><\/script>/,()=>'<script>'+code+'</script>')
 .replace(/(images\/[\w-]+\.(?:webp|mp4)|fonts\/\w+\.woff|favicon\.svg)/g,uri)
 .replace('</head>',()=>'<!--\n'+read('fonts/OFL.txt')+'\n-->\n</head>');
if(/import\(|src="(images|\.\/)|url\(images/.test(html))throw Error('Unresolved asset');
fs.writeFileSync(process.argv[2]||'APEX-Drive.html',html);

