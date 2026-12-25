import {draw,hardware,floorPoints,cameraPitch,frameY} from './twin.mjs?v=11';
import {picks,groups,Wtex,Htex,closed} from './coach.mjs?v=11';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const start=.72;
const pi=Math.PI;
const views=[0,start,pi/2,pi-start,pi,pi+start,pi*1.5,2*pi-start];
// Jump to the next photographic composition from any free-drag position.
// Keep the angle unwrapped to avoid a long sweep at 0° and 360°.
export function nextView(from,direction){
 const local=((from*direction)%(2*pi)+2*pi)%(2*pi);
 const next=views.find(v=>v>local+.012)??2*pi+(local>2*pi-.012?start:0);
 return from+(next-local)*direction
}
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
 const $=s=>root.querySelector(s),stage=$('.stage'),photo=$('.photoframe'),tip=$('.model-hint'),dial=$('.dial i');
 let turn=null;
 let canvas=$('canvas'),tex,gl,cpu,dead=false,angle=start,mag=1,panX=0,panY=0,stop=0,frame=0,spin=0,coast=0,last=0;
 let fingers=new Map(),tap=true,anchor,pinch=false,drag=false,flash=null,delay=0,failed=false,animating=false;
 const progress=closed.slice(),target=closed.slice(),state=closed.slice(),duration=[670,540,530,540,530,640];
 const controls=[...root.querySelectorAll('[data-mode]')];
 const imprints=[...stage.querySelectorAll('.contact')];
 const drawLater=()=>{if(!frame&&!dead)frame=requestAnimationFrame(loop)};
 function loop(now){
  frame=0;if(dead)return;
  const dt=clamp(now-last,0,70);last=now;
  if(turn){
   const k=clamp((now-turn.time)/turn.duration,0,1);
   angle=turn.from+(turn.to-turn.from)*k*k*(3-2*k);
   if(k>=1){angle=turn.to;turn=null}
  }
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
  if(spin||turn||coast||animating)drawLater();
 }
 let lastZoom,shadow,slide;
 function paint(){
  if(!tex||!stage.clientWidth)return;
  const moving=spin||turn||coast||drag||pinch||animating;
  // One aspect ratio for both render paths, including the in-motion buffer.
  const width=stage.clientWidth,height=stage.clientHeight;
  const W=gl?Math.min(2048,Math.round(width*Math.max(1.8,devicePixelRatio||1))):
   moving?Math.min(704,Math.max(548,Math.round(width*1.6))):Math.min(1430,Math.round(width*2.55));
  const H=Math.round(W*height/width);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const pitch=cameraPitch(state[0]),y=frameY(angle,state[0],panY);
  if(gl)gl.paint(W,H,angle,mag,panX,y,state,pitch);
  else {
   const data=draw(tex,W,H,angle,mag,panX,y,state,true,pitch);
   cpu.putImageData(new ImageData(data.pixels,W,H),0,0)
  }
  const contact=floorPoints(W,H,angle,mag,panX,y,pitch);
  const size=(.54+.55*Math.abs(Math.cos(angle)))*mag;
  imprints.forEach((el,i)=>{
   const [x,y]=contact[i];
   el.style.transform='translate('+(x/W*width)+'px,'+(y/H*height)+'px) translate(-50%,-50%) scale('+mag+')';
  });
  if(shadow!==size)stage.style.setProperty('--shadow',shadow=size);
  if(slide!==panX){slide=panX;stage.style.setProperty('--slide',panX*100+'%')}
  stage.style.setProperty('--horizon',(-11-state[0]*6)+'%');
  stage.style.setProperty('--floor',contact.reduce((sum,p)=>sum+p[1],0)*25/H+'%');
  dial.style.transform='translateX('+((angle*180/pi)%45)+'px)';
  if(lastZoom!==mag){lastZoom=mag;labels()}
 }
 function labels(){
  photo.hidden=!!tex;canvas.hidden=!tex;
  for(const b of controls)b.disabled=!tex;
  const msg=failed?'Модель не завантажилася':!tex?'Завантажуємо модель…':
    spin?'Торкніться авто, щоб зупинити обертання':
    target.some(Boolean)?'Торкніться відкритої деталі, щоб закрити':
    mag>1?'Зведіть пальці, щоб зменшити авто':'Обертайте авто або торкніться деталі';
  if(tip.textContent!==msg)tip.textContent=msg;
  if(failed)tip.insertAdjacentHTML('beforeend',' <button class="link" data-mode="retry">Повторити</button>');
  stage.setAttribute('aria-label',msg+'. Стрілки обертають авто. Плюс і мінус змінюють масштаб. Enter відкриває меню авто.');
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
 function halt(){turn=null;if(spin){spin=0;labels()}coast=0;clearTimeout(delay);flash?.cancel();flash=null}
 function panel(which){
  // Target an independent hinge. Preserve yaw, pan, zoom and all other hinges.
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
  const requested=turn?.to??angle,wasSpinning=!!spin;
  halt();
  if(id==='prev'||id==='next'){
   const to=nextView(requested,id==='prev'?-1:1);
   if(reduced())angle=to;
   else turn={time:performance.now(),from:angle,to,duration:Math.min(520,225+Math.abs(to-angle)*172)};
   drawLater();return
  }
  if(id==='spin'){
   if(!wasSpinning&&tex){spin={from:angle,time:performance.now()};labels();drawLater()}
   return
  }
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
  const d=draw(tex,W,H,angle,mag,panX,frameY(angle,state[0],panY),state,false,cameraPitch(state[0]));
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
  const wasSpinning=!!spin;
  halt();stop=0;stage.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,loc(e));tap=fingers.size===1&&!wasSpinning;anchor=loc(e);
  if(fingers.size===2)pinch=true;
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
 root.addEventListener('click',e=>{
  const button=e.target.closest('[data-mode]');if(button)action(button.dataset.mode)
 });
 const observer=new ResizeObserver(drawLater);observer.observe(stage);
 init();
 return {
  dispose(){dead=true;halt();observer.disconnect();cancelAnimationFrame(frame);gl?.destroy()},
  get zoom(){return mag},
  get hasOpen(){return target.some(Boolean)},
  control(name){if(tex&&!dead)action(name)},
  isOpen(name){return name==='doors'?target.slice(1,5).some(Boolean):name==='spin'?!!spin:!!target[groups.indexOf(name)-1]},
  toggle(name){if(tex&&!dead&&groups.indexOf(name)>0)action(name)},
  get ready(){return !!tex&&!dead}
 }
}
