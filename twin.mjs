import {mesh,build,soften,joints,closed,Wtex,Htex} from './coach.mjs?v=9';
const {min,max,abs,sin,cos}=Math;
let pixels,zbuffer,parts,atlas;
const prepare=t=>{atlas=t;soften(t)};
export function draw(tex,W,H,yaw,zoom=1,xpan=0,ypan=0,state=closed){
 if(!mesh.length)build();if(atlas!==tex)prepare(tex);
 if(!zbuffer||zbuffer.length!==W*H){
 zbuffer=new Float32Array(W*H);pixels=new Uint8ClampedArray(W*H*4);parts=new Uint8Array(W*H)
 }
 zbuffer.fill(-1e3);pixels.fill(0);parts.fill(0);
 let ca=cos(yaw),sa=sin(yaw),scale=min(W/802,H/405)*zoom;
 function pin(x,y,z){
  x-=388;y=145-y;
  const d=z*ca-x*sa,p=scale*3530/(3530-d);
  return [W*(.5+xpan)+(x*ca+z*sa)*p,H*(.5+ypan)-(y-.098*d)*p]
 }
 const matrices=joints(state);
 const open=state.some(x=>x>0);
 for(const {pick,verts,projected:P,tri,group,inner} of mesh){
 if(inner&&!open)continue;
 const M=matrices[group];
 for(let j=0;j<verts.length;j+=6){
 const X=verts[j],Y=verts[j+1],Z=verts[j+2];
 const x=X*M[0]+Y*M[4]+Z*M[8]+M[12],y=X*M[1]+Y*M[5]+M[13],z=X*M[2]+Z*M[10]+M[14],d=z*ca-x*sa,p=scale*3530/(3530-d);
 P[j]=W*(.5+xpan)+(x*ca+z*sa)*p;P[j+1]=H*(.5+ypan)-(y-.098*d)*p;P[j+2]=d;P[j+3]=verts[j+3];P[j+4]=verts[j+4];P[j+5]=verts[j+5];
 }
 for(let i=0;i<tri.length;i+=3){
 const a=tri[i]*6,b=tri[i+1]*6,c=tri[i+2]*6,x=P[a],y=P[a+1],ax=P[b]-x,ay=P[b+1]-y,bx=P[c]-x,by=P[c+1]-y,D=ax*by-ay*bx;
 if(abs(D)<.001)continue;
 let x1=max(0,Math.ceil(x+min(0,ax,bx))),x2=min(W-1,x+max(0,ax,bx)|0),y1=max(0,Math.ceil(y+min(0,ay,by))),y2=min(H-1,y+max(0,ay,by)|0);
 let du=by/D,dv=-ay/D,A=P[a+2],B=P[b+2]-A,C=P[c+2]-A,tx=P[a+3],ux=P[b+3]-tx,vx=P[c+3]-tx,ty=P[a+4],uy=P[b+4]-ty,vy=P[c+4]-ty,f=P[a+5];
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
 pixels[4*k+n]=(p+(q-p)*ry)*f;
 }
 pixels[4*k+3]=255;
 }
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
 uniform vec2 angle,scale,offset;
 varying vec3 v;
 void main(){
 vec3 vertex=(joint*vec4(pos,1.)).xyz;
 float depth=vertex.z*angle.x-vertex.x*angle.y;
 float w=1.0-depth/3530.;
 vec2 q=vec2(vertex.x*angle.x+vertex.z*angle.y, vertex.y-.098*depth);
 gl_Position=vec4(q*scale+offset*w,-depth/700.,w);
 v=vec3((uvl.xy+.5)/vec2(1536.,3584.),uvl.z);
 }`);
 use(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec3 v;
 uniform sampler2D studio;
 void main(){gl_FragColor=vec4(texture2D(studio,v.xy).rgb*v.z,1.);}`);
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('3D');
 gl.useProgram(p);
 const vertices=[],indices=[],batches=[];
 for(const {verts,tri,group,inner} of mesh){
 const last=batches.at(-1);
 if(last&&last.group===group&&last.inner===inner)last.count+=tri.length;
 else batches.push({group,inner,offset:indices.length*2,count:tri.length});
 let shift=vertices.length/6;vertices.push(...verts);for(let id of tri)indices.push(id+shift)}
 if(vertices.length/6>=65536)throw Error('Index size limit');
 const joint=gl.getUniformLocation(p,'joint');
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
 const [angle,scale,offset]=['angle','scale','offset'].map(n=>gl.getUniformLocation(p,n));
 gl.enable(gl.DEPTH_TEST);
 return {paint(W,H,yaw,zoom,x,y,state=closed){
  gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const factor=2*min(W/802,H/405)*zoom;
  gl.uniform2f(angle,cos(yaw),sin(yaw));gl.uniform2f(scale,factor/W,factor/H);
  gl.uniform2f(offset,2*x,-2*y);
  const matrices=joints(state),open=state.some(x=>x>0);
  for(const b of batches){
   if(b.inner&&!open)continue;
   gl.uniformMatrix4fv(joint,false,matrices[b.group]);
   gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,b.offset)
  }
 },destroy(){
  gl.deleteBuffer(buffer);gl.deleteBuffer(index);gl.deleteTexture(texture);gl.deleteProgram(p);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
 }};
}
