import {mesh,build,soften,joints,closed,Wtex,Htex,vehiclePoint,halfHeight} from './coach.mjs?v=11';
const {min,max,abs,sin,cos}=Math;
// Pitch follows the already eased hinge fraction. Yaw, scale and pan stay
// under user control, with the same orthonormal view for rendering and taps.
const lens=3650;
export const cameraPitch=(hood=0)=>(5+9*hood)*Math.PI/180;
// Keep the far lip of the raised lid inside the safe frame as it rotates.
// This is a vertical lens shift only, independent of user pan and zoom.
export const frameY=(yaw,hood,pan=0)=>pan+hood*(.026-.024*sin(yaw));
const fit=(W,H,zoom)=>min(W/772,H/405)*zoom;
// Apparent half-span for the hangar's two vertical amber strips.
const span=(ca,sa)=>338*abs(ca)+125*abs(sa);
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function project(W,H,ca,sa,level,tilt,scale,xpan,ypan,x,y,z){
 const side=z*ca-x*sa,d=side*level+y*tilt,p=scale*lens/(lens-d);
 return [W*(.5+xpan)+(x*ca+z*sa)*p,H*(.5+ypan)-(y*level-tilt*side)*p]
}
// Four independent contact patches in model space, using the same camera as
// the body. Their distance from the viewer changes with each turn.
const contacts=[174,591].flatMap(x=>[-110,110].map(z=>vehiclePoint(x,255,z)));
export function floorPoints(W,H,yaw,zoom=1,x=0,y=0,pitch=cameraPitch()){
 const level=cos(pitch),tilt=sin(pitch);
 const ca=cos(yaw),sa=sin(yaw),scale=fit(W,H,zoom);
 return contacts.map(p=>project(W,H,ca,sa,level,tilt,scale,x,y,...p));
}
let pixels,zbuffer,parts,atlas;
const prepare=t=>{atlas=t;soften(t)};
export function draw(tex,W,H,yaw,zoom=1,xpan=0,ypan=0,state=closed,polished=false,pitch=cameraPitch()){
 const level=cos(pitch),tilt=sin(pitch);
 if(!mesh.length)build();if(atlas!==tex)prepare(tex);
 if(!zbuffer||zbuffer.length!==W*H){
 zbuffer=new Float32Array(W*H);pixels=new Uint8ClampedArray(W*H*4);parts=new Uint8Array(W*H)
 }
 zbuffer.fill(-1e3);pixels.fill(0);parts.fill(0);
 let ca=cos(yaw),sa=sin(yaw),scale=fit(W,H,zoom);
 function pin(x,y,z){
  return project(W,H,ca,sa,level,tilt,scale,xpan,ypan,...vehiclePoint(x,y,z))
 }
 const matrices=joints(state);
 const open=state.some(x=>x>0),doors=state[1]||state[2]||state[3]||state[4];
 for(const {pick,verts,projected:P,tri,group,inner} of mesh){
 if(inner&&(!open||(!doors&&pick===11)))continue;
 const M=matrices[group];
 for(let j=0;j<verts.length;j+=6){
 const X=verts[j],Y=verts[j+1],Z=verts[j+2];
 const x=X*M[0]+Y*M[4]+Z*M[8]+M[12],y=X*M[1]+Y*M[5]+M[13],z=X*M[2]+Z*M[10]+M[14];
 const side=z*ca-x*sa,d=side*level+y*tilt,p=scale*lens/(lens-d);
 P[j]=W*(.5+xpan)+(x*ca+z*sa)*p;P[j+1]=H*(.5+ypan)-(y*level-tilt*side)*p;P[j+2]=d;P[j+3]=verts[j+3];P[j+4]=verts[j+4];P[j+5]=verts[j+5];
 }
 for(let i=0;i<tri.length;i+=3){
 const a=tri[i]*6,b=tri[i+1]*6,c=tri[i+2]*6,x=P[a],y=P[a+1],ax=P[b]-x,ay=P[b+1]-y,bx=P[c]-x,by=P[c+1]-y,D=ax*by-ay*bx;
 if(abs(D)<.001)continue;
 let x1=max(0,Math.ceil(x+min(0,ax,bx))),x2=min(W-1,x+max(0,ax,bx)|0),y1=max(0,Math.ceil(y+min(0,ay,by))),y2=min(H-1,y+max(0,ay,by)|0);
 let du=by/D,dv=-ay/D,A=P[a+2],B=P[b+2]-A,C=P[c+2]-A,tx=P[a+3],ux=P[b+3]-tx,vx=P[c+3]-tx,ty=P[a+4],uy=P[b+4]-ty,vy=P[c+4]-ty,f=P[a+5],fu=P[b+5]-f,fv=P[c+5]-f;
 for(let dy=y1;dy<=y2;dy++){
 let u=((x1-x)*by-(dy-y)*bx)/D,v=((dy-y)*ax-(x1-x)*ay)/D;
 for(let dx=x1,k=dy*W+x1;dx<=x2;dx++,k++,u+=du,v+=dv){
 if(u<-.0004||v<-.0004||u+v>1.0004)continue;
 let z=A+B*u+C*v;if(z<=zbuffer[k])continue;
 let px=tx+ux*u+vx*v,py=ty+uy*u+vy*v,idx=((px|0)+(py|0)*1536)*4;
 zbuffer[k]=z;parts[k]=pick;
 const rx=px-(px|0),ry=py-(py|0);
 for(let n=0;n<3;n++,idx++){
 let p=tex[idx]+(tex[idx+4]-tex[idx])*rx,q=tex[idx+6144]+(tex[idx+6148]-tex[idx+6144])*rx;
 pixels[4*k+n]=(p+(q-p)*ry)*(f+fu*u+fv*v);
 }
 pixels[4*k+3]=255;
 }
 }
 }
 }
 // Light the finished surface once, reconstructing its position from depth.
 // This keeps the sky tint and door reflections continuous across UV seams.
 if(polished){
  const cx=W*(.5+xpan),cy=H*(.5+ypan),invs=1/scale,iw=1/span(ca,sa);
  for(let row=0;row<H;row++){
   for(let k=row*W,end=k+W;k<end;k++){
    const depth=zbuffer[k];if(depth<=-1e3)continue;
    const unit=(1-depth/lens)*invs;
    const y=(cy-row)*unit*level+tilt*depth;
    const edge=abs((k-row*W-cx)*unit)*iw;
    const l=k*4,shine=.12+min(1,pixels[l+1]/105)*.88;
    const strip=max(0,1-abs(edge-.924)*20);
    // Warm hangar strips catch the shoulders, leaving the sky cool.
    const line=max(0,1-abs(y-11+7*edge)*.16);
    const spec=ease((pixels[l+1]-43)/123);
    const gold=(.37+.63*edge)*spec*(.7+.92*line*line);
    const warm=(.72*ease((edge-.53)*2.11)+.6*strip*strip)*ease((y+87)/72)*shine;
    const sky=ease((y-12)/90)*(.51+.49*shine);
    pixels[l]+=77*warm+40*gold+3*sky;
    pixels[l+1]+=45*warm+19*gold+12*sky;
    pixels[l+2]+=10*warm-12*gold+26*sky;
   }
  }
 }
 // The software fallback uses the depth of each visible pixel to locate
 // its reflection. This pass never changes which parts receive a tap.
 if(polished){
  const center=H*(.5+ypan);
  for(let row=H-1;row>=max(0,Math.floor(center-scale*12));row--){
   for(let k=row*W;k<(row+1)*W;k++){
    const d=zbuffer[k];if(d<=-1e3)continue;
    const floor=center+(halfHeight+d*tilt)*scale/(level*(1-d/lens));
    const delta=Math.round(2*(floor-row));
    if(delta<1||row+delta>=H)continue;
    const dest=(k+delta*W)*4;
    if(pixels[dest+3])continue;
    const fade=max(0,1-delta/(190*scale));
    pixels[dest]=pixels[4*k];pixels[dest+1]=pixels[4*k+1];pixels[dest+2]=pixels[4*k+2];
    pixels[dest+3]=Math.round(92*fade*fade);
   }
  }
 }
 return {pixels,parts,pin}
}

