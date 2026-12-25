import assert from 'node:assert/strict'
import {examples,current} from './examples.mjs'
import {schedule,shift,plusMonths,canRead,total,advance,validateReading,delivery} from './model.mjs'
const today='2026-12-25',o=examples(today),plan=(km,days=0)=>schedule(o,km,shift(today,days)),rule=(k,km=84250,days=0)=>plan(km,days).find(i=>i.type===k)
for(const state of ['start','otp','pending','denied','revoked']){
 assert.equal(canRead(state,'client'),false);assert.equal(advance(state,'approve')==='approved',state==='pending')
}
assert.equal(canRead('approved','staff'),false)
assert.equal(canRead('approved','client'),true)
assert.equal(advance('approved','revoke'),'revoked')
assert.equal(advance('otp','verified'),'pending')
assert.equal(advance('pending','deny'),'denied')
assert.equal(rule('oil').left,1750)
assert.equal(rule('oil',86000).status,'due')
assert.equal(rule('brake').days,14)
assert.equal(rule('brake',84250,15).status,'due')
assert.equal(rule('brake',84250,15).left,10950)
assert.equal(plusMonths('2024-02-29',12),'2025-02-28')
assert.equal(plusMonths('2026-01-31',1),'2026-02-28')
assert.equal(rule('oil').order.id,'D-0994')
assert.equal(schedule([{...o[0],done:false,jobs:[{reset:'oil'}]}],0,today)[0].status,'unknown')
assert.equal(validateReading('86 000',84250),null)
for (const val of ['n','84250','84249','-1','', '11.8','12345678'])assert.ok(validateReading(val,84250))
assert.equal(total(current(today)),5450)
assert.equal(current(today,true).done,true)
assert.deepEqual(o.map(total),[1120,4400,6160,5600,5100,1700])
assert.ok(!delivery('2026-12',false,''))
assert.ok(delivery('2026-12',true,''))
assert.ok(!delivery('2026-12',true,'2026-12'))
assert.ok(delivery('2027-01',true,'2026-12'))
console.log('OK: authorization, maintenance, leap year, odometer, pricing, consent and frequency')

import {draw} from './twin.mjs'
const atlas=new Uint8ClampedArray(1536*3584*4),W=436,H=220
function sample(angle,zoom=1,x=0,y=0){
 const {parts,pin}=draw(atlas,W,H,angle,zoom,x,y);
 const at=(a,b,c)=>{const [u,v]=pin(a,b,c);return parts[Math.floor(v)*W+Math.floor(u)]}
 return {at,pin,parts:parts.slice()}
}
for (const a of [0,.72,Math.PI-.72,Math.PI,Math.PI+.72,Math.PI*2-.72]){
 const s=Math.cos(a)>0?1:-1,model=sample(a);
 assert.equal(model.at(174,202,s*129),4)
 assert.equal(model.at(591,202,s*129),5)
 assert.equal(model.at(376,139,s*128),s>0?2:8)
 if(Math.sin(a)>0.1){
  assert.equal(model.at(80,149,103*s),1)
  assert.equal(model.at(122,108,45*s),6)
 }
 if(Math.sin(a)<-0.1)assert.equal(model.at(701,124,100*s),3)
 const [x,y]=model.pin(174,202,s*129);
 const close=sample(a,3,3*(.5-x/W),3*(.5-y/H));
 assert.equal(close.parts[W*(H/2)+W/2],4)
}
assert.equal(sample(Math.PI/2).at(60,149,81),1);
assert.equal(sample(-Math.PI/2).at(717,137,0),3);
const small=sample(.72),q=sample(.721),round=sample(.72+Math.PI*2);
assert.notDeepEqual(small.parts,q.parts);
assert.deepEqual(small.parts,round.parts);
for(const a of [0,.001,.72,.9,Math.PI/2,3,4,5.1,6]){
 const [u,v]=sample(a).pin(388,145,0);
 assert.equal(u,W*.5);assert.equal(v,H*.5)
}
console.log('OK: fixed rotation axis, subdegree input, wraparound, wheel zoom, doors, headlight, trunk, hood')


