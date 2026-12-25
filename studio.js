import {draw,hardware} from './twin.mjs?v=9';
import {picks,groups,Wtex,Htex,closed} from './coach.mjs?v=9';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const start=.72;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let texture;
function loadAtlas(){
 if(texture)return texture;
 texture=Promise.all(['studio','panels','trim'].map(src=>{
  const img=new Image();img.src='images/'+src+'.webp';return img.decode().then(()=>img)
 })).then(([body,cabin,trim])=>{
  const c=document.createElement('canvas');c.width=Wtex;c.height=Htex;
  const ctx=c.getContext('2d');
  ctx.drawImage(body,0,0);ctx.drawImage(cabin,0,1024);ctx.drawImage(trim,0,2304,1280,1280);
  const data=ctx.getImageData(0,0,c.width,c.height).data;
  c.height=c.width=1;return data
 }).catch(()=>{texture=null;return null});
 return texture
}
export function mount(root,choose){
 const $=s=>root.querySelector(s),stage=$('.stage'),photo=$('.photoframe'),tip=$('.model-hint'),under=$('.under');
 let canvas=$('canvas'),tex,gl,cpu,dead=false,angle=start,mag=1,panX=0,panY=0,stop=0,frame=0,spin=0,coast=0,last=0;
 let fingers=new Map(),tap=true,anchor,pinch=false,drag=false,flash=null,delay=0,failed=false,animating=false;
 const progress=closed.slice(),target=closed.slice(),state=closed.slice(),duration=[670,540,530,540,530,640];
 const controls=[...root.querySelectorAll('[data-mode]')];
 const drawLater=()=>{if(!frame&&!dead)frame=requestAnimationFrame(loop)};
 function loop(now){
  frame=0;if(dead)return;
  const dt=clamp(now-last,0,70);last=now;
  if(spin){
   const u=clamp((now-spin.time)/7200,0,1);
   angle=spin.from+Math.PI*2*u-Math.sin(2*Math.PI*u);
   if(u>=1){angle=spin.from;spin=0;labels()}
  }
  if(coast){
   const f=Math.exp(-dt/105);angle+=105*coast*(1-f);coast*=f;
   if(Math.abs(coast)<.000035)coast=0
  }
  animating=false;
  for(let i=0;i<6;i++){
   const d=target[i]-progress[i],step=reduced()?1:dt/duration[i];
   const p=progress[i]=Math.abs(d)<=step?target[i]:progress[i]+Math.sign(d)*step;
   state[i]=p*p*(3-2*p);if(p!==target[i])animating=true
  }
  paint();
  if(spin||coast||animating)drawLater();
 }
 let lastZoom,shadow,slide;
 function paint(){
  if(!tex||!stage.clientWidth)return;
  const moving=spin||coast||drag||pinch||animating;
  // One aspect ratio for both render paths, including the in-motion buffer.
  const width=stage.clientWidth;
  const W=gl?Math.min(2048,Math.round(width*Math.max(1.8,devicePixelRatio||1))):
   moving?Math.min(704,Math.max(548,Math.round(width*1.6))):Math.min(1430,Math.round(width*2.55));
  const H=Math.round(W*stage.clientHeight/width);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  if(gl)gl.paint(W,H,angle,mag,panX,panY,state);
  else {
   const data=draw(tex,W,H,angle,mag,panX,panY,state);
   cpu.putImageData(new ImageData(data.pixels,W,H),0,0)
  }
  const size=(.49+.51*Math.abs(Math.cos(angle)))*mag;
  if(shadow!==size)stage.style.setProperty('--shadow',shadow=size);
  if(slide!==panX){slide=panX;stage.style.setProperty('--slide',panX*100+'%')}
  stage.style.setProperty('--floor',(.5+panY+.247*mag)*100+'%');
  if(lastZoom!==mag){
   lastZoom=mag;$('.zoom-value').textContent=Number(mag.toFixed(1)).toLocaleString('uk-UA')+'×';
   $('[data-mode=minus]').disabled=mag<=1;
   $('[data-mode=plus]').disabled=mag>=4
  }
 }
 function labels(){
  photo.hidden=!!tex;canvas.hidden=!tex;
  $('[data-node=parts]').disabled=!(tex||failed);
  const doors=target.slice(1,5).some(Boolean),any=target.some(Boolean);
  const on={hood:target[0],doors,trunk:target[5],spin};
  for(const b of controls){
   const id=b.dataset.mode;
   if(id in on)b.setAttribute('aria-pressed',String(!!on[id]));
   if(!tex||!['plus','minus'].includes(id))b.disabled=!tex
  }
  $('[data-mode=spin]').textContent=spin?'Стоп':'360°';
  const msg=failed?'Модель не завантажилася':!tex?'Завантажуємо модель…':'Поверніть авто або торкніться деталі';
  tip.textContent=msg;stage.setAttribute('aria-label',msg+'. Стрілки ліворуч і праворуч обертають авто. Плюс і мінус змінюють масштаб.');
  const markup=failed?'<button data-mode="retry">Спробувати ще раз</button>':
    (on.hood?'<button data-node="engine">Двигун</button><button data-node="gear">АКПП</button>':'')+
    (doors?'<button data-node="inside">У салон</button>':'')+
    (on.trunk?'<button data-node="luggage">У багажник</button>':'')+
    (any?'<button data-mode="close">Закрити все</button>':'');
  under.hidden=!markup;
  if(under.innerHTML!==markup)under.innerHTML=markup;
 }
 function fallback(){
  canvas.replaceWith(canvas=document.createElement('canvas'));gl=null;cpu=canvas.getContext('2d');labels();drawLater()
 }
 async function init(){
  failed=false;labels();
  const t=await loadAtlas();
  if(dead)return;
  if(!t){failed=true;labels();return}
  tex=t;
  try{gl=hardware(canvas,t)}catch{fallback()}
  if(!gl)cpu=canvas.getContext('2d');
  else canvas.addEventListener('webglcontextlost',()=>{if(!dead)fallback()},{once:true});
  labels();paint();
 }
 function halt(){if(spin){spin=0;labels()}coast=0;clearTimeout(delay);flash?.cancel();flash=null}
 function panel(which){
  // Target an independent hinge. Neither the camera nor any other hinge is reset.
  if(which==='close')target.fill(0);
  else if(which==='doors')target.fill(target.slice(1,5).some(Boolean)?0:1,1,5);
  else {const i=groups.indexOf(which)-1;if(i<0)return;target[i]=1-target[i]}
  if(!animating)last=performance.now();
  labels();drawLater()
 }
 function limit(v){return clamp(v,(1-mag)*.5,(mag-1)*.5)}
 function zoom(value,x=.5,y=.5){
  const old=mag;mag=clamp(value,1,4);
  panX=limit((x-.5)-(x-.5-panX)*mag/old);panY=limit((y-.5)-(y-.5-panY)*mag/old);drawLater()
 }
 function action(id,x=.5,y=.5){
  halt();
  if(id==='retry'){init();return}
  if(groups.includes(id)||id==='doors'||id==='close')panel(id);
  else if(id==='reset'){angle=start;mag=1;panX=panY=0;drawLater()}
  else if(id==='plus'||id==='minus')zoom(mag*(id==='plus'?1.5:1/1.5));
  else if(id==='front'||id==='rear'||id==='lights'){
   if(reduced()){choose(id);return}
   const factor=mag>2?1.24:1.95;
   flash=canvas.animate([{transform:'none'},{transform:'translate('+((.5-x)*90)+'%,'+((.5-y)*90)+'%) scale('+factor+')'}],{duration:205,easing:'cubic-bezier(.22,.75,.25,1)',fill:'forwards'});
   delay=setTimeout(()=>{if(!dead){choose(id);delay=setTimeout(()=>flash?.cancel(),140)}},176)
  }else if(id)choose(id);
 }
 function hit(x,y){
  if(!tex)return;
  const W=520,H=Math.round(W*stage.clientHeight/stage.clientWidth);
  const d=draw(tex,W,H,angle,mag,panX,panY,state);
  const k=clamp(Math.round(y*H),0,H-1)*W+clamp(Math.round(x*W),0,W-1);
  const part=picks[d.parts[k]];
  if(part==='front'||part==='rear'){
   const [a,b]=d.pin(part==='front'?174:591,202,Math.cos(angle)>=0?129:-129);
   if(Math.abs(a/W-x)<.14*mag){x=a/W;y=b/H}
  }
  if(part)action(part,x,y)
 }
 const loc=e=>({x:e.clientX,y:e.clientY,t:e.timeStamp});
 const distance=([a,b])=>Math.hypot(a.x-b.x,a.y-b.y);
 stage.addEventListener('pointerdown',e=>{
  if(!tex||e.button!==0||fingers.size>=2)return;
  halt();stop=0;stage.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,loc(e));tap=fingers.size===1;anchor=loc(e);
  if(!tap)pinch=true;
 });
 stage.addEventListener('pointermove',e=>{
  const a=fingers.get(e.pointerId);if(!a)return;
  const prev=[...fingers.values()],b=loc(e);fingers.set(e.pointerId,b);
  let dx=b.x-a.x,dy=b.y-a.y;
  if(fingers.size===2){
   const pts=[...fingers.values()],box=stage.getBoundingClientRect();
   zoom(mag*distance(pts)/Math.max(1,distance(prev)),((prev[0].x+prev[1].x)*.5-box.left)/box.width,((prev[0].y+prev[1].y)*.5-box.top)/box.height);
   panX=limit(panX+dx*.5/box.width);panY=limit(panY+dy*.5/box.height);return
  }
  if(pinch)return;
  if(Math.abs(b.y-anchor.y)>6)tap=false;
  if(!drag){
   const delta=b.x-anchor.x,slop=e.pointerType==='touch'?3:1.4;
   if(Math.abs(delta)<=slop)return;
   dx=delta-Math.sign(delta)*slop;
   drag=true;tap=false;stage.classList.add('swiping')
  }
  if(!dx){stop=0;return}
  const da=dx*3.12/(stage.clientWidth*Math.sqrt(mag));
  angle+=da;
  const v=clamp(da/Math.max(6,b.t-a.t),-.008,.008);
  stop=stop*v<0?v:stop*.42+v*.58;
  drawLater()
 });
 function end(e){
  const prev=fingers.get(e.pointerId);if(!prev)return;
  fingers.delete(e.pointerId);if(fingers.size)return;
  stage.classList.remove('swiping');
  const normal=e.type==='pointerup'&&!pinch;
  pinch=false;drag=false;
  if(normal&&tap&&Math.hypot(e.clientX-anchor.x,e.clientY-anchor.y)<5){
   const b=stage.getBoundingClientRect();hit((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
  }else if(normal&&!reduced()&&e.timeStamp-prev.t<65&&Math.abs(stop)>.001){coast=stop;last=performance.now()}
  drawLater()
 }
 for(const k of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(k,end);
 stage.addEventListener('wheel',e=>{
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){halt();angle-=e.deltaX*.004;drawLater()}
  else if(e.ctrlKey||e.metaKey){halt();let r=stage.getBoundingClientRect();zoom(mag*Math.exp(-e.deltaY*.012),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}
  else return;
  e.preventDefault()
 },{passive:false});
 stage.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){halt();angle+=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.02:.12);drawLater()}
  else if(['+','=','-','Home','Escape'].includes(e.key))action(e.key==='-'?'minus':e.key==='Home'?'reset':e.key==='Escape'?'close':'plus');
  else if(e.key==='Enter')action('parts');else return;
  e.preventDefault()
 });
 root.addEventListener('pointerdown',e=>{
  const control=e.target.closest('[data-mode],[data-node]');
  if(control&&control.dataset.mode!=='spin')halt()
 });
 root.addEventListener('click',e=>{
  const button=e.target.closest('[data-mode],[data-node]');if(!button)return;
  const id=button.dataset.mode||button.dataset.node;
  if(id==='spin'){
   const old=spin;halt();
   if(!old&&tex)spin={from:angle,time:performance.now()};labels();drawLater()
  }else action(id)
 });
 const observer=new ResizeObserver(drawLater);observer.observe(stage);
 init();
 return {
  dispose(){dead=true;halt();observer.disconnect();cancelAnimationFrame(frame);gl?.destroy()},
  isOpen(name){return !!target[groups.indexOf(name)-1]},
  toggle(name){if(tex&&!dead&&groups.indexOf(name)>0)action(name)},
  get ready(){return !!tex&&!dead}
 }
}