// The hardware path and software path share all surfaces, geometry, camera and UVs.
// Compose the static mesh once. Dragging updates the camera and joint matrices.
export function hardware(canvas,tex){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
 if(!gl)return null;
 if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<Htex)throw Error('Texture size limit');
 if(!mesh.length)build(); if(atlas!==tex)prepare(tex);
 const p=gl.createProgram();
 const use=(type,code)=>{
  const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(p,shader);gl.deleteShader(shader)
 };
 use(gl.VERTEX_SHADER,`attribute vec3 pos,uvl;
 uniform mat4 joint;
 uniform vec2 angle,elevation,scale,offset;
 uniform float reflected;
 varying vec4 v;
 varying vec2 source;
 void main(){
 vec3 vertex=(joint*vec4(pos,1.)).xyz;
 source=vec2((vertex.x*angle.x+vertex.z*angle.y)/dot(abs(angle),vec2(338.,125.)), vertex.y);
 float clearance=vertex.y+${halfHeight};
 vertex.y-=2.*reflected*clearance;
 float side=vertex.z*angle.x-vertex.x*angle.y;
 float depth=side*elevation.x+vertex.y*elevation.y;
 float w=1.0-depth/${lens.toFixed(1)};
 vec2 q=vec2(vertex.x*angle.x+vertex.z*angle.y, vertex.y*elevation.x-side*elevation.y);
 gl_Position=vec4(q*scale+offset*w,-depth/700.,w);
 v=vec4((uvl.xy+.5)/vec2(1536.,3584.),uvl.z,mix(1.,.34*(1.-smoothstep(0.,94.,clearance)),reflected));
 }`);
 use(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec4 v;
 varying vec2 source;
 uniform sampler2D studio;
 void main(){
  vec3 paint=texture2D(studio,v.xy).rgb*v.z;
  float shine=.12+.88*min(1.,paint.g*255./105.);
  float edge=abs(source.x);
  float strip=max(0.,1.-abs(edge-.924)*20.);
  float line=max(0.,1.-abs(source.y-11.+7.*edge)*.16);
  float spec=smoothstep(43.,166.,paint.g*255.);
  float gold=(.37+.63*edge)*spec*(.7+.92*line*line);
  float warm=(.72*smoothstep(.53,1.004,edge)+.6*strip*strip)*smoothstep(-87.,-15.,source.y)*shine;
  float sky=smoothstep(12.,102.,source.y)*(.51+.49*shine);
  gl_FragColor=vec4(paint+(vec3(77.,45.,10.)*warm+vec3(40.,19.,-12.)*gold+vec3(3.,12.,26.)*sky)/255.,v.w);
 }`);
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('3D');
 gl.useProgram(p);
 const vertices=[],indices=[],batches=[];
 for(const {verts,tri,group,inner,pick} of mesh){
 const cabin=pick===11;
 const last=batches.at(-1);
 if(last&&last.group===group&&last.inner===inner&&last.cabin===cabin)last.count+=tri.length;
 else batches.push({group,inner,cabin,offset:indices.length*2,count:tri.length});
 let shift=vertices.length/6;vertices.push(...verts);for(let id of tri)indices.push(id+shift)}
 if(vertices.length/6>=65536)throw Error('Index size limit');
 const joint=gl.getUniformLocation(p,'joint');
 const reflected=gl.getUniformLocation(p,'reflected');
 const buffer=gl.createBuffer(),index=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 for(const [name,n] of [['pos',0],['uvl',12]]){
  let k=gl.getAttribLocation(p,name); gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,n)
 }
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,Wtex,Htex,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(tex.buffer));
 const [angle,elevation,scale,offset]=['angle','elevation','scale','offset'].map(n=>gl.getUniformLocation(p,n));
 gl.enable(gl.DEPTH_TEST);
 return {paint(W,H,yaw,zoom,x,y,state=closed,pitch=cameraPitch()){
  gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const factor=2*fit(W,H,zoom);
  gl.uniform2f(elevation,cos(pitch),sin(pitch));
  gl.uniform2f(angle,cos(yaw),sin(yaw));gl.uniform2f(scale,factor/W,factor/H);
  gl.uniform2f(offset,2*x,-2*y);
  const matrices=joints(state),open=state.some(x=>x>0),doors=state[1]||state[2]||state[3]||state[4];
  // Reflect in the tyre contact plane. This extra pass is visual only and
  // never affects the 3D picking buffer or the projection of the real body.
  for(let mirror=1;mirror>=0;mirror--){
   if(mirror&&zoom>=2.5&&y>=0)continue;
   if(!mirror)gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.uniform1f(reflected,mirror);
   for(const b of batches){
    if(b.inner&&(!open||mirror||(!doors&&b.cabin)))continue;
    gl.uniformMatrix4fv(joint,false,matrices[b.group]);
    gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,b.offset)
   }
  }
 },destroy(){
  gl.deleteBuffer(buffer);gl.deleteBuffer(index);gl.deleteTexture(texture);gl.deleteProgram(p);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
 }};
}