// The six joints are independent. All lengths and the hinge pin are invariant.
import {joints,closed,mesh,picks} from './coach.mjs?v=9'
const point=(m,[x,y,z])=>[0,1,2].map(i=>x*m[i]+y*m[i+4]+z*m[i+8]+m[12+i])
const length=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const hinges=[[251,104,0],[278,112,120],[439,113,121],[278,112,-120],[439,113,-121],[632,96,0]]
const initial=joints()
assert.equal(initial.length,7)
assert.ok(mesh.reduce((count,m)=>count+m.verts.length/6,0)<65536)
for(const m of mesh)assert.ok(m.verts.every(Number.isFinite))
for(let i=0;i<6;i++){
 for(const amount of [.01,.31,.58,1]){
  const state=closed.slice();state[i]=amount
  const transforms=joints(state)
  for(let j=0;j<7;j++)if(j!==i+1)assert.deepEqual(transforms[j],initial[j])
  const [x,y,z]=hinges[i],pin=[x-388,145-y,z]
  const m=transforms[i+1]
  assert.ok(length(point(m,pin),pin)<.00005)
  const a=[-158,46,-2],b=[321,57,110]
  assert.ok(Math.abs(length(point(m,a),point(m,b))-length(a,b))<.0001)
 }
}
const all=closed.map(()=>1),coordinate=[174,202,129]
for(let i=0;i<24;i++){
 const a=i*Math.PI/12,zoom=i%3===0?1.62:1,px=zoom===1?0:.12,py=zoom===1?0:-.09;
 const render=q=>draw(atlas,W,H,a,zoom,px,py,q)
 const prev=render(closed),reference=prev.parts.slice()
 const stable=mesh.filter(x=>x.group===0&&!x.inner).map(x=>x.projected.slice())
 for(const q of [[.47,0,.92,.3,.75,.14],all]){
  const now=render(q)
  assert.deepEqual(now.pin(...coordinate),prev.pin(...coordinate))
  assert.notDeepEqual(now.parts,reference)
  mesh.filter(x=>x.group===0&&!x.inner).forEach((m,j)=>assert.deepEqual(m.projected,stable[j]))
 }
 assert.deepEqual(render(closed).parts,reference)
}
for(const [a,s,front,back] of [[0,1,'leftFront','leftRear'],[Math.PI,-1,'rightFront','rightRear']]){
 const d=sample(a)
 assert.equal(picks[d.at(381,138,s*125)],front)
 assert.equal(picks[d.at(490,132,s*125)],back)
 const open=draw(atlas,W,H,a,1,0,0,all)
 assert.ok(open.parts.includes(11))
}
assert.ok(draw(atlas,W,H,Math.PI/2,1,0,0,all).parts.includes(10))
assert.ok(draw(atlas,W,H,-Math.PI/2,1,0,0,all).parts.includes(12))
console.log('OK: 6 independent rigid hinges, 24 views, fixed chassis projection at two zoom levels, picking and exact return')

// Launch URLs must stay inside the project even when hosted in a subdirectory.
import {readFileSync as readFile} from 'node:fs'
import {runInNewContext} from 'node:vm'
const asset=path=>readFile(new URL(path,import.meta.url))
const html=asset('index.html').toString()
for(const [name,content] of Object.entries({
 'apple-mobile-web-app-capable':'yes','apple-mobile-web-app-title':'APEX Drive',
 'apple-mobile-web-app-status-bar-style':'black-translucent','mobile-web-app-capable':'yes'
}))assert.ok(html.includes('name="'+name+'" content="'+content+'"'),name)
assert.match(html,/viewport-fit=cover/)
const touch=html.match(/<link rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/)[1]
function checkIcon(file,n){
 const buf=asset(file)
 assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 assert.equal(buf.readUInt32BE(16),n)
 assert.equal(buf.readUInt32BE(20),n)
 assert.equal(buf[25],2,'Expected RGB, no alpha channel')
}
checkIcon(touch,180)
const select=html.match(/<script>([\s\S]*?)<\/script>/)[1]
for(const base of ['https://example.org/','https://example.org/apex-drive-demo/']){
 for(const search of ['','?demo=1','?x=1&demo=1','?demo=0']){
  const link={href:html.match(/<link rel="manifest" href="([^"]+)"/)[1]}
  runInNewContext(select,{location:{search},URLSearchParams,document:{getElementById:id=>id==='app-manifest'?link:null}})
  const url=new URL(link.href,base)
  const manifest=JSON.parse(asset(link.href))
  assert.equal(manifest.display,'standalone')
  assert.equal(manifest.short_name,'APEX Drive')
  assert.equal(new URL(manifest.scope,url).href,base)
  assert.equal(new URL(manifest.start_url,url).href,base+(search.includes('demo=1')?'?demo=1':''))
  for(const size of [192,512]){
   const icon=manifest.icons.find(x=>x.sizes===size+'x'+size)
   assert.equal(icon.type,'image/png')
   assert.ok(new URL(icon.src,url).href.startsWith(base))
   checkIcon(icon.src,size)
  }
 }
}
console.log('OK: 2 install modes, root and subdirectory hosting, 3 PNG icons, iPhone metadata')
