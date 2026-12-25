// Vehicle space is common to rendering, ray picking and the turntable export.
// X is nose-to-tail, Y is height, Z is lateral. Measurements in this module
// reference the side elevation (down-positive image Y) before centring.
const {sin,cos,abs,sqrt,max,min,exp,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t, unit=t=>min(1,max(0,t));
const smooth=t=>unit(t)**2*(3-2*unit(t));
function curve(x,S){
 let i=2;while(i<S.length-2&&S[i]<x)i+=2;
 const d=S[i]-S[i-2],u=unit((x-S[i-2])/d);
 const slope=j=>{
  const a=max(0,j-2),b=min(S.length-2,j+2);
  return (S[b+1]-S[a+1])/(S[b]-S[a])
 };
 return mix(S[i-1],S[i+1],smooth(u))+d*u*(1-u)*((1-u)*slope(i-2)-u*slope(i))
}
export const mesh=[];
export const Wtex=1536,Htex=3584;
export const groups=['body','hood','leftFront','leftRear','rightFront','rightRear','trunk'];
export const closed=[0,0,0,0,0,0];
export const picks=['','lights','leftFront','trunk','front','rear','hood','leftRear','rightFront','rightRear','engine','inside','luggage'];
// The texture elevations have independent scales. Calibrate the shell once in
// vehicle space, before the rigid hinges or the camera act on it. BMW G30
// dimensions (mm), BMW Group technical drawing, 10/2016, p. 13.
const mm=417/2975,axle=174+(4936/2-862)*mm;
const tire=48/53;
export const halfHeight=1466*mm/2;
const middleScale=(208.5-58*tire)/(208.5-58);
const upperScale=(1466*mm-48-57*tire)/(145-38.592);
export const pivot=[382.5+(axle-382.5)/middleScale,145+height(145)/upperScale,0];
const frontTip=55.368,rearTip=720.947;
function station(x){
 // The wheel arches and tyres must remain concentric. Reserve the extra
 // overhang for the bumpers and quarters outside the two wheel arches.
 const c=x<382.5?174:591,d=x-c,r=abs(d);
 if(r<=58)return c-axle+d*tire;
 if(x<174)return 174-axle-58*tire-(r-58)*(862*mm-58*tire)/(174-frontTip-58);
 if(x>591)return 591-axle+58*tire+(r-58)*(1099*mm-58*tire)/(rearTip-591-58);
 return c-axle+Math.sign(d)*(58*tire+(r-58)*middleScale);
}
function height(y){
 const base=48-halfHeight;
 return y>=145?base+(202-y)*tire:base+57*tire+(145-y)*upperScale;
}
const lateral=z=>z*(1868*mm/264.8);
export function vehiclePoint(x,y,z){return [station(x),height(y),lateral(z)]}
export function joints(q=closed){
 // Column-major rigid transforms. Hinges rotate independently of camera elevation.
 const mats=[];
 function add(x,y,z,a,vertical){
  [x,y,z]=vehiclePoint(x,y,z);const c=cos(a),s=sin(a);
  mats.push(new Float32Array(vertical?
    [c,0,s,0, 0,1,0,0, -s,0,c,0, x*(1-c)+s*z,0,z*(1-c)-s*x,1]:
    [c,s,0,0,-s,c,0,0,0,0,1,0, x*(1-c)+s*y,y*(1-c)-s*x,0,1]))
 }
 add(388,145,0,0,false);
 add(251,104,0,-.98*unit(q[0]),false);
 for(let sign of [1,-1]){
  add(278,112,120*sign,sign*1.16*unit(q[sign===1?1:3]),true);
  add(439,113,121*sign,sign*1.15*unit(q[sign===1?2:4]),true)
 }
 add(632,96,0,1.39*unit(q[5]),false);
 return mats
}
function surface(n,m,pick,group,fn,inner=false){
 const verts=[],tri=[];
 for(let b=0;b<=m;b++)for(let a=0;a<=n;a++){
  const [x,y,z,tu,tv,bri=1]=fn(a/n,b/m);
  verts.push(station(x),height(y),lateral(z),tu,tv,bri);
  let i=b*(n+1)+a;
  if(a*b)tri.push(i-n-2,i-1,i,i-n-2,i,i-n-1);
 }
 mesh.push({group,pick,inner,verts:new Float32Array(verts),tri:new Uint16Array(tri),projected:new Float32Array(verts.length)});
}
const shade=(p,k=.4)=>[...p,384,62,k];
const ht=x=>curve(x,[72,137,105,124,164,115,227,109,266,106,354,104,495,101,555,100,623,99,667,100,704,106]);
const wide=(x,y)=>curve(x,[72,99,104,120,150,130,191,131,264,127,457,126,530,128,593,131,644,129,680,123,704,106])+curve(y,[90,-4,108,-2,125,1,151,0,199,-3,208,-4,220,-2,226,-3]);
// Roll the shoulders down towards the pillars, keeping the centre height
// unchanged. Keep the glass and the side window trim on the same section.
const shoulder=x=>4.4*smooth(min((x-266)/104,(633-x)/115));
const roof=x=>curve(x,[266,106,290,91,319,73,347,57,370,49,397,45,435,43.4,462,43.6,497,45.7,525,50.1,552,58.5,579,71.2,608,86,633,98])+shoulder(x);
const sill=x=>curve(x,[72,222,128,227,263,228,520,227,648,224,704,213]);
function bottom(x){
 const dx=min(abs(x-174),abs(x-591));
 return dx<56?201-sqrt(56**2-dx**2):dx<58?mix(201,sill(x),(dx-56)/2):sill(x)
}
const crown=x=>curve(x,[266,115,312,100,370,87,435,84,518,87,588,101,633,115]);
function windowZ(x,y){return mix(crown(x),wide(x,ht(x)),unit((y-roof(x))/max(.01,ht(x)-roof(x))))}
const A=y=>curve(y,[107,286,118,276,133,273,163,272.5,209,273]);
const B=y=>curve(y,[44,443,70,438,101,433,120,429,148,426,192,426,209,427]);
const C=y=>curve(y,[51,519,66,556,85,582,101,577,130,562,166,541,194,525,208,512]);
// Bumper faces wrap around the sides. The fender UVs meet the outer lamp edges.
function fascia(rear,z,v){
 const x0=rear?704:72,S=rear?1:-1,cap=1-z**4;
 const top=ht(x0)-(1-z*z)*(rear?9:12);
 const y=mix(top,bottom(x0)+cap*(rear?3:2),v);
 const x=x0+S*(14*cap+(rear?3:2.7)*sin(PI*3*v)*cap);
 const w=wide(x0,y),u=rear?1154+z*mix(124,148,smooth(v*2)):385+z*mix(124,150,smooth(v*2-.4));
 return [x,y,w*z,u,rear?mix(790,921,v):mix(135,255,v)]
}
export function soften(tex){
 trimSwatches(tex);
 // The narrow unused strip beside the trim atlas carries a continuous
 // tread, including four channels and rounded rubber shoulders.
 for(let j=0;j<=480;j++)for(let i=0;i<=144;i++){
  const t=(i-72)/70,r=abs(t);
  const grooves=[.20,.58].some(v=>abs(r-v)<.034);
  const cut=Math.cos(PI*2*(j/6+1.61*r))<-.70;
  const light=(grooves?5:cut?10:19+5*(1-r)+3*Math.cos(i*1.43))*(1-.5*smooth((r-.77)/.24));
  const k=4*((2418+j)*Wtex+1310+i);
  tex[k]=light;tex[k+1]=light;tex[k+2]=light*1.12;tex[k+3]=255
 }
 // The top surfaces are visible at grazing angles. Use a continuous metallic
 // finish so a front-view reflection is never stretched across a raised lid.
 for(let i=0;i<=210;i++)for(let j=0;j<=190;j++){
  const a=(i-105)/101,b=j/185;
  const l=73+18*Math.cos(a*3.95)+24*b+60*exp(-(((a+.18-.4*b)*5)**2))+53*exp(-(((abs(a)-.95)*35)**2));
  const n=4*((1230+j)*Wtex+1300+i);tex[n]=.98*l;tex[n+1]=l;tex[n+2]=1.035*l;tex[n+3]=255;
 }
 for(let rev of [false,true]){
  for(let i=-2;i<=64;i++)for(let y=80;y<=236;y++){
   const x0=rev?704:72,x=x0+(rev?-i:i),v=unit((y-ht(x0))/(bottom(x0)-ht(x0)));
   const f=fascia(rev,1,v);
   const a=Math.round(f[3]+min(i*.85,rev?11:10)),b=Math.round(f[4]);
   const t=smooth(i/(rev?17:16)),side=Math.round(x+(rev?-8:4)*(1-smooth(i/(rev?36:54))));
   for(let c=0;c<3;c++)tex[4*((y+341)*Wtex+x+760)+c]=mix(tex[(a+b*Wtex)*4+c],tex[4*((y+341)*Wtex+side)+c],t);
  }
 }
}
function wheel(cx,s){
 const k=cx===174?4:5;
 // Rounded tyre shoulders and a continuous sidewall around a flat alloy face.
 surface(80,10,k,0,(u,v)=>{
  const t=2*PI*u,r=53-2.2*(2*v-1)**6;
  return [cx+r*cos(t),202+r*sin(t),s*(91+35*v),1312+140*v,2418+480*u,.85-.31*sin(t)]
 });
 surface(64,8,k,0,(u,v)=>{
  let x=cx+51*v*cos(2*PI*u),y=202+51*v*sin(2*PI*u);
  return [x,y,s*(129-3.1*v**9),x,341+y]
 });
 surface(48,1,k,0,(u,v)=>shade([cx+56*cos(PI*u),201-56*sin(PI*u),s*(84+46*v)],.4));
 surface(48,1,k,0,(u,v)=>shade([cx+51*v*cos(PI*2*u),202+51*v*sin(PI*2*u),91*s],.27));
}
// Cabin trim occupies a narrow unused column beside the tyre texture.
const leather=0,coal=1,chrome=2,piping=3,light=4;
function trimSwatches(tex){
 const colors=[[131,71,40],[32,32,35],[158,156,150],[217,151,94],[255,174,83]];
 colors.forEach((rgb,i)=>{
  for(let j=0;j<64;j++)for(let k=0;k<64;k++){
   const idx=4*((2960+i*72+j)*Wtex+1320+k);
   const grain=i===leather?1+.074*sin(j*3.7+k*1.32)*cos(k*4.15-j*.66):1;
   for(let c=0;c<3;c++)tex[idx+c]=rgb[c]*grain;
   tex[idx+3]=255
  }
 })
}
function trim(p,mat,f=1,u=.5,v=.5){
 return [...p,1322+u*59,2962+mat*72+v*59,f]
}
// Negative X points towards the radiator. Each cushion, bolster and headrest
// sits on the chassis, so the driver and passenger both face the dashboard.
function interior(){
 const rounded=(x,r=.5)=>Math.sign(x)*abs(x)**r;
 function pad(x,y,z,rx,ry,rz,mat,k=1,lean=0,n=16,m=10){
  surface(n,m,11,0,(u,v)=>{
   const a=u*2*PI,b=v*PI,h=rounded(cos(b)),r=rounded(sin(b));
   const dx=r*rounded(cos(a)),dz=r*rounded(sin(a));
   // Soft skylight across the surface, darker at the seams and tracks.
   const l=(.67-.47*cos(b)-.21*cos(a)*sin(b)+.11*abs(sin(a))
    +.36*exp(-(((h+.72)*6)**2))*(.52-.48*cos(a)))*(.77+.23*unit((160-y)/65));
   const seat=mat===leather&&ry>30;
   const seam=seat?1-.35*exp(-(((h+.46)*24)**2))-.2*exp(-(((h-.71)*30)**2)):1;
   const occlusion=mat===leather?.72+.28*smooth((abs(z+dz*rz)-25)/65):1;
   return trim([x+dx*rx-lean*h,y+h*ry,z+dz*rz],mat,k*l*seam*occlusion,u,v)
  },true)
 }
 const small=(...args)=>pad(...args,0,10,6);
 const shell=(n,m,fn)=>surface(n,m,11,0,fn,true);
 // Carpet, parcel shelf, centre console and footwells.
 shell(2,2,(u,v)=>trim([267+310*u,204,v*242-121],coal,.25));
 shell(2,2,(u,v)=>trim([561+64*u,99,v*202-101],coal,.48));
 shell(2,2,(u,v)=>trim([561,99+106*u,v*202-101],coal,.45));
 pad(356,180,0,78,25,21,coal,.8);
 pad(389,152,0,34,9,20,leather,.84);
 small(333,153,0,24,2,18,chrome,.62);
 small(332,150,0,21,2,16,coal);
 small(336,145,0,5,8,4,chrome,.9);
 small(338,139,0,6,5,5,coal,1.7);
 // The rear bench is carried by a full-width plinth.
 pad(500,191,0,48,16,99,coal,.98);
 pad(467,187,0,9,10,99,leather,.66);
 // Dash, brushed strip, instrument binnacle and driver-only steering wheel.
 pad(287,125,0,27,22,111,coal,1.16);
 pad(282,161,0,16,43,106,coal,.66);
 shell(2,2,(u,v)=>trim([272+28*u,141+63*v,0],coal,.41));
 pad(312,142,0,20,18,10,coal,.89);
 pad(308,121,0,5,2,108,chrome,.47);
 pad(311,124,0,3,.65,107,light,.78);
 pad(298,106,59,16,9,30,coal,.91);
 pad(315,126,59,13,8,9,coal);
 shell(36,8,(u,v)=>{
  const a=u*2*PI,b=v*2*PI,r=23+2.5*cos(b);
  return trim([328-6*cos(a)+2.6*sin(b),124+r*cos(a),59+r*sin(a)],coal,1.18-.68*cos(a)+.34*sin(b))
 });
 small(330,124,59,6,9,10,coal,1.7);
 small(328,125,59,2.5,3,22,chrome,.64);
 pad(331,135,59,1.6,12,3,chrome,.65,-3,10,6);
 for(const s of [-1,1]){
  // B-post, weatherstrips, sill and seat belt.
  shell(5,14,(u,v)=>{
   const y=49+161*v,x=B(y)+(2*u-1)*7;
   const z=y<104?windowZ(x,y):wide(x,y);
   return trim([x,y,(z-6)*s],coal,.48+.51*sin(PI*u))
  });
  shell(1,10,(u,v)=>trim([B(84+103*v)-4+6*u,84+103*v,(111-8*v)*s],coal,1.24));
  shell(4,4,(u,v)=>trim([273+239*u,209-6*v,(124-27*v)*s],coal,.54+.45*sin(v*PI)));
  small(354,208,s*118,54,1,4,chrome,1.24);
  small(473,208,s*118,32,1,4,chrome,1.12);
  // Front tracks and adjustment switches.
  pad(364,189,s*62,42,12,40,coal,1.2);
  small(349,188,s*103,9,2.6,1.6,chrome,.94);
  pad(365,186,s*103,2,5,1.5,chrome,.87,2,8,6);
  small(378,188,s*103,3,3,1.5,chrome,.74);
  small(348,187,s*104,7,.8,1.1,chrome,1.4);
  small(377,188,s*104,1.8,1.8,1.3,coal,1.2);
  // Inboard belt latch and release tab.
  small(392,163,s*22,3,7,3,coal,1.25);
  small(392,156,s*22,3,1,2.7,leather,1.9);
  for(const rear of [false,true]){
   const z=(rear?59:62)*s,base=rear?528:388,lean=rear?13:9;
   // Only the lateral position is mirrored. Both rows recline rearwards.
   const back=base+lean,top=base+2*lean;
   pad(base-31,171,z,40,10,38,leather,1.11,-3,20,12);
   pad(back,134,z,11,39,36,leather,.92,lean,20,14);
   pad(back-8,134,z,5,36,23,leather,.97,lean,16,10);
   for(const side of [-1,1]){
    const edge=z+side*30;
    pad(base-31,166,edge,39,9,9,leather,1.26,-1,20,14);
    pad(back-7,134,edge,11,37,9,leather,1.18,lean+2,20,24);
    // Welt around the bolsters and paired head restraint rods.
    shell(1,24,(u,v)=>{
     const h=rounded(cos(PI*v)),r=rounded(sin(PI*v));
     return trim([back-7-(lean+2)*h+u-.5,134+37*h,edge+side*(9*r+.18)],piping,.64-.29*h)
    });
    shell(14,1,(u,v)=>trim([base-31+36*(2*u-1),165+v,edge+side*(9*max(0,1-(1.84*u-.92)**4)**.25+.1)],piping,.67));
    small(top,96,z+side*12,1.2,6,1.2,chrome,.87)
   }
   pad(top,81+(rear?5:0),z,10,13-(rear?3:0),22,leather,1.08,1,24,18);
   shell(1,18,(u,v)=>{
    const h=rounded(cos(PI*v)),r=rounded(sin(PI*v));
    return trim([top-h+u-.5,81+(rear?5:0)+(rear?10:13)*h,z+s*(22*r+.14)],leather,.52)
   });
   if(!rear)pad(386,166,s*91,4,7,8,coal,.65,0,8,6);
   if(!rear)pad(back+8,137,z,5,36,33,coal,1.1,lean,14,10);
  }
 }
 pad(499,171,0,38,12,25,leather,.82);
 pad(541,135,0,11,38,25,leather,.87,13);
 small(552,91,0,8,10,17,leather,.92)
}

function cabin(s){
 const g=s>0?2:4;
 const pick=s>0?2:8;
 // Fixed pillars, roof rails and rocker are separate from the four leaves.
 const glass=(x,h)=>mix(roof(x),ht(x),h);
 const seam=(j,t)=>j===0?curve(t,[0,340,.32,320,.65,304,1,286]):j===1?mix(443,433,t):curve(t,[0,521,.35,548,.72,574,1,577]);
 const rail=(x)=>min(ht(x),roof(x)+4.1);
 function glassPoint(x,y){
  const shift=shoulder(x)*(1-smooth((y-roof(x))/max(1,ht(x)-roof(x))));
  return [x,y,windowZ(x,y)*s,x,341+y+1.85-shift]
 }
 // Window bands follow the same roof curve as the front and rear glazing.
 surface(82,1,0,0,(u,v)=>{
  const x=mix(266,633,u);
  return glassPoint(x,mix(roof(x),rail(x),v))
 });
 for(let j=-1;j<=2;j++){
  const moving=j===0||j===1,group=moving?g+j:0,id=moving?pick+(j===1&&s>0?5:j):0;
  function band(u,v){
   const x=mix(j===-1?266:seam(j,v),j===2?633:seam(j+1,v),u);
   const y=mix(rail(x),ht(x),v);
   return glassPoint(x,y)
  }
  surface(28,10,id,group,band);
  if(moving){
   surface(24,7,id,group,(u,v)=>{const q=band(u,v);q[2]-=s*2;return [...q,.71]},true);
   for(const a of [0,1])surface(10,1,id,group,(u,v)=>{const p=band(a,u);p[2]-=2*s*v;return shade(p.slice(0,3),.95)},true);
   surface(20,1,id,group,(u,v)=>{const p=band(u,0);p[2]-=2*s*v;return shade(p.slice(0,3),1.2)},true)
  }
 }
 for(const [lo,hi] of [[72,132],[132,266],[266,286],[577,591],[591,633],[633,662],[662,704]]){
  const special=lo===72||hi===704;
  surface(Math.ceil((hi-lo)/2),16,lo===72?1:hi===704?3:0,0,(u,v)=>{
   let x=mix(lo,hi,u);
   // Ends of the two fixed fenders follow the door seams to the sill.
   let y=mix(ht(x),bottom(x),v);
   if(lo===266){
    x=mix(266,A(y),u)
   }else if(lo===577){
    y=mix(ht(x),145,v);x=mix(C(y),hi,u)
   }
   return [x,y,wide(x,y)*s,special?x+760:x,341+y+(1-v)*.7]
  })
 }
 // The rear wheel aperture overlaps the rear door line. Fill the stationary
 // quarter-panel continuously down to the arch, without drawing over the tyre.
 for(let j=0;j<2;j++){
  const id=j===0?pick:s>0?7:9,group=g+j;
  function face(u,v,depth=0){
   const x0=mix(j?433:286,j?577:433,u),y=mix(ht(x0),209,v);
   const x=mix(j?B(y):A(y),j?C(y):B(y),u);
   return [x,y,(wide(x,y)-depth)*s,x,341+y]
  }
  surface(28,14,id,group,(u,v)=>face(u,v));
  surface(18,10,id,group,(u,v)=>{
   const p=face(u,v,8);return [...p.slice(0,3),10+615*u,2955+610*v,.92]
  },true);
  for(const fixed of [0,1])for(const axis of [0,1])surface(15,1,id,group,(u,v)=>{
   const p=axis?face(u,fixed,v*8):face(fixed,u,v*8);
   return [...p.slice(0,3),192+v*28,472,axis?.62:.91]
  },true);
  // Jambs connect the outer door openings to the solid cabin.
  function recess(u,v){
   const low=face(u,0),high=bandAt(j,u);
   const p=v<.41?mix(high[0],low[0],v/.41):face(u,(v-.41)/.59)[0];
   const y=v<.41?mix(high[1],low[1],v/.41):face(u,(v-.41)/.59)[1];
   return [p,y,(v<.41?windowZ(p,y):wide(p,y))*s]
  }
  function bandAt(j,u){const x=mix(seam(j,0),seam(j+1,0),u);return [x,rail(x)]}
  for(const a of [0,1])surface(17,1,0,0,(u,v)=>{
   const p=recess(a,u);p[2]-=s*(1+v*27);return [...p,528+v*7,454,.78]
  },true);
 }
 surface(50,2,0,0,(u,v)=>{const x=mix(272,512,u),y=mix(209,sill(x),v);return [x,y,wide(x,y)*s,x,341+y]});
 // Rounded housing and mounting foot share the door hinge.
 const round=x=>Math.sign(x)*abs(x)**.68;
 for(const glass of [false,true])surface(glass?12:32,12,pick,g,(u,v)=>{
  const a=(glass?mix(-.22,.22,u):mix(.22,1.78,u))*PI;
  const dx=round(cos(a))*round(sin(PI*v)),dz=round(sin(a))*round(sin(PI*v));
  const x=318+13*dx+2.5*dz,y=95+8*round(cos(PI*v))-1.65*dz;
  const z=135.4+15.29*dz;
  if(glass)return [x,y,s*z,1005-15*dz,780+(y-95),.84];
  return [x,y,s*z,233+13*cos(a+.58),93+(y-95)*.99,.83+.11*dz-.10*dx]
 });
 surface(6,8,pick,g,(u,v)=>shade([313+u*6+6*cos(2*PI*v),102-6*u+3*sin(2*PI*v),s*(114+17*u)],.82));
}

// Both panes and the roof share one crowned section. Keeping the transverse
// rails almost straight in plan prevents the sloping pillars pulling down
// the middle of the top glass line. t is -1 to +1 across the car.
export function roofPoint(k,u,t){
 const edge=t*t;
 const front=370,back=518;
 const station=k===0?mix(266,front,u):k===1?mix(front,back,u):mix(back,633,u);
 const shift=k===0?-12*u:k===1?mix(-12,11,u):11*(1-u);
 const x=station+shift*(1-edge);
 const bow=k===1?4.7:k===0?mix(10,4.7,u):mix(4.7,8,u);
 const curveWeight=k===1?1:k===0?u:1-u;
 const y=roof(station)-(1-edge)*(bow+shoulder(station))-curveWeight*1.15*(edge-edge**7);
 return [x,y,t*crown(station)]
}
function glasshouse(){
 for(const k of [0,1,2]){
  surface(36,40,0,0,(u,v)=>{
   const t=2*v-1;
   const tx=k===0?385+t*mix(119,72,u):k===1?1405+t*101:1154+t*mix(72,110,u);
   const ty=k===0?mix(99,44+6*t*t,u):k===1?1230+185*u:mix(726+6*t*t,772,u);
   return [...roofPoint(k,u,t),tx,ty,k===1?.81:k===0?1-.15*u:.9]
  })
  for(const side of [-1,1])surface(48,6,0,0,(u,v)=>{
   const r=k===1?.071:.076+.09*(k===0?u:1-u)**17;
   const t=side*(1-r*v),[x,y,z]=roofPoint(k,u,t);
   return [x,y-.07-.08*sin(v*PI),z,1405+t*98,1260+((u+k)/3)*130,.78+.18*sin(v*PI)]
  });
 }
 // Fine curved trim at the glass boundary, following the actual metal.
 for(const rear of [false,true])surface(56,6,0,0,(u,v)=>{
  const t=(2*u-1)*.863,[x,y,z]=roofPoint(1,rear?1-.043*v:.043*v,t);
  return [x,y-.14,z,1405+t*30,1295,(.48+.78*sin(PI*v))*(1-.35*t*t)]
 });
}
function covers(rear){
 const x0=rear?704:72,end=rear?633:266,group=rear?6:1,id=rear?3:6,content=rear?12:10;
 const lip=rear?.715:.78,cut=rear?.42:0;
 function deck(u,t){
  const x=mix(x0,end,u),h=ht(x),r=abs(t);
  const y=h-(1-t*t)*(rear?mix(9,8,u):mix(12,10,u))-(rear?0:1.75)*exp(-(((r-.64)*13)**2))*sin(u*PI);
  const z=t*wide(x,h);
  const tx=rear?1405+t*101:385+t*mix(124,136,u);
  const ty=rear?1230+185*u:curve(u,[0,139,.054,131,.22,123,.39,119,.82,107,1,103]);
  return [x+(rear?14:-14)*(1-t**4)*(1-u),y,z,tx,ty,rear?.82:.99]
 }
 const lidT=(u,v)=>(v*2-1)*mix(lip,rear?.69:.839,u);
 function shell(u,v){return deck(u,lidT(u,v))}
 surface(30,32,id,group,shell);
 // Under-lid liners have independent UVs, rather than a mirror of the paint.
 surface(16,20,id,group,(u,v)=>{
  const [x,y,z]=shell(u,v);
  return [x,y+2.8,z,960+(v-.5)*(585-169*(1-smooth(u*3))),2304+mix(56,550,u),rear?.37:.86]
 },true);
 for(const a of [0,1]){
  for(const axis of [0,1])surface(18,1,id,group,(u,v)=>{
   const [x,y,z]=axis?shell(u,a):shell(a,u);
   return [x,y+2.8*v,z,252+v*4,473,.74]
  },true);
  surface(28,8,0,0,(u,v)=>deck(u,mix(lidT(u,a),a*2-1,v)));
  // Recessed rolled lip, joining the fenders down to the depth of the opening.
  if(rear){
   surface(25,3,0,0,(u,v)=>{
    const [x,y,z]=shell(u,a);
    return [x,y+.25+v*23,z,1405+u*50,1305+v*45,.42]
   },true);
   surface(10,2,3,6,(u,v)=>{
    const sign=a?1:-1;
    return [633+u*24,96+1.4*Math.sin(u*PI)+v*4,sign*71,1420,1270,.81]
   },true)
  }
  // Retain inner fenders and radiator surround as the lid rises.
  surface(22,3,content,0,(u,v)=>{
   const [x,y,z]=shell(u,a);return [x,y+1+(rear?9:14)*v,z,238+v*6,483,.59]
  },true);
  surface(1,12,0,0,(u,v)=>{
   const t=mix(a?1:-1,0,v);
   const [x,y,z]=deck(1,t);return [x,y+1,z*mix(.85,1,u),305,64,.6]
  });
 }
 if(!rear){
  // Recessed engine bay with raised centre cover, side towers and scuttle.
  surface(20,26,10,0,(u,v)=>{
   const [x,y,z]=shell(u,v);
   const bump=6*exp(-(((u-.62)*3)**4+((v-.50)*3.3)**4));
   return [x,y+10-bump,z,v*625+7,2304+628-620*u,.94]
  },true);
  surface(24,1,0,0,(u,v)=>{let [x,y,z]=shell(1,u);return shade([x,y+22*v,z],.87)},true);
  surface(44,21,1,0,(u,v)=>fascia(false,u*2-1,v))
 }else{
  // Upper centre of the tail (plate and inner lamps) is part of the boot lid.
  function fold(u,v){return fascia(true,(2*u-1)*lip,cut*v)}
  surface(28,9,3,6,fold);
  surface(24,6,3,6,(u,v)=>{
   const [x,y,z]=fold(u,v);return [x-3,y,z,755+u*398,2400+v*400,.33]
  },true);
  for(const a of [0,1]){
   surface(8,22,3,0,(u,v)=>fascia(true,(2*a-1)*mix(lip,1,u),v));
   surface(12,1,3,6,(u,v)=>{const [x,y,z]=fold(a,u);return shade([x-v*3,y,z],1.1)},true)
  }
  surface(28,1,3,6,(u,v)=>{const [x,y,z]=fold(u,1);return shade([x-v*3,y,z])},true);
  surface(28,12,3,0,(u,v)=>fascia(true,(u*2-1)*lip,mix(cut,1,v)));
  // Cargo bay with a floor, deep back wall and two side returns.
  surface(26,10,12,0,(u,v)=>[632+v*4,90+v*68,(u*2-1)*91,1270-u*620,2950+v*350,.94],true);
  surface(24,9,12,0,(u,v)=>{
   const [x,y,z]=fold(u,1);return [mix(635,x,v),mix(155,y+1,v),mix((2*u-1)*91,z,v),1272-u*629,3301+v*268,1.15]
  },true);
  for(const a of [0,1])surface(10,6,12,0,(u,v)=>{
   const [x,y,z]=fold(a,v);return [mix(633,x,u),mix(99+v*62,y,u),mix((2*a-1)*90,z,u),a?690+u*15:1205-u*20,3000+v*370,.7]
  },true);
 }
}
export function build(){
 if(mesh.length)return;
 for(const s of [-1,1]){
  wheel(174,s);wheel(591,s);cabin(s);
  surface(14,23,0,0,(u,v)=>{
   const y=145+v*64,w=591-sqrt(max(0,56**2-min(56,abs(y-201))**2));
   const x=mix(C(y),w,u);
   return [x,y,wide(x,y)*s,x,341+y]
  });
  surface(8,3,0,0,(u,v)=>{const x=mix(512,535,u),y=mix(209,sill(x),v);return [x,y,wide(x,y)*s,x,341+y]});
 }
 glasshouse();covers(false);covers(true);
 surface(6,2,0,0,(u,v)=>shade([mix(67,706,u),216,(2*v-1)*96],.26));
 // Fixed floor, seat bulkheads and inner wheel wells seal the hollow shell.
 for(const x of [268,625])surface(2,2,0,0,(u,v)=>shade([x,mix(110,213,v),mix(-113,113,u)],.62));
 interior();
 mesh.sort((a,b)=>a.group-b.group||Number(a.inner)-Number(b.inner));
}
