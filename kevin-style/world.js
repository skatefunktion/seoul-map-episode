"use strict";

function createWorld(canvas){
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,preserveDrawingBuffer:true});
  if(!gl)throw new Error("The world renderer requires WebGL 2");
  const vertex=`#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 tint;
    layout(location=2) in vec3 barycentric;
    layout(location=3) in vec3 sides;
    layout(location=4) in vec3 reveal;
    layout(location=5) in float objectId;
    uniform vec4 view;
    out vec3 color, bary, edge, world;
    out float wipe;
    flat out vec2 timeRange;
    flat out int id;
    void main(){
      float x=position.x-position.y;
      float y=(position.x+position.y)*.548-position.z;
      gl_Position=vec4(x*view.x+view.z,-y*view.y+view.w,-(position.x+position.y)/1024.,1.);
      color=tint; bary=barycentric; edge=sides; world=position;
      wipe=reveal.z; timeRange=reveal.xy; id=int(objectId);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    precision highp int;
    in vec3 color,bary,edge,world;
    in float wipe;
    flat in vec2 timeRange;
    flat in int id;
    uniform float frame;
    uniform bool pick;
    layout(location=0) out vec4 pixel;
    layout(location=1) out vec4 surface;
    void main(){
      float t=clamp((frame-timeRange.x)/max(.001,timeRange.y-timeRange.x),0.,1.);
      vec3 d=bary/max(fwidth(bary),vec3(.00001));
      float dark=max(max(edge.x*(1.-smoothstep(.45,1.15,d.x)),
                         edge.y*(1.-smoothstep(.45,1.15,d.y))),
                         edge.z*(1.-smoothstep(.45,1.15,d.z)));
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      if(t<=0. || (t<1. && wipe>t && (dark<.15 || wipe>t+.22)))discard;
      int key=abs(id);
      if(pick)pixel=vec4(float(key&255),float((key>>8)&255),float((key>>16)&255),255.)/255.;
      else pixel=vec4(mix(color,vec3(46.,42.,36.)/255.,t<1.?dark*.86:0.),1.);
      surface=vec4(.5+.5*normal,id<0?.5:(key==47||key==3911||key>=6600&&key<7200?.8:1.));
    }`;
  const quad=`#version 300 es
    void main(){
      vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`;
  const ink=`#version 300 es
    precision highp float;
    uniform highp sampler2D paint,normals,depth;
    out vec4 pixel;
    vec2 edge(ivec2 p,ivec2 step,vec4 n,float z){
      ivec2 lo=ivec2(0),hi=textureSize(normals,0)-1;
      ivec2 next=clamp(p+step,lo,hi), prev=clamp(p-step,lo,hi);
      vec4 m=texelFetch(normals,next,0);
      bool figure=(n.a>.25&&n.a<.75)||(m.a>.25&&m.a<.75);
      bool soft=(n.a>.75&&n.a<.9)||(m.a>.75&&m.a<.9);
      if(n.a!=m.a)return figure?vec2(0.,n.a>.25&&n.a<.75?.55:.19):vec2(soft?.31:1.,0.);
      if(n.a==0.)return vec2(0.);
      float crease=smoothstep(.26,.46,length(n.rgb-m.rgb));
      float dz=(texelFetch(depth,next,0).r-z)*2048.;
      float prevDz=(z-texelFetch(depth,prev,0).r)*2048.;
      float jump=smoothstep(.80,1.8,abs(dz-prevDz)-abs(prevDz)*.52);
      return figure?vec2(0.,.38*max(crease,jump)):vec2((soft?.22:1.)*max(crease,jump),0.);
    }
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      vec4 n=texelFetch(normals,p,0);
      float z=texelFetch(depth,p,0).r;
      vec2 horizontal=max(edge(p,ivec2(1,0),n,z),edge(p,ivec2(-1,0),n,z));
      vec2 vertical=max(edge(p,ivec2(0,1),n,z),edge(p,ivec2(0,-1),n,z));
      vec2 coverage=max(horizontal,vertical);
      vec3 color=mix(texelFetch(paint,p,0).rgb,vec3(46.,42.,36.)/255.,.85*coverage.x);
      pixel=vec4(mix(color,vec3(112.,92.,80.)/255.,coverage.y),1.);
    }`;
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const link=(vs,fs)=>{
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    return program;
  };
  const program=link(vertex,fragment), outline=link(quad,ink);
  gl.useProgram(outline);
  for(const [i,uniform] of ["paint","normals","depth"].entries())gl.uniform1i(gl.getUniformLocation(outline,uniform),i);
  const setView=gl.getUniformLocation(program,"view"), setFrame=gl.getUniformLocation(program,"frame");
  const setPick=gl.getUniformLocation(program,"pick");
  const layers=Array.from({length:11},()=>gl.createBuffer());
  const pickBuffer=gl.createFramebuffer(), pickColor=gl.createTexture(), pickDepth=gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,pickBuffer);
  gl.bindTexture(gl.TEXTURE_2D,pickColor);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,canvas.width,canvas.height);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pickColor,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,pickDepth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,canvas.width,canvas.height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,pickDepth);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("Incomplete visibility buffer");
  const sceneBuffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,sceneBuffer);
  const attachment=(format,point)=>{
    const t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,canvas.width,canvas.height);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,point,gl.TEXTURE_2D,t,0);
    return t;
  };
  const textures=[attachment(gl.RGBA8,gl.COLOR_ATTACHMENT0),attachment(gl.RGBA8,gl.COLOR_ATTACHMENT1),
    attachment(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT)];
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("Incomplete outline buffer");
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  gl.disable(gl.DITHER);

  const upload=(index,mesh,dynamic=false)=>{
    gl.bindBuffer(gl.ARRAY_BUFFER,layers[index]);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.vertices),dynamic?gl.STREAM_DRAW:gl.STATIC_DRAW);
  };
  function draw(meshes,movers,n,camera,picking=false){
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER,picking?pickBuffer:sceneBuffer);
    gl.enable(gl.DEPTH_TEST);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(...(picking?[0,0,0,1]:[.949,.925,.890,1]));
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    if(!picking)gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);
    const {x,y,zoom}=camera;
    gl.uniform4f(setView,2*zoom/1280,2*zoom/720,2*x/1280-1,1-2*y/720);
    gl.uniform1f(setFrame,n);gl.uniform1i(setPick,Number(picking));
    upload(10,movers,true);
    const batch=(i,mesh)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,layers[i]);
      for(let k=0;k<6;k++){
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k,k===5?1:3,gl.FLOAT,false,64,12*k);
      }
      gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/16);
    };
    meshes.forEach(([i,m])=>batch(i,m));
    batch(10,movers);
    if(!picking){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(outline);
      textures.forEach((t,i)=>{
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,t);
      });
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  }
  return {
    upload,draw,
    countId(id,[left,top,right,bottom]){
      const x=Math.max(0,left), y=Math.max(0,top);
      const width=Math.min(canvas.width,right)-x, height=Math.min(canvas.height,bottom)-y;
      const data=new Uint8Array(width*height*4);
      gl.readPixels(x,canvas.height-y-height,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
      let count=0;
      for(let i=0;i<data.length;i+=4)
        if(data[i]+256*data[i+1]+65536*data[i+2]===id)count++;
      return count;
    },
    readColor(){
      const data=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return (x,y)=>data.subarray(4*(x+(canvas.height-1-y)*canvas.width),4*(x+(canvas.height-1-y)*canvas.width)+3);
    },
    read(){
      const data=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return (x,y)=>{
        const i=4*(x+(canvas.height-1-y)*canvas.width);
        return data[i]+256*data[i+1]+65536*data[i+2];
      };
    }
  };
}

function worldMesh(){
  return {vertices:[],triangles:[]};
}
function worldFace(mesh,points,tint,{id=1,from=-2,to=-1,outline=true,figure=false,slabWater=false}={}){
  const rgb=typeof tint==="string"?[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16)/255):tint;
  const xs=points.map(([u,v])=>u-v), left=Math.min(...xs), width=Math.max(.001,Math.max(...xs)-left);
  for(let i=1;i<points.length-1;i++){
    const outer=outline?[1,Number(i===points.length-2),Number(i===1)]:[0,0,0];
    const triangle=[points[0],points[i],points[i+1]];
    mesh.triangles.push({points:triangle,id,to,slabWater});
    triangle.forEach((p,j)=>mesh.vertices.push(...p,...rgb,Number(j===0),Number(j===1),Number(j===2),
      ...outer,from,to,(p[0]-p[1]-left)/width,figure?-id:id));
  }
}
function worldExtrude(mesh,foot,bottom,top,colors,style,hole){
  const low=foot.map(([u,v])=>[u,v,bottom]), high=foot.map(([u,v])=>[u,v,top]);
  for(const cap of hole?outsideWorldPolygon(high,hole):[high])worldFace(mesh,cap,colors[0],hole?{...style,outline:false}:style);
  worldFace(mesh,[...low].reverse(),colors[2],style);
  for(let i=0;i<foot.length;i++){
    const j=(i+1)%foot.length;
    worldFace(mesh,[low[i],low[j],high[j],high[i]],colors[1+i%2],style);
  }
}
function outsideWorldPolygon(subject,hole){
  const pieces=[];
  for(let i=0;i<hole.length&&subject.length;i++){
    const a=hole[i],b=hole[(i+1)%hole.length],inside=[],outside=[];
    subject.forEach((p,j)=>{
      const q=subject[(j+1)%subject.length],P=turn(a,b,p),Q=turn(a,b,q);
      (P>=0?inside:outside).push(p);
      if((P>=0)!==(Q>=0)){
        const edge=p.map((x,k)=>mix(x,q[k],P/(P-Q)));
        inside.push(edge);outside.push(edge);
      }
    });
    if(outside.length>=3)pieces.push(outside);
    subject=inside;
  }
  return pieces;
}
function clipWorldPolygon(subject,boundary){
  for(let i=0;i<boundary.length&&subject.length;i++){
    const a=boundary[i],b=boundary[(i+1)%boundary.length];
    const cross=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    const result=[];
    for(let j=0;j<subject.length;j++){
      const p=subject[j],q=subject[(j+1)%subject.length], P=cross(p),Q=cross(q);
      if(P>=0)result.push(p);
      if((P>=0)!==(Q>=0))result.push(p.map((x,k)=>x+(q[k]-x)*P/(P-Q)));
    }
    subject=result;
  }
  return subject;
}

const worldRect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
const worldEllipse=(w,d,n=16)=>Array.from({length:n},(_,i)=>[w*.5*Math.cos(tau*i/n),d*.5*Math.sin(tau*i/n)]);
const sun=(color,f)=>[1,3,5].map(i=>Math.min(1,parseInt(color.slice(i,i+2),16)*f/255));
const sunHex=(color,f)=>"#"+sun(color,f).map(c=>Math.round(c*255).toString(16).padStart(2,"0")).join("");
function model(mesh,transform,style){
  const face=(p,c,outline=true)=>worldFace(mesh,p.map(q=>transform(...q)),c,{...style,outline});
  const ring=(p,z)=>p.map(([u,v])=>[u,v,z]);
  const volume=(foot,lo,hi,c)=>{
    const A=ring(foot,lo),B=ring(foot,hi);
    face(A,sun(c,.76));face(B,sun(c,1.10));
    A.forEach((a,i)=>{
      const j=(i+1)%A.length;
      face([a,A[j],B[j],B[i]],sun(c,i<A.length/2?.84:1),foot.length<=8);
    });
  };
  const box=(x,y,w,d,lo,hi,c)=>volume(worldRect(w,d).map(([u,v])=>[u+x,v+y]),lo,hi,c);
  const round=(w,d,lo,hi,c,x=0,y=0,n=16)=>volume(worldEllipse(w,d,n).map(([u,v])=>[u+x,v+y]),lo,hi,c);
  const loft=(rings,colors,outline=false)=>{
    face(rings[0],colors[0]);
    for(let k=1;k<rings.length;k++){
      const A=rings[k-1],B=rings[k],c=colors[k];
      if(A[0][2]===B[0][2]){face(A.length===B.length&&Math.abs(A[0][0])>Math.abs(B[0][0])?A:B,c,outline);continue;}
      A.forEach((a,i)=>{
        const j=(i+1)%A.length;
        const light=Math.sin(tau*(i+.5)/A.length);
        face([a,A[j],B[j],B[i]],sun(c,light<-.32?.80:light>.34?1.08:.94),outline);
      });
    }
    face(rings.at(-1),colors.at(-1));
  };
  const shiftedModel=(x,y,z=0,angle=0)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    return model(mesh,(u,v,h)=>transform(u*c-v*s+x,u*s+v*c+y,h+z),style);
  };
  const tagged=id=>model(mesh,transform,{...style,id});
  const asFigure=()=>model(mesh,transform,{...style,figure:true});
  const scaledModel=k=>model(mesh,(u,v,z)=>transform(u*k,v*k,z*k),style);
  return {face,box,round,loft,shiftedModel,tagged,asFigure,scaledModel};
}
function meshSign(face,text,w,z){
  if(!text)return;
  const scale=2, raster=tile(Math.ceil(w*scale),7), ctx=raster.getContext("2d");
  ctx.font="6px Gowun";ctx.textAlign="center";ctx.textBaseline="top";
  ctx.fillText(text,raster.width/2,0,raster.width-2);
  const {data}=ctx.getImageData(0,0,raster.width,raster.height);
  for(let y=0;y<raster.height;y++){
    for(let x=0;x<raster.width;x++){
      if(data[(y*raster.width+x)*4+3]<92)continue;
      const l=x;
      while(x+1<raster.width&&data[(y*raster.width+x+1)*4+3]>=92)x++;
      face(l/scale-w/2,(x+1)/scale-w/2,z-y/scale-.51,z-y/scale,"#fcf1d9");
    }
  }
}
function tiledRoof(m,w,d,z,lift,color,hip=0){
  const n=Math.ceil(w/1.65), p=(t,v,bias=0)=>[
    w*t*.5*(.77+.23*Math.abs(v)),d*v*.5,
    z+lift*((1-Math.max(Math.abs(v),hip*Math.abs(t)**4))**1.4+.22*t**4)+bias
  ];
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const a=side*j/3,b=side*(j+1)/3;
      for(let i=0;i<n;i++){
        const l=2*i/n-1,r=l+2/n;
        const seam=l+.30/n;
        m.face([p(l,a),p(seam,a),p(seam,b),p(l,b)],j===2?"#737e8e":"#69788a",false);
        m.face([p(seam,a),p(r,a),p(r,b),p(seam,b)],sun(color,1.07-.09*j+(side<0?.09:0)),false);
        if(j===2)m.face([p(l,b),p(r,b),p(r,b,-.55),p(l,b,-.55)],i%2?"#505c67":"#323d4b",false);
      }
    }
    for(const t of [-1,1]){
      for(let j=0;j<3;j++){
        const a=p(t,side*j/3),b=p(t,side*(j+1)/3);
        m.face([a,b,[b[0],b[1],z-.40],[a[0],a[1],z-.40]],sun(color,.82),false);
      }
    }
  }
  for(let i=0;i<n;i++){
    const a=2*i/n-1,b=a+2/n;
    m.face([p(a,-.035,.21),p(b,-.035,.21),p(b,.035,.21),p(a,.035,.21)],"#c2b8a0",false);
  }
}
function timberFront(m,w,d,lo,hi){
  const bays=Math.max(3,Math.round(w/6)), cell=w/bays;
  const v=d/2, plate=(a,b,c,e,color)=>m.face([[a,v+.026,c],[b,v+.026,c],[b,v+.026,e],[a,v+.026,e]],color,false);
  for(let i=0;i<bays;i++){
    const u=-w/2+i*cell;
    plate(u+.12*cell,u+.89*cell,lo+.42,hi-.7,i%3===1?"#719084":"#506e65");
    for(const t of [.33,.58,.78])m.box(u+cell*t,v,.11,.11,lo+.49,hi-.67,"#d9c6a0");
    for(const t of [.36,.69])m.box(u+cell*.5,v,cell*.74,.12,mix(lo,hi,t),mix(lo,hi,t)+.12,"#bbac86");
    m.box(u+.3,v,.51,.48,lo,hi,"#884a3b");
    m.box(u+cell*.54,v,.52,.56,hi-.82,hi+.1,i%2?"#e5be73":"#4e9583");
  }
  m.box(0,v,w,.43,hi-.42,hi,"#478377");
}
function dancheong(m,w,d,z){
  for(const [span,side] of [[w,false],[d,true]]){
    const depth=(side?w:d)/2, p=(u,v,h)=>side?[v,u,h]:[u,v,h];
    const panel=(a,b,lo,hi,tint,bias=.022)=>m.face([
      p(a,depth+bias,lo),p(b,depth+bias,lo),p(b,depth+bias,hi),p(a,depth+bias,hi)
    ],tint,false);
    const n=Math.round(span/1.4);
    panel(-span/2,span/2,z-.77,z-.42,"#a74837");
    panel(-span/2,span/2,z-.42,z+.45,"#3c877c");
    panel(-span/2,span/2,z+.45,z+.65,"#d2a868");
    panel(-span/2,span/2,z+.65,z+1.08,"#365263");
    for(let i=0;i<n;i++){
      const u=span*((i+.5)/n-.5);
      panel(u-.22,u+.22,z-.69,z+.42,i%3===0?"#d6b167":i%3===1?"#93ba9e":"#b85942",.055);
      panel(u-.33,u+.33,z+.03,z+.18,"#e0c88a",.071);
    }
  }
}
function meshBuilding(m,w,d,h,colors,form,sign){
  const {box,face}=m;
  box(0,0,w,d,0,h,colors[0]);
  if(form==="hanok"){
    box(0,0,w,d,0,.50,"#cfc1a6");
    timberFront(m,w,d,.50,h);
    tiledRoof(m,w+1,d+1,h,d*.38,colors[2]);
    return;
  }
  if(form===0||form===1){
    const W=w/2+1,D=d/2+1,r=h+d*.38;
    face([[-W,-D,h],[W,-D,h],[W,0,r],[-W,0,r]],colors[2]);
    face([[W,0,r],[-W,0,r],[-W,D,h],[W,D,h]],colors[2]);
    for(const u of [-W,W])face([[u,-D,h],[u,D,h],[u,0,r]],colors[1]);
    for(let u=-W+1.5;u<W;u+=3)face([[u,0,r+.03],[u+.24,0,r+.03],
      [u+.24,D,h+.03],[u,D,h+.03]],sun(colors[2],1.19),false);
    box(w*.26,-d*.17,1.2,1.05,h+d*.21,h+d*.36,"#b3a08d");
  }else{
    box(0,0,w+1,d+1,h-.12,h+.7,colors[2]);
    const top=h+Math.min(4,h*.25);
    box(w*.13,-d*.09,w*.34,d*.40,h+.7,top,colors[1]);
    box(w*.13,-d*.09,w*.37,d*.43,top-.21,top+.22,colors[2]);
    for(const x of w>17?[-w*.29,-w*.10]:[-w*.29]){
      box(x,d*.20,2.8,1.85,h+.7,h+1.65,"#c9cbb8");
      box(x,d*.20,2.92,1.97,h+1.58,h+1.80,"#e0d6bd");
      for(let i=0;i<4;i++)box(x+(i-1.5)*.46,d*.20+.935,.15,.07,h+1,h+1.5,"#737b76");
    }
    if(w>18)box(-w*.22,-d*.24,.30,.30,h+.7,h+3.1,"#797366");
    if(form===7||form===9){
      for(const v of [-d*.28,d*.32]){
        box(w*.37,v,1.59,1.43,h+.7,h+1.82,"#a1a598");
        box(w*.37,v,1.81,1.66,h+1.82,h+1.98,"#6f7771");
      }
      if(form===7)for(const u of [-w*.44,w*.44])
        box(u,0,.23,d*.90,h+.7,h+1.23,"#c4b8a6");
    }else if(form===8&&w>18){
      const z=h+.89;
      face([[-w*.32,0,z],[-w*.15,0,z],[-w*.15,-d*.31,z+.75],[-w*.32,-d*.31,z+.75]],"#57707d");
      face([[-w*.29,0,z+.015],[-w*.27,0,z+.015],[-w*.27,-d*.31,z+.765],[-w*.29,-d*.31,z+.765]],"#a7bbbc",false);
    }
  }
  const facade=(span,get,isFront,balconies)=>{
    const count=Math.max(2,Math.floor(span/(form===2?4.15:5.2)));
    const rows=Math.max(1,Math.floor((h-4)/nominalStoreyHeight)), cell=span/count;
    const panel=(a,b,c,e,color,offset=.030)=>get(a,b,c,e,color,offset);
    for(let j=0;j<rows;j++){
      const z=3.55+j*(h-4)/rows;
      panel(-span*.495,span*.495,z-.35,z-.16,sunHex(colors[0],.82));
      if(form===0||form===3)panel(-span*.496,span*.496,z+.14,z+.26,sunHex(colors[0],1.18));
    }
    for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
      const x=(i-count/2+.5)*cell,z=4+row*(h-4)/rows,top=Math.min(h-.3,z+2.42);
      const wide=cell*(form===2?.38:.30);
      if(top<=z)continue;
      panel(x-wide-.06,x+wide+.06,z-.14,top+.15,isFront?"#5c6664":"#556462",.044);
      panel(x-wide+.11,x+wide-.11,z+.05,top-.06,
        (i*5+row*7)%9===1?"#ecd5a5":isFront?"#9eb9c4":"#86a5b3",.062);
      if(form===8||form===9)panel(x-wide*.51,x-wide*.42,z+.07,top-.08,"#cddcda",.085);
      else panel(x-.085,x+.085,z+.07,top-.08,"#e7e1ce",.085);
      panel(x-wide+.10,x+wide-.10,top-.48,top-.35,"#bed3d4",.085);
      panel(x-wide-.09,x+wide+.09,z-.22,z-.09,"#e5d9be",.090);
      if(balconies&&(i%2===0||count===2)){
        box(x,d*.5+.24,wide*2.15,.58,z-.13,z+.08,colors[1]);
        box(x,d*.5+.51,wide*2.14,.10,z+.64,z+.77,"#d9d4bb");
        for(const t of [-.86,0,.86])box(x+t*wide,d*.5+.51,.10,.10,z+.03,z+.64,"#d9d4bb");
      }
    }
  };
  const front=(a,b,c,e,color,o)=>face([[a,d/2+o,c],[b,d/2+o,c],[b,d/2+o,e],[a,d/2+o,e]],color,false);
  const side=(a,b,c,e,color,o)=>face([[w/2+o,a,c],[w/2+o,b,c],[w/2+o,b,e],[w/2+o,a,e]],color,false);
  facade(w,front,true,form===3||(!sign&&h>24));
  facade(d,side,false,false);
  side(-d*.46,d*.46,.23,.68,sunHex(colors[0],.76),.029);
  if(d>10)for(let i=0;i<Math.floor(d/4.6);i++){
    const y=(-.39+i*.78/Math.max(1,Math.floor(d/4.6)-1))*d;
    side(y-.94,y+.94,.73,2.65,colors[1],.052);
    side(y-.75,y+.75,.93,2.42,form%2?"#798e8c":"#8cabae",.071);
    side(y-.75,y+.75,1.52,1.66,"#e3d5b9",.089);
    if(i%2===0)side(y-.092,y+.092,.94,2.42,"#ded4bd",.092);
  }
  if(sign){
    const span=Math.min(w*.86,Math.max(7,sign.length*3));
    const cafe=/커피|찻집|아이스크림/.test(sign), market=/식당|시장|칼국수|떡집/.test(sign);
    const utility=/아파트|오피스|증권|호텔/.test(sign);
    const trim=cafe?"#40796f":market?"#9d5347":utility?colors[1]:colors[2];
    front(-span/2,span/2,3.4,6.1,trim,.12);
    front(-span/2,span/2,3.36,3.54,"#54473e",.142);
    front(-span/2,span/2,5.98,6.14,"#e3cda3",.142);
    meshSign((a,b,c,e,color)=>front(a,b,c,e,color,.16),sign,span,5.95);
    front(-span/2,span/2,.36,3.37,"#607c81",.044);
    for(let i=0;i<5;i++){
      const a=(i/5-.5)*span,b=a+span/5;
      front(a+.08,b-.08,.57,2.8,i%2?"#a6b2a6":"#acbcbc",.078);
      front(a+.15,b-.17,.72,1.02,i%3?"#c5a678":"#a9614b",.10);
      if(i===2){
        front(a+.13,b-.13,.25,3.25,"#485f62",.113);
        front(b-.38,b-.27,1.25,1.80,"#e3c78d",.124);
      }else if(cafe||market){
        front(a+.22,b-.23,1.23,1.72,i%2?"#e2c091":"#b86b51",.113);
        front(a+.31,b-.38,2.18,2.38,"#dfd6be",.113);
      }
    }
    const stripes=Math.ceil(span/1.85);
    for(let i=0;i<stripes&&!utility;i++){
      const a=(i/stripes-.5)*span,b=a+span/stripes;
      const tint=i%2&&!cafe?"#ebd7b2":trim, over=d/2+(market?1.43:.92);
      face([[a,d/2,3.49],[b,d/2,3.49],[b,over,2.84],[a,over,2.84]],tint,false);
      face([[a,over,2.84],[b,over,2.84],[b,over,2.45],[a,over,2.45]],tint,false);
    }
    if(w>=13){
      const u=span/2+.69, v=d/2+.41;
      box(u,d/2+.22,.91,.38,3.5,6.9,colors[1]);
      for(let k=0;k<3;k++)front(u-.29,u+.29,4+k*.79,4.28+k*.79,"#eee0bd",v+.02);
    }
  }
}
const foliage={
  zelkova:["#769652","#8fab62",1,.94,4,2.7],
  ginkgo:["#90a453","#adba65",.67,1.10,4,3.5],
  pine:["#4d7050","#688458",1,.82,4,1.45],
  cherry:["#b9768d","#df9eae",1.06,.77,5,2.4],
  willow:["#738e53","#97a963",1.04,.90,6,2.0],
  plane:["#649150","#86a359",1.07,.98,4,2.9]
};
function meshTree(m,species,seed,small=false){
  const rngTree=rng(seed);
  const [shade,light,w,h,lobes,spread]=foliage[species], pine=species==="pine", willow=species==="willow";
  const crownTop=species==="ginkgo"?16:14.8, phase=rngTree()*tau, variation=.93+rngTree()*.14;
  const n=small?6:12, trunk=species==="plane"?"#a2937a":pine?"#8d6550":"#8a7058";
  if(!small){
    m.face(worldEllipse(9*w,6*w,14).map(([u,v])=>[u+1.35,v+.55,-.05]),"#a7ad85",false);
  }
  const branch=(x,y,z,from,r)=>{
    const rings=worldEllipse(r,r,small?4:6).map(([a,b])=>[[a,b,from],[x+a*.35,y+b*.35,z]]);
    for(let i=0;i<rings.length;i++)m.face([rings[i][0],rings[(i+1)%rings.length][0],
      rings[(i+1)%rings.length][1],rings[i][1]],sun(trunk,i%3===0?1.12:1),false);
  };
  branch(.46,-.2,crownTop,.01,1.85);
  const lobe=(x,y,z,d,hh)=>{
    const rings=[[0,.48],[.28,.93],[.63,1],[.87,.62],[1,.11]].map(([a,r])=>
      Array.from({length:n},(_,i)=>{
        const t=tau*i/n, wobble=1+.09*Math.sin(t*3+phase);
        return [x+Math.cos(t)*d*r*wobble,y+Math.sin(t)*d*r*.85*wobble,z+hh*a];
      }));
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const a=rings[j-1],b=rings[j],k=(i+1)%n;
      const bright=Math.cos(tau*(i+.5)/n+1.85)>.16;
      const tint=j===1?sun(shade,.87*variation):j>=3&&bright?sun(light,variation):sun(shade,(bright?1.12:1)*variation);
      m.face([a[i],a[k],b[k],b[i]],tint,false);
    }
    m.face(rings.at(-1),sun(light,variation),false);
  };
  lobe(.4,0,crownTop-4,4.5*w,7.8*h);
  for(let i=0;i<(small?2:lobes);i++){
    const t=phase+i*tau/(small?2:lobes), reach=(.84+rngTree()*.31)*spread;
    const x=Math.cos(t)*reach,y=Math.sin(t)*reach;
    const z=crownTop-(pine?2.3:willow?5.8:4.3)+rngTree()*2.7+(pine?(i%2)*2.4:0);
    branch(x,y,z+1,4.1,small?.56:.98);
    lobe(x,y,z-2,(2.9+rngTree()*.8)*w,(willow?9:pine?4.5:6.7)*h);
  }
}
function terrainPoint(index,x,y){
  const {origin,extent,floor,peak,rise}=mountainTerrain[index], dem=terrainDem[index];
  const blend=1-seg(Math.max(Math.abs(x),Math.abs(y),Math.hypot(x,y)*.77),.74,1);
  const taper=blend*blend*(3-2*blend);
  const a=28*seg(x,-1,1),b=28*seg(y,-1,1),i=Math.min(27,Math.floor(a)),j=Math.min(27,Math.floor(b));
  const f=a-i,g=b-j;
  const h=mix(mix(dem[j][i],dem[j][i+1],f),mix(dem[j+1][i],dem[j+1][i+1],f),g);
  return [origin[0]+x*extent[0],origin[1]+y*extent[1],Math.max(0,h-floor)*rise/(peak-floor)*taper];
}
function mountainGeometry(index){
  const grid=Array.from({length:29},(_,j)=>Array.from({length:29},(_,i)=>terrainPoint(index,i/14-1,j/14-1)));
  const cells=[];
  for(let j=0;j<28;j++)for(let i=0;i<28;i++){
    const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
    const dx=(b[2]+c[2]-a[2]-d[2])/(2*(b[0]-a[0])),dy=(d[2]+c[2]-a[2]-b[2])/(2*(d[1]-a[1]));
    const z=(a[2]+b[2]+c[2]+d[2])/4;
    if(z>=.09)cells.push({points:[a,b,c,d],dx,dy,z});
  }
  return {grid,cells};
}
function meshMountain(m,big){
  const index=Number(big), terrain=mountainTerrain[index], offset=terrain.origin;
  const {face}=m.tagged(terrain.id), rnd=rng(big?817:916);
  const {grid,cells}=mountainGeometry(index);
  const rockAt=(x,y,z,grade)=>big&&z>(24+2.1*Math.sin(x*.28)+2.4*Math.sin(y*.32))&&(grade>.36||z>34);
  const forest=big?["#91a575","#a2b482","#b1bf90","#bdc89b"]:["#788e58","#8d9e65","#9baa74","#a9b684"];
  const stone=["#bfb2a0","#d3c7b3","#e2d7c4","#eee1ce"];
  for(const {points,dx,dy,z} of cells){
    const [a]=points;
    const rock=rockAt(a[0],a[1],z,Math.hypot(dx,dy));
    const lighting=(dx+dy*.65)/(1+Math.hypot(dx,dy));
    const band=rock?.22*Math.sin(z*.68+a[0]*.15):0;
    const tone=Math.max(0,Math.min(3,Math.round(1.55+lighting*2.9+band)));
    face(points,(rock?stone:forest)[tone],false);
  }
  const surface=(x,y,lift=0)=>{
    const a=28*seg(x,-1,1),b=28*seg(y,-1,1),i=Math.min(27,Math.floor(a)),j=Math.min(27,Math.floor(b));
    const f=a-i,g=b-j,lo=grid[j][i],hi=grid[j+1][i+1];
    const z=f>=g?lo[2]*(1-f)+grid[j][i+1][2]*(f-g)+hi[2]*g:
      lo[2]*(1-g)+grid[j+1][i][2]*(g-f)+hi[2]*f;
    return [offset[0]+x*terrain.extent[0],offset[1]+y*terrain.extent[1],z+lift];
  };
  const trail=[[-.77,.4],[-.53,.35],[-.39,.51],[-.18,.36],[-.19,.18],[-.04,.22],[.04,.05],[0,0]];
  const line=(points,width,tint)=>{
    for(let i=1;i<points.length;i++){
      const [u,v]=points[i-1],[x,y]=points[i],r=Math.hypot(x-u,y-v),a=(v-y)*width/r,b=(x-u)*width/r;
      m.face([surface(u-a,v-b,.22),surface(u+a,v+b,.22),surface(x+a,y+b,.22),surface(x-a,y-b,.22)],tint,false);
    }
  };
  if(big){
    for(let i=0;i<12;i++){
      const x=(rnd()-.5)*.9,y=(rnd()-.2)*.57;
      const length=.042+rnd()*.09;
      const points=Array.from({length:5},(_,j)=>[x+(rnd()-.5)*.022,y+j*length/4]);
      if(points.every(([u,v])=>surface(u,v)[2]>31.5))line(points,.003+rnd()*.002,i%3?"#b2a591":"#e3d4bf");
    }
  }else{
    const stations=trail.slice(1).flatMap(([a,b],i)=>Array.from({length:6},(_,j)=>
      [mix(trail[i][0],a,j/6),mix(trail[i][1],b,j/6)])).concat([trail.at(-1)]);
    line(stations,.013,"#e0cba4");
    const width=towerPlinth[0][1]*namsanTowerScale/namsanMountain.scale+1;
    m.round(width,width,terrain.rise-9,terrain.rise,"#bbaf97",...offset,24);
  }
  let count=0;
  const cols=big?13:19, rows=big?12:17;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i-(cols-1)/2+rnd()*.83-.4)/(cols/2+.3);
    const y=(j-(rows-1)/2+rnd()*.82-.4)/(rows/2+.3);
    const [u,v,z]=surface(x,y), sx=surface(x+.035,y)[2],sy=surface(x,y+.035)[2];
    if(z<2.5||rockAt(u,v,z,Math.hypot(sx-z,sy-z)/1.2)||
      !big&&(Math.hypot(u-offset[0],v-offset[1])<8||
        trail.slice(1).some((p,k)=>lineGap([x,y],trail[k],p)<.026)))continue;
    const s=(big?.20:.15)+rnd()*.12, tree=m.tagged(terrain.trees+count++);
    const treeModel={
      face:(p,c,o)=>tree.face(p.map(([a,b,h])=>[u+a*s,v+b*s,z-.25+h*s]),
        big?c.map(value=>Math.min(1,value*1.20+.07)):c,o)
    };
    const shadow=worldEllipse(2.15,1.38,7).map(([a,b])=>
      surface(x+(a+.24)/terrain.extent[0],y+(b+.26)/terrain.extent[1],.11));
    tree.face(shadow,big?"#8ea072":"#728759",false);
    meshTree(treeModel,rnd()<.68?"pine":"zelkova",Math.floor(rnd()*1e7),true);
  }
}
function meshProp(m,type,w,d,h,n,k){
  const {box,round,loft,face}=m;
  const person=(x,y,z,seed,role,angle=0)=>meshPerson(m.shiftedModel(x,y,z,angle),adultHeight/k,seed,role);
  const accent=["#b95a48","#527b8c","#e1b85e","#7f9e64"][n%4];
  const front=(a,b,c,e,color,v=d/2+.04)=>face([[a,v,c],[b,v,c],[b,v,e],[a,v,e]],color,false);
  if(type==="produce"){
    for(const [j,x] of [-w*.26,w*.25].entries()){
      const z=j*.68;
      box(x,0,w*.45,d,.05,z+.69,"#9d7950");
      box(x,0,w*.43,d*.96,z+.64,z+.84,"#c4a077");
      for(let a=0;a<3;a++)for(let b=0;b<2;b++)
        round(.52,.54,z+.83,z+1.19+.10*((a+b)%2),
          ["#c58056","#b95948","#90a55d"][(a+j)%3],x+(a-1)*.50,(b-.5)*.62,7);
    }
  }else if(type==="menu"||type==="sandwich"){
    const a=type==="menu"?d*.15:d*.42;
    for(const x of [-w*.43,w*.43]){
      box(x,-a,.14,.18,0,h,"#aa8a61");
      if(type==="sandwich")face([[x,-d*.46,0],[x,-d*.30,0],[x,a,h],[x,a+.16,h]],"#88694d");
    }
    box(0,-d*.13,w,d*.29,h*.32,h,"#a7835e");
    front(-w*.43,w*.43,h*.37,h*.95,"#43584f",d*.045);
    front(-w*.34,w*.33,h*.80,h*.88,"#eddbad",d*.068);
    for(let i=0;i<3;i++)front(-w*.34,w*(.22-i*.07),h*(.49+i*.09),h*(.51+i*.09),"#eee2c4",d*.068);
  }else if(type==="plant"){
    loft([worldEllipse(w*.68,d*.68,9).map(p=>[...p,0]),worldEllipse(w,d,9).map(p=>[...p,h*.37])],["#ad785a","#866343"],true);
    for(let i=0;i<5;i++)round(w*.54,d*.51,h*.35,h*(.71+(i%3)*.13),i%2?"#779c62":"#648553",
      Math.cos(i*tau/5)*w*.23,Math.sin(i*tau/5)*d*.22,7);
  }else if(type==="bike"||type==="scooter"){
    const scooter=type==="scooter", z=scooter?.55:.75;
    for(const x of [-w*.33,w*.33]){
      const rings=worldEllipse(z*2,z*2,12);
      for(let i=0;i<rings.length;i++){
        const [a,b]=rings[i], [c,e]=rings[(i+1)%rings.length];
        face([[x+a,.05,z+b],[x+c,.05,z+e],[x+c*.73,.05,z+e*.73],[x+a*.73,.05,z+b*.73]],"#4a4a44",false);
      }
      box(x,.035,.12,.12,z-.36,z+.41,"#b4b6a9");
    }
    box(0,0,w*.58,d*.46,z,z+(scooter?.55:.18),accent);
    box(w*.30,0,.23,d*.31,z,h*.88,"#5c645d");
    box(w*.30,0,.22,d,h*.88,h,"#4e514a");
    box(-w*.16,0,.19,.27,z,h*.70,accent);
    box(-w*.16,0,scooter?w*.46:.76,d*.64,h*.68,h*.79,"#4e4741");
  }else if(type==="vending"){
    box(0,0,w,d,0,h,"#a75048");
    front(-w*.40,w*.17,h*.32,h*.85,"#42616c");
    front(w*.21,w*.38,h*.47,h*.65,"#ddd2b9");
    front(-w*.31,w*.25,h*.16,h*.24,"#433c36");
    front(-w*.42,w*.42,h*.89,h*.95,"#eee0c1");
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const x=w*(i*.12-.32),z=h*(.37+j*.134);
      front(x,x+w*.089,z,z+h*.082,["#f1cf87","#b76959","#7f9a73","#d9dbcf"][(i+j)%4],d/2+.073);
    }
  }else if(type==="bollards"){
    for(const x of [-w*.36,0,w*.36]){
      round(.58,.55,0,h,"#686962",x,0,6);
      round(.60,.57,h*.70,h*.82,"#dbba6b",x,0,6);
    }
  }else if(type==="lamp"){
    round(1,1,0,.98,"#6b6258",0,0,8);
    round(.50,.50,0,h,"#715d51",0,0,6);box(.92,0,2.1,.46,h-.7,h-.39,"#715d51");
    box(1.55,0,1.27,.85,h-.75,h-.22,"#e8c884");
  }else if(type==="bench"||type==="dock"){
    for(const u of [-w*.34,w*.34])box(u,0,.9,d,0,h*.67,"#887361");
    for(let i=0;i<(type==="bench"?4:9);i++){
      const n=type==="bench"?4:9;
      box(0,(i/n-.5+.5/n)*d,w,d/n-.08,h*.65,h,i%2?"#caa777":"#d3b181");
    }
    if(type==="bench"){
      for(const x of [-w*.35,w*.35])box(x,-d*.38,.35,.31,h*.7,h+.84,"#846b55");
      for(const z of [h+.30,h+.64])box(0,-d*.38,w,.18,z,z+.21,"#b38a64");
      if(n%3!==1)person(-w*.24,-d*.17,0,n,"sit");
    }
  }else if(type==="mat"||type==="garden"||type==="terrace"){
    box(0,0,w,d,0,.32,type==="garden"?"#849954":accent);
    if(type==="mat")for(const v of [-.34,-.22,.23,.35])
      box(0,d*v,w*.94,.17,.32,.38,"#f3dfb6");
    if(type==="mat"){
      for(const [x,y,i,a] of [[-w*.29,-d*.19,n,-PI/3],[w*.29,-d*.22,n+3,PI/3],[0,d*.24,n+7,PI]])
        person(x,y,.39,i,"picnic",a);
      box(0,d*.16,1.77,1.20,.38,1.29,"#c2985d");
      round(1.49,1.31,.38,.53,"#f0e6ca",w*.29,d*.22,10);
      round(.60,.57,.53,.70,"#bd644c",w*.29,d*.22,8);
      round(.40,.38,.38,.93,"#94b2a0",-w*.13,d*.19,8);
    }
    for(const u of [-w*.3,0,w*.3]){
      if(type==="garden"){
        round(d*.61,d*.72,.32,h,"#96ad68",u,0,10);
        for(let i=0;i<5;i++)round(.62,.58,h,h+.24,i%2?"#e9c680":"#ce8a93",u+(i-2)*d*.09,Math.sin(i*4)*d*.18,6);
      }
      if(type==="terrace"){
        round(.48,.48,.32,h,"#8d7258",u,0,6);
        round(d*.41,d*.41,h-.28,h+.02,"#dfc49b",u,0,12);
        for(const v of [-d*.31,d*.31]){
          box(u,v,d*.15,d*.13,.32,h*.53,"#a58358");
          box(u,v+Math.sign(v)*d*.055,d*.15,.24,h*.53,h*.82,"#bd9d73");
        }
        if(u!==0&&n%2===0)person(u,-d*.31,.10,n+(u<0?1:4),"sit");
      }
    }
  }else if(type==="fountain"){
    round(w,d,0,h,"#b4a894");round(w*.83,d*.83,h,h+.10,"#a7c9e3");
    round(1.8,1.8,h,h+2.1,"#a9cde2");
    for(let i=0;i<8;i++){
      const t=i*tau/8;
      round(1.36,.32,h+.11,h+.17,"#e4ebdd",Math.cos(t)*w*.32,Math.sin(t)*d*.32,7);
    }
  }else if(type==="map"||type==="poster"||type==="stop"){
    if(type==="stop"){
      for(const u of [-w*.43,w*.43])box(u,-d*.37,.44,.57,0,h,"#6c807f");
      box(0,0,w,d,h-.64,h,accent);
      box(0,-d*.34,w*.82,.29,1.36,h-.64,"#a3bac0");
      box(0,-d*.18,w*.61,d*.28,1.7,2.06,"#c5a473");
      box(w*.40,d*.32,.32,.36,0,h*.96,"#8b9180");
      box(w*.39,d*.32,1.84,.39,h*.67,h*.93,"#e2ce79");
      for(let i=0;i<3;i++)front(w*.31,w*.46,h*.71+i*.44,h*.73+i*.44,"#4a777e",d*.32+.225);
    }else{
      box(0,0,w*.12,d*.4,0,h,"#7a7162");box(0,0,w,d,h*.45,h,accent);
      front(-w*.42,w*.42,h*.55,h*.90,"#e5dbc2");
      front(-w*.36,w*.36,h*.81,h*.88,accent,d/2+.075);
      for(let i=0;i<3;i++)front(-w*.35,w*(.31-i*.07),h*(.61+i*.048),h*(.623+i*.048),"#8e9a83",d/2+.075);
    }
  }else if(type==="tent"){
    for(const u of [-w*.45,w*.45])for(const v of [-d*.43,d*.43])box(u,v,.20,.20,0,h*.67,"#8b7a63");
    box(0,-d*.24,w*.81,d*.40,0,h*.66,accent);
    loft([worldRect(w,d).map(p=>[...p,h*.63]),worldRect(w*.16,d*.13).map(p=>[...p,h])],
      [accent,n%2?"#f2e4c6":accent],true);
    for(let i=0;i<6;i++)front(w*(i/6-.5),w*((i+1)/6-.5),h*.57,h*.65,i%2?"#eee0bf":accent);
  }else{
    if(type==="truck"){
      box(-w*.13,0,w*.72,d,.49,h,accent);
      box(w*.35,0,w*.27,d*.92,.48,h*.69,"#eee0c2");
      front(w*.25,w*.43,h*.43,h*.63,"#6f91a0",d*.47);
      front(-w*.38,w*.11,h*.39,h*.80,"#5c7069");
      front(-w*.36,w*.09,h*.44,h*.57,"#efdabb",d/2+.08);
      person(-w*.13,d*.52,0,n,"serve");
      for(const x of [-w*.31,w*.33])for(const v of [-d*.46,d*.46]){
        box(x,v,1.64,.44,.02,h*.32,"#413c35");
        box(x,v+Math.sign(v)*.24,.69,.09,.30,h*.24,"#b3a996");
      }
    }else{
      box(0,0,w*.89,d*.84,0,h*.36,"#cfad86");
      box(0,0,w*.96,d*.95,h*.35,h*.42,"#efdcb3");
      for(const u of [-w*.43,w*.43])box(u,-d*.31,.41,.41,h*.40,h*.83,"#90694c");
      for(let i=0;i<5;i++){
        const a=w*(i/5-.5),b=a+w/5,color=i%2?"#f3e3bd":accent;
        face([[a,-d/2,h],[b,-d/2,h],[b,d/2,h*.82],[a,d/2,h*.82]],color,false);
        front(a,b,h*.75,h*.82,color);
        round(.86+i%2*.39,.86,h*.42,h*.48+(i%3)*.15,["#a96843","#dfbe76","#7f9755"][i%3],a+w*.10,0,8);
      }
      const sign=type==="ramen"?"라면":type==="kiosk"?"매점":"시장";
      person(-w*.26,-d*.12,.15,n,"serve");
      box(0,-d*.31,w*.69,.20,h*.60,h*.83,accent);
      meshSign((a,b,c,e,color)=>front(a,b,c,e,color,-d*.31+.13),sign,w*.67,h*.82);
    }
  }
}
function fillPlan(plan,draw){
    const winding=Math.sign(plan.reduce((sum,p,i)=>{
      const q=plan[(i+1)%plan.length];
      return sum+p[0]*q[1]-p[1]*q[0];
    },0));
    const remaining=plan.map((_,i)=>i);
    while(remaining.length>2){
      const ear=remaining.findIndex((j,i)=>{
        const a=plan[remaining.at(i-1)],b=plan[j],c=plan[remaining[(i+1)%remaining.length]];
        return turn(a,b,c)*winding>1e-6&&remaining.every(k=>{
          const p=plan[k];
          return p===a||p===b||p===c||[turn(a,b,p),turn(b,c,p),turn(c,a,p)].some(x=>x*winding<0);
        });
      });
      if(ear<0)throw new Error("Cannot triangulate landmark plan");
      draw(remaining.at(ear-1),remaining[ear],remaining[(ear+1)%remaining.length]);
      remaining.splice(ear,1);
    }
}
function meshDdp(m){
  fillPlan(ddpPark,(...ids)=>{
    for(const turf of outsideWorldPolygon(ids.map(i=>[...ddpPark[i],-.058]),ddpCourt))m.face(turf,"#aabc82",false);
  });
  const courtCenter=[9.5,13.4];
  const lowerCourt=ddpCourt.map(([u,v])=>[mix(u,courtCenter[0],.18),mix(v,courtCenter[1],.26),-1.72]);
  m.face(lowerCourt,"#b8aaa0",false);
  for(let i=0;i<ddpCourt.length;i++){
    const j=(i+1)%ddpCourt.length, a=[...ddpCourt[i],-.066], b=[...ddpCourt[j],-.066];
    const at=(p,q,t)=>p.map((x,k)=>mix(x,q[k],t));
    if(i===1||i===2){
      for(let step=0;step<5;step++){
        const lo=step/5,hi=(step+1)/5;
        const A=at(a,lowerCourt[i],lo),B=at(b,lowerCourt[j],lo);
        const C=at(b,lowerCourt[j],hi),D=at(a,lowerCourt[i],hi);
        const top=[C,D].map(([u,v])=>[u,v,A[2]]);
        m.face([A,B,...top],"#d6cbbd",false);
        m.face([...top,D,C],"#a29589",false);
      }
    }else m.face([a,b,lowerCourt[j],lowerCourt[i]],"#968c85",false);
  }
  fillPlan(ddpWall,(...ids)=>m.face(ids.map(i=>[...ddpWall[i],2]),"#c5b397",false));
  ddpWall.forEach(([u,v],i)=>{
    const [x,y]=ddpWall[(i+1)%ddpWall.length];
    for(let k=0;k<3;k++){
      const a=k*.65,b=a+.65;
      m.face([[u,v,a],[x,y,a],[x,y,b],[u,v,b]],["#9f9078","#b6a68c","#bfb095"][k],false);
    }
  });

  const {face}=m.tagged(ddpId);
  const [,north,,south]=bbox(ddpPlan);
  const step=.86, grid=v=>Math.floor(v/step);
  const plan=edges(ddpPlan).flatMap(([a,b])=>{
    const cuts=[0];
    for(let i=0;i<2;i++){
      for(let k=grid(Math.min(a[i],b[i]))+1;k<=grid(Math.max(a[i],b[i]));k++){
        const t=(k*step-a[i])/(b[i]-a[i]);
        if(t>1e-7&&t<1-1e-7)cuts.push(t);
      }
    }
    for(const [f] of ddpCrest){
      const t=(mix(north,south,f)-a[1])/(b[1]-a[1]);
      if(t>1e-7&&t<1-1e-7)cuts.push(t);
    }
    return cuts.sort((a,b)=>a-b).filter((t,i,s)=>!i||t-s[i-1]>1e-7).map(t=>a.map((x,i)=>mix(x,b[i],t)));
  });
  const inward=ddpPlan.map(([u,v],i)=>{
    const [a,b]=ddpPlan.at(i-1),[c,d]=ddpPlan[(i+1)%ddpPlan.length];
    const l=Math.hypot(u-a,v-b),r=Math.hypot(c-u,d-v);
    const x=(v-b)/l+(d-v)/r,y=(a-u)/l+(u-c)/r;
    const unit=Math.max(.65,Math.hypot(x,y));
    return [x/unit,y/unit];
  });
  const directions=plan.map(p=>{
    const i=edges(ddpPlan).findIndex(([a,b])=>lineGap(p,a,b)<1e-7);
    const a=ddpPlan[i],b=ddpPlan[(i+1)%ddpPlan.length];
    const t=dist(a,p)/dist(a,b);
    return inward[i].map((x,k)=>mix(x,inward[(i+1)%ddpPlan.length][k],t));
  });
  const N=plan.length;
  const crest=v=>{
    const f=seg(v,north,south), j=Math.max(1,ddpCrest.findIndex(([x])=>f<=x));
    const [a,b]=ddpCrest[j-1],[c,d]=ddpCrest[j];
    return ddpHeight*mix(b,d,seg(f,a,c));
  };
  const opening=(u,v)=>seg(v,7,15)*(1-seg(v,20,27))*seg(u,-12,1);
  const ring=(inset,level,entrance=0)=>plan.map(([u,v],i)=>{
    const [x,y]=directions[i];
    const cover=opening(u,v), tuck=inset+(level<.24?1.7*cover:0);
    return [u+tuck*x,v+tuck*y,crest(v)*level+entrance*cover];
  });
  const skin=[
    ring(2.15,.002),ring(2.15,.22,2.9),ring(1.9,.25,2.9),ring(1.14,.33,2.6),ring(.55,.44,2),
    ring(.21,.56,1.2),ring(.05,.67,.6),ring(0,.75,.25),ring(0,.81)
  ];
  const metal=["#536276","#667789","#8595a6","#a8b8c6","#c3d0d9","#dce5ea","#eff5f7"];
  const shade=(a,b,d,roof=false)=>{
    const U=b.map((x,i)=>x-a[i]),V=d.map((x,i)=>x-a[i]);
    const n=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]];
    const sign=roof?Math.sign(n[2]):-1;
    const [x,y,z]=n.map(value=>value*sign/(Math.hypot(...n)||1));
    const reflection=.68*z-.57*x+.32*y, sky=.55*z+.37*x+.16*y;
    return Math.round(Math.min(6,Math.max(0,3+2.4*sky+2.5*Math.max(0,(reflection-.46)/.54)-1.7*Math.max(0,-reflection))));
  };
  for(let k=1;k<skin.length;k++)for(let i=0;i<N;i++){
    const j=(i+1)%N;
    const a=skin[k-1][i],b=skin[k-1][j],c=skin[k][j],d=skin[k][i];
    const tone=shade(a,b,d),tint=metal[tone];
    face([a,b,c,d],k===1?(tone<3?"#354858":"#526779"):tint,false);
    const at=(s,t)=>a.map((v,i)=>v+(s>=t?
      (b[i]-v)*s+(c[i]-b[i])*t:(c[i]-d[i])*s+(d[i]-v)*t)+(i===2?.003:0)+(i===2?2*slope:1)*.025);
    const seam=k===1?"#6d8290":sun(tint,.84);
    face([at(0,.035),at(1,.035),at(1,.070),at(0,.070)],seam,false);
    if(i%3===(k%2)&&dist(a,b)>.30){
      const t=.5,w=Math.min(.09,.035/dist(a,b));
      face([at(t,.07),at(t+w,.07),at(t+w,1),at(t,1)],seam,false);
      if(k>=3&&k<=6&&i%4===0)for(let dot=0;dot<3;dot++){
        const u=.15+.16*dot,v=.42+.12*(dot%2),r=.048;
        face([at(u-r,v),at(u,v-.065),at(u+r,v),at(u,v+.065)],sun(tint,.69),false);
      }
    }
  }
  const roofEdge=edges(ddpPlan);
  const roofPoint=p=>{
    const gap=roofEdge.reduce((min,[from,to])=>Math.min(min,lineGap(p,from,to)),Infinity);
    return [...p,crest(p[1])*(1-.19*(1-seg(gap,0,2.75))**2)];
  };
  const lawns=[];
  for(const lawn of ddpLawns)fillPlan(lawn,(...ids)=>{
    const poly=ids.map(i=>lawn[i]);
    if(turn(...poly)<0)poly.reverse();
    lawns.push([bbox(poly),poly]);
  });
  const tile=(tri,tone)=>{
    face(tri,metal[tone],false);
    const bounds=bbox(tri);
    for(const [box,lawn] of lawns){
      if(!over(bounds,box))continue;
      const patch=clipWorldPolygon(tri,lawn).map(([u,v,z])=>[u+.012,v+.012,z+.024*slope]);
      if(patch.length>=3)face(patch,tone>=5?"#a3b97a":"#829f65",false);
    }
  };
  fillPlan(ddpPlan,(...ids)=>{
    const tri=ids.map(i=>ddpPlan[i]);
    const [x0,y0,x1,y1]=bbox(tri);
    const levels=ddpCrest.map(([f])=>mix(north,south,f));
    for(let x=grid(x0);x<=grid(x1);x++)for(let y=grid(y0);y<=grid(y1);y++){
      const u=x*step,r=u+step,v=y*step,top=v+step;
      const rows=[v,...levels.filter(z=>z>v+1e-7&&z<top-1e-7),top];
      for(const [i,a] of rows.slice(0,-1).entries()){
        const b=rows[i+1], poly=clipWorldPolygon(tri,[[u,a],[r,a],[r,b],[u,b]]).map(roofPoint);
        for(let k=1;k<poly.length-1;k++){
          const [A,B,C]=[poly[0],poly[k],poly[k+1]];
          if(Math.abs(turn(A,B,C))>1e-7)tile([A,B,C],shade(A,B,C,true));
        }
      }
    }
  });
}

function meshPlan(m,plan,z,color,base){
  fillPlan(plan,(...ids)=>m.face(ids.map(i=>[...plan[i],z]),color,false));
  if(base===undefined)return;
  plan.forEach(([u,v],i)=>{
    const [a,b]=plan[(i+1)%plan.length];
    m.face([[u,v,base],[a,b,base],[a,b,z],[u,v,z]],sun(color,i%2?.78:.91),false);
  });
}
function mesaSign(m,text,x,y,w,z){
  meshSign((a,b,c,e,color)=>m.face([[x+a,y,c],[x+b,y,c],[x+b,y,e],[x+a,y,e]],color,false),text,w,z);
}
function meshGwanghwamunGate(m){
  const {box,face}=m, stone="#c4bfb0", joint="#a49c8c", width=34, depth=13.8;
  const spans=[[-8.6,2.10,3.56],[0,2.73,3.61],[8.6,2.10,3.56]];
  const wall=(l,r,h=9.15)=>box((l+r)/2,0,r-l,depth,0,h,stone);
  let end=-width/2;
  for(const [x,r,spring] of spans){
    wall(end,x-r);
    const arch=(a,y)=>[x+r*Math.cos(a),y,spring+r*Math.sin(a)];
    for(let i=0;i<14;i++){
      const a=i*PI/14,b=(i+1)*PI/14;
      for(const side of [-1,1]){
        const y=side*depth/2, p=arch(a,y),q=arch(b,y);
        face([p,q,[q[0],y,9.15],[p[0],y,9.15]],stone,false);
        const rim=t=>[x+(r+.53)*Math.cos(t),y+side*.036,spring+(r+.53)*Math.sin(t)];
        face([arch(a,y+side*.036),arch(b,y+side*.036),rim(b),rim(a)],i%2?"#d4cdbd":"#b3ae9e",false);
      }
      face([arch(a,-depth/2),arch(b,-depth/2),arch(b,depth/2),arch(a,depth/2)],"#8a8376",false);
    }
    end=x+r;
  }
  wall(end,width/2);
  for(const side of [-1,1]){
    const y=side*(depth/2+.045);
    for(const z of [1.13,2.36,3.56,4.75,5.94,7.13,8.32]){
      for(const i of [-16,-13,-10,-7,-4,-1,2,5,8,11,14]){
        const l=i+(Math.round(z)%2)*.6,r=Math.min(l+2.85,16.9);
        if(spans.some(([x,a,s])=>z<s+a+.66&&l<x+a+.56&&r>x-a-.56))continue;
        face([[l,y,z],[r,y,z],[r,y,z+.061],[l,y,z+.061]],joint,false);
      }
    }
  }
  for(const x of [-28,28]){
    box(x,-2,22,3.7,0,4.65,"#d0c8b5");
    box(x,-2,22,4.6,4.62,5.22,"#555850");
    for(const z of [1.15,2.27,3.52])box(x,-.12,21.8,.08,z,z+.072,joint);
  }
  box(0,0,34.5,14.3,8.94,9.68,"#cfc9b9");
  for(const side of [-1,1])for(let x=-15.5;x<=15.5;x+=2.05)
    box(x,side*6.8,.5,.54,9.63,10.23,stone);
  for(const [w,d,b,e,lift] of [[36,15.8,9.68,13.37,2.49],[32.6,13.1,15.26,18.59,2.91]]){
    box(0,0,w*.78,d*.66,b,e,"#8e4234");
    timberFront(m,w*.78,d*.66,b,e-.35);
    box(0,0,w*.85,d*.80,e-.73,e+.39,"#48756a");
    dancheong(m,w*.85,d*.80,e-.36);
    tiledRoof(m,w,d,e+.43,lift,"#535957",.64);
  }
  box(0,5,6.2,.52,16.24,18.1,"#756045");
  box(0,5.29,5.82,.07,16.46,17.94,"#e0d4ae");
  for(let i=-1;i<=1;i++){
    box(i*1.36,5.35,.65,.044,16.8,17.6,"#494036");
    box(i*1.36,5.38,1.04,.045,17.07,17.26,"#494036");
  }
  for(const x of [-15.8,15.8]){
    const h=m.shiftedModel(x,11);
    h.box(0,0,3.4,3.5,0,.83,stone);
    h.round(2.38,2.9,.79,2.15,"#b3ad9e",0,-.25,10);
    h.round(1.81,1.77,1.8,3.03,"#c9c0ae",0,.43,10);
    h.round(1.4,.9,2.15,2.63,"#a8a28f",0,1.01,8);
    for(const s of [-1,1]){
      h.round(.71,1.15,.81,1.38,"#c9c0ae",s*.68,.94,8);
      h.box(s*.55,.35,.32,.32,2.74,3.18,"#a9a18f");
    }
  }
}
function meshGwanghwamun(m){
  const {box,round,face}=m;
  for(const x of [-21,22]){
    box(x,23,14,82,-.018,.035,"#aeac9e");
    for(let y=-14;y<63;y+=5)box(x,y,.35,2.8,.039,.057,"#f5edce");
    for(const y of [-15,60])for(let i=-5;i<=5;i+=2)box(x+i,y,.8,3,.058,.08,"#f9f4df");
  }
  const plaza=m.tagged(squareParts.plaza);
  meshPlan(plaza,squarePlan,.075,"#ddd3c0");
  for(const y of [-6,4,26,35,59]){
    plaza.box(-3,y,10,5,0,.22,"#b7af9c");
    plaza.box(-3,y,9.3,4.4,.22,.41,"#8d9d6c");
    for(let i=-4;i<=4;i+=2)plaza.round(.94,.75,.41,.81,i%4?"#d97f7b":"#efe2a0",i-3,y+1,6);
  }
  const statue=(v,seated)=>{
    const statueModel=m.tagged(seated?squareParts.sejong:squareParts.yi);
    const {box}=statueModel;
    const paint=seated?"#b08439":"#585952", highlight=seated?"#e0b458":"#858273";
    box(0,v,seated?8:6,6,0,2,"#b6a28b");
    box(0,v,5,4.5,2,seated?4.8:9.3,"#aaa399");
    if(!seated)box(0,v,5.4,4.9,8.9,9.3,"#bcb3a3");
    const s=statueModel.shiftedModel(0,v,seated?4.8:9.3);
    if(seated){
      s.box(0,-1.2,5.7,2.4,0,6.5,paint);
      s.box(0,.65,5.55,4,0,2.7,highlight);
      s.box(0,0,3.35,2.35,2.65,6.9,paint);
      s.box(-.23,1.72,2.76,1.26,3.02,3.43,"#e4c074");
      s.box(0,1.76,.12,1.20,3.43,3.53,"#916834");
      s.round(1.0,1.0,2.96,3.66,highlight,1.72,1.42,8);
    }else{
      s.loft([worldRect(3.45,2.7).map(p=>[...p,0]),worldRect(2.7,2.3).map(p=>[...p,4]),
        worldRect(3.4,2.2).map(p=>[...p,7.2])],[paint,paint,highlight],true);
      s.box(-1.96,.93,.46,.52,0,8.85,highlight);
      s.box(-1.42,1.13,1.98,.71,4.3,5.3,paint);
    }
    s.round(2.17,1.72,6.7,8.95,highlight,0,0,10);
    s.box(0,-.28,seated?3.3:2.55,1.9,8.65,9.86,paint);
  };
  statue(16,true);statue(49,false);
  for(const u of [-5.15,-3.25,3.25,5.15]){
    plaza.box(u,42.65,.93,8.1,.080,.135,"#a4acad");
    for(let v=39.5;v<=46;v+=1.3){
      plaza.round(.8,.72,.135,.18,"#80aabb",u,v,8);
      plaza.round(.31,.31,.18,1.25+.43*Math.cos(v),"#e6f1e8",u,v,7);
    }
  }
  const centerPlan=[[-45,4],[-34,4],[-34,21],[-55,21],[-55,10],[-51,10],[-51,4]];
  meshPlan(m,centerPlan,12,"#c8c3b8",.1);
  box(-45,17,22,8,10,16,"#c9c5bc");
  box(-45,21.09,20,.18,1.6,10.3,"#687074");
  for(let i=-54;i<=-36;i+=3){
    box(i,21.3,1.17,1.32,1,13.3,"#d4cec0");
    box(i+.37,21.98,.12,.10,1.2,13,"#b8ae9e");
  }
  box(-45,22,24,1.5,12,14,"#e1dacf");
  for(let i=0;i<3;i++)box(-45,21+i*.65,22-i*.7,2.8-i*.5,0,.92-i*.28,"#b7b2a6");
  mesaSign(m,"세종문화회관",-45,22.8,14,13.4);
  box(-42,-7,16,10,0,17,"#afbbb9");
  box(-49,-8,7,8,0,9,"#c9cec1");
  for(let z=2.4;z<16;z+=2.2){
    box(-42,-1.96,15.3,.08,z,z+1.24,"#829ba0");
    for(let i=-48;i<=-36;i+=1.72)box(i,-1.9,.20,.1,z,z+1.29,"#c4c7ba");
  }
}
function meshCoex(m){
  const {box,face}=m;
  meshPlan(m,coexPlan,10,"#b6cbd0",0);
  const upper=coexPlan.map(([u,v])=>[u*.88,v*.79-5]);
  meshPlan(m,upper,16,"#a0beca",10);
  for(const [x,y,w,d] of [[-9,-12,25,20],[9,-4,20,26],[13,14,25,9]]){
    box(x,y,w,d,16,16.9,"#5d889e");
    for(let u=x-w/2+2;u<x+w/2;u+=4)box(u,y,.65,d,16.9,17.12,"#d7e6e5");
  }
  for(let i=0;i<coexPlan.length;i++){
    const [a,b]=coexPlan[i],[c,d]=coexPlan[(i+1)%coexPlan.length];
    if(Math.hypot(a-c,b-d)<5)continue;
    const at=(t,z)=>[mix(a,c,t)-(d-b)*.003,mix(b,d,t)+(c-a)*.003,z];
    for(let j=0;j<7;j++)face([at((j+.06)/7,1.7),at((j+.91)/7,1.7),at((j+.91)/7,8.7),at((j+.06)/7,8.7)],
      ["#346980","#54899e","#83b0bd","#467a92"][j%4],false);
  }
  box(12,34,39,29,0,2,"#e7c191");
  box(12,26,39,1,2,23,"#355b66");
  const books=["#df8b53","#a86350","#f4ba62","#9c665d","#f7da9f","#6b9ba4","#925341"];
  for(const [x,y,w,h] of [[-1,38,12,18],[12,33,13,24],[25,35,12,20]]){
    for(const end of [-1,1])
      m.round(3.5,2.5,2,h,"#9e6843",x+end*(w/2-1.75),y,12);
    box(x,y,w-2,2.3,2,h,"#a16845");
    for(let j=0;j<8;j++){
      const z=2.7+j*(h-3)/8;
      box(x,y+1.18,w,.78,z,z+.23,"#ebc182");
      for(let i=0;i<13;i++){
        const a=x-w*.46+(i+.5)*w*.92/13, height=.66+(i*3+j*7)%6*.115;
        box(a,y+1.28,w*.061,.46,z+.23,z+.23+height,books[(i+3*j+Math.round(x)+books.length)%books.length]);
      }
    }
    for(const dx of [-w/2,w/2])box(x+dx,y+1.16,.31,.31,2,h,"#ddac71");
  }
  box(12,45,41,2,24,31,"#245767");
  box(12,35.5,41,20,30.9,31.8,"#a8d3d7");
  for(const v of [27,33,39,45])box(12,v,41,.65,31.8,32.1,"#e2eded");
  for(const u of [-8,2,12,22,32]){
    box(u,45,.6,.68,2,24,"#a4c4c8");
    box(u,35.5,.65,20,31.8,32.1,"#e2eded");
  }
  for(const z of [3,11.6,20.2])box(12,45,41,.53,z,z+.37,"#aecbd1");
  for(const u of [-6,4,14,24])face([[u,45.41,14],[u+1.15,45.41,14],[u+7.4,45.41,21],[u+6.25,45.41,21]],"#c1dde0",false);
  const fasciaY=46.09;
  const letter=(u,strokes)=>{
    for(const [[x,z],[X,Z]] of strokes){
      const length=Math.hypot(X-x,Z-z), dx=(Z-z)*.48/length, dz=(x-X)*.48/length;
      face([[u+x+dx,fasciaY,27+z+dz],[u+X+dx,fasciaY,27+Z+dz],
        [u+X-dx,fasciaY,27+Z-dz],[u+x-dx,fasciaY,27+z-dz]],"#e9ffff",false);
    }
  };
  const rows=[[[0,-2],[4,-2]],[[0,2],[4,2]]], left=[[0,-2],[0,2]],right=[[4,-2],[4,2]];
  letter(1,[...rows,left]);
  letter(7,[...rows,left,right]);
  letter(13,[...rows,left,[[0,0],[3.4,0]]]);
  letter(19,[[[0,-2],[4,2]],[[0,2],[4,-2]]]);
  box(12,46,25,1.1,2,5.2,"#754735");
  mesaSign(m,"별마당 도서관",12,46.58,22,5.15);
  const tower=m.shiftedModel(51,2);
  for(const [bottom,top,w,d,offset] of [[0,34,20,15,0],[34,43,17,14,-1],[43,49,14,13,-2],[49,54,11,11,-3],[54,57,7,8,-4]]){
    tower.box(offset,0,w,d,bottom,top,"#63858c");
    for(let z=bottom+2.1;z<top;z+=2.2){
      tower.box(offset,d/2,w,.18,z,z+.26,"#b3c2bd");
      tower.box(offset+w/2,0,.18,d,z,z+.26,"#8caaa9");
    }
    for(let u=-w/2+2;u<w/2;u+=2.2)tower.box(offset+u,d/2,.18,.24,bottom,top,"#a0aaa7");
  }
  const screen=m.shiftedModel(-29,31,11,-.23);
  screen.box(0,0,28,4.4,0,28,"#274457");
  screen.box(-13,1.9,1.2,2.0,1,26,"#90adba");
  screen.box(0,2.25,26, .32,3,25.8,"#60439b");
  for(let i=0;i<13;i++){
    const x=-12+i*2,z=12+5*Math.sin(i*.49);
    screen.box(x,2.43,2,.17,3,z,["#bd538b","#d765a1","#d95883"][i%3]);
    screen.box(x,2.53,1.96,.13,z,z+.52,"#fac48e");
  }
  const stage=(poly,color)=>screen.face(poly.map(([u,z])=>[u,2.63,z]),color,false);
  for(const [u,h,tint] of [[-7,11,"#f7d7dc"],[0,13,"#f9e1ab"],[7,10,"#cce8f1"]]){
    stage([[u-1.9,6],[u-1.4,h],[u-4.1,h+3],[u-3.4,h+4.1],[u-.7,h+1.7],[u+1,h+1.7],
      [u+3.6,h+4.8],[u+4.3,h+3.8],[u+1.7,h],[u+2.2,6],[u+.9,6],[u,9],[u-.7,6]],tint);
    stage([[u-1,h+2],[u-1,h+3.5],[u+.1,h+4.3],[u+1.2,h+3.5],[u+1.2,h+2]],tint);
  }
  mesaSign(screen,"K-POP",0,2.68,16,24.8);
}
function meshSeoulForest(m){
  const {box}=m, lake=m.shiftedModel(7,16);
  meshPlan(lake,forestLake.map(([u,v])=>[u*1.14,v*1.12]),.065,"#adbb82");
  meshPlan(lake,forestLake,.107,"#69a9bb");
  for(const [x,y,w] of [[-10,-13,9],[-2,-5,11],[5,8,8],[12,16,6]])
    lake.box(x,y,w,.44,.11,.125,"#c8e2df");
  for(const [u,v] of [[-20,-6],[-18,-14],[18,-8],[28,13],[29,29],[-19,13],[-11,33]]){
    const stand=m.shiftedModel(u,v);
    meshTree({face:(p,c,o)=>stand.face(p.map(q=>q.map(x=>x*.75)),c,o)},"plane",603+u*3+v);
  }
  const pen=m.shiftedModel(-28,24);
  pen.round(34,25,0,.14,"#bdc983",0,0,18);
  const fence=worldEllipse(35,25,20);
  fence.forEach(([u,v],i)=>{
    const [a,b]=fence[(i+1)%fence.length];
    pen.box(u,v,.44,.48,0,2.5,"#ad9771");
    for(const z of [1,1.9])pen.face([[u,v,z],[a,b,z],[a,b,z+.27],[u,v,z+.27]],"#b5a67f",false);
  });
  for(const [u,v,angle] of [[-8,-4,.35],[0,2,-.58],[7,-3,.7],[-5,6,1.8],[9,4,-.36]]){
    const d=pen.shiftedModel(u,v,0,angle);
    d.round(4.3,1.82,1.65,3,"#b6794e",0,0,10);
    d.box(1.65,0,.88,.77,2.1,4.15,"#ac704b");
    d.round(1.62,1.12,3.68,4.62,"#bf8659",2.08,0,8);
    for(const x of [-1.25,1.22])for(const y of [-.57,.57])d.box(x,y,.24,.28,.16,2.06,"#94613e");
    for(const y of [-.43,.43])d.box(1.82,y,.43,.25,4.13,4.91,"#8d5a3b");
    for(let i=0;i<4;i++)d.round(.25,.18,2.66+i%2*.16,2.7+i%2*.16,"#f2cf97",i*.69-1.1,-.68,6);
  }
  for(const [u,v] of [[10,23],[15,26]])box(u,v,2.2,3,.08,.76,"#c9a57a");
}
function meshLandmark(m,paint,k){
  const {box,round,face,loft}=m;
  if(paint===tower||paint===lotte){
    const isN=paint===tower;
    if(isN)m.tagged(towerParts.plinth).loft(profileRings(towerPlinth,24),towerPlinth.map(p=>p[2]));
    else box(0,3,26,17,0,5,"#ddc6a3");
    const parts=isN?[towerParts.shaft,towerParts.pod,towerParts.mast]:[towerParts.lotte];
    const profiles=isN?towerProfile:[lotteProfile];
    for(const [part,profile] of profiles.entries()){
      const section=m.tagged(parts[part]), rings=profileRings(profile,24);
      section.loft(rings,profile.map(p=>p[2]));
      if(isN&&part===2){
        for(let i=0;i<3;i++){
          const [z,w]=profile[i], [top,next]=profile[i+1];
          for(const s of [-1,1]){
            const u=s*w*.32,v=s*next*.32,tint=i%2?"#b6a994":"#783c34";
            section.face([[u,.64,z],[u+.13,.64,z],[v+.13,.42,top],[v,.42,top]],tint,false);
            section.face([[u,.68,z],[u+.13,.68,z],[-v+.13,.44,top],[-v,.44,top]],tint,false);
          }
        }
        for(const [i,w] of [[1,3.6],[3,2.2],[4,2.0]]){
          const [z]=profile[i];
          section.round(w,w,z-.22,z,"#c3b9a7",0,0,12);
        }
      }
      if(isN&&part!==1)continue;
      for(let i=1;i<rings.length;i++){
        const a=rings[i-1],b=rings[i],z0=a[0][2],z1=b[0][2];
        if(isN&&![2,4,6].includes(i))continue;
        const rows=Math.ceil((z1-z0)/(isN?2.3:4.4));
        for(let k=0;k<a.length;k++){
          const l=(k+1)%a.length;
          const at=(s,t)=>a[k].map((v,q)=>(mix(mix(v,b[k][q],t),mix(a[l][q],b[l][q],t),s))*(q<2?1.006:1));
          for(let j=1;j<=rows;j++){
            const t=(j-.3)/rows,u=Math.min(1,t+(isN?.21:.12)/(z1-z0));
            section.face([at(0,t),at(1,t),at(1,u),at(0,u)],isN?"#ced6cf":"#d7e1e2",false);
          }
          for(const s of isN?[.08,.62]:[.12]){
            const e=s+(isN?.12:.08);
            section.face([at(s,0),at(e,0),at(e,1),at(s,1)],isN?"#acb5af":"#91abb9",false);
          }
        }
      }
    }
  }else if(paint===yeouido){
    box(0,4,32,20,0,5,"#d7bf92");
    const footprint=goldFoot().map(p=>unproject(p));
    const wall=m.tagged(towerParts.gold);
    wall.loft([footprint.map(([u,v])=>[u,v,5]),footprint.map(([u,v])=>[u,v,goldHeight+5])],
      ["#c4a36a","#d4ac63"],true);
    for(let i=0;i<footprint.length;i++){
      const a=footprint[i],b=footprint[(i+1)%footprint.length],du=(b[1]-a[1])*.001,dv=(a[0]-b[0])*.001;
      const at=(t,z)=>[mix(a[0],b[0],t)+du,mix(a[1],b[1],t)+dv,z];
      for(let j=1;j<25;j++)wall.face([at(0,5+j*3),at(1,5+j*3),at(1,5+j*3+.16),at(0,5+j*3+.16)],j%4?"#efce8d":"#957440",false);
      for(let j=1;j<6;j++)wall.face([at(j/6,5),at(j/6+.013,5),at(j/6+.013,80),at(j/6,80)],"#a4834d",false);
      if(i===5)meshSign((l,r,c,e,color)=>wall.face([at(.5+l/14,c),at(.5+r/14,c),at(.5+r/14,e),at(.5+l/14,e)],color,false),"63",6,78);
    }
    box(-1,1,7.5,5.5,80,82,"#dbc18c");box(1,1,.33,.33,82,86,"#8d7760");
  }else if(paint===gate){
    meshGwanghwamunGate(m);
  }else if(paint===palace||paint===pavilion||paint===trailGate||paint===bukchon){
    const [w,d,h]=landmarkVolumes.get(paint)[0], tier=paint===palace;
    box(0,0,w*.96,d*.85,0,h*.13,"#d6c9aa");
    for(const k of [0,1].slice(0,tier?2:1)){
      const W=w*(1-k*.24),D=d*(1-k*.24),b=h*(.14+k*.40),e=b+h*.20,r=e+h*.23;
      box(0,0,W*.80,D*.70,b,e,"#b05943");
      timberFront(m,W*.80,D*.70,b,e);
      box(0,0,W*.91,D*.86,e-.8,e+1.1,"#508178");
      dancheong(m,W*.91,D*.86,e);
      tiledRoof(m,W,D,e+1,(r-e-1)*.85,slate,tier?.5:0);
    }
    if(tier){
      box(0,0,w*.99,d*.89,0,.9,"#ad9d85");
      box(0,0,w*.94,d*.83,h*.109,h*.145,"#ded1b9");
      for(let i=-w*.43;i<=w*.43;i+=3.3)box(i,d*.399,.46,.54,h*.131,h*.173,"#c9bba3");
      for(let i=0;i<4;i++)box(0,d*(.43+i*.034),w*.25-i*.8,d*.11,0,h*(.131-.027*i),"#bbae97");
    }
  }else if(paint===heunginjimun||paint===sungnyemun){
    const east=paint===heunginjimun;
    const pier="#bfada0", mortar="#917d6c";
    for(const x of [-10,10]){
      box(x,0,11,13,0,9,pier);
      for(let z=1.4;z<8.7;z+=1.45)box(x,6.53,10.8,.12,z,z+.13,mortar);
    }
    for(let i=0;i<9;i++){
      const l=i*PI/9,r=(i+1)*PI/9,at=(a,R,Y)=>[Math.cos(a)*R,Y,3.1+Math.sin(a)*R];
      for(const Y of [-6.52,6.52]){
        const a=at(l,4.49,Y),b=at(r,4.49,Y);
        face([a,b,[b[0],Y,8.56],[a[0],Y,8.56]],pier,false);
        face([at(l,4.49,Y*1.006),at(r,4.49,Y*1.006),
          at(r,5.48,Y*1.006),at(l,5.48,Y*1.006)],i%2?pier:"#cabeaa",false);
      }
      face([at(l,4.49,-6.52),at(r,4.49,-6.52),at(r,4.49,6.52),at(l,4.49,6.52)],"#8f7f71",false);
    }
    box(0,0,31,14,8.55,10.3,"#bdad98");
    for(let i=0;i<2;i++){
      const z=10.3+i*7,w=26-i*5,d=10-i*2;
      box(0,0,w,d,z,z+3.35,"#ad563b");
      timberFront(m,w,d,z,z+3.35);
      box(0,0,w+1,d+1,z+3,z+4.1,"#507868");
      dancheong(m,w+1,d+1,z+3.15);
      tiledRoof(m,w+4,d+4,z+4,east?2.7:2.23,"#4b504e",.61);
    }
    if(east){
      for(let j=0;j<10;j++){
        const t=(j+.5)*PI/10;
        box(16*Math.cos(t),-9-9*Math.sin(t),3.65,2.2,0,4.2,"#a99d8f");
        if(j%2===0)box(16*Math.cos(t),-9-9*Math.sin(t),1.7,1.65,4.15,5.35,"#bcb09e");
      }
    }
  }else if(paint===assemblyHall){
    box(0,0,35,24,0,3.5,"#c3bb9e");
    box(0,-1,32,20,3,14,"#d8d3b5");
    box(0,8.9,32,1.1,4,12.9,"#a8a69c");
    for(let u=-14;u<=14;u+=2.8){
      box(u,10,1.16,1.8,3.25,13.55,"#e4e1d5");
      for(let z=5;z<12;z+=2.08)box(u+1.36,9.48,1.19,.10,z,z+.89,"#7e8d8e");
    }
    box(0,1,34,23,12.85,14.8,"#e5dac1");
    round(18.2,16.6,14.75,16.15,"#b0b6a2");
    const rings=[[0,1],[1.7,.96],[3.5,.84],[5.3,.63],[6.38,.31],[6.72,.06]]
      .map(([h,k])=>worldEllipse(18.6*k,16.8*k,24).map(p=>[...p,16.15+h]));
    loft(rings,["#73918b","#7ca69a","#8eb5a4","#a1bfb0","#adc8b8","#becfc0"]);
    for(let i=0;i<24;i+=2)for(let j=1;j<rings.length;j++){
      const a=rings[j-1][i], b=rings[j][i], c=rings[j][i+1], d=rings[j-1][i+1];
      const up=p=>[p[0]*1.004,p[1]*1.004,p[2]+.025];
      face([up(a),up(d.map((v,k)=>mix(a[k],v,.09))),up(c.map((v,k)=>mix(b[k],v,.09))),up(b)],"#819d92",false);
    }
    for(let i=-1;i<=1;i++)box(i*5,-3,1.6,1.8,15,16.1,"#afb59c");
  }else if(paint===magicIsland){
    for(const [u,v,w,d] of seokchonPonds){
      round(w+3,d+2,0,.09,"#9fae7e",u,v,20);
      round(w,d,.09,.15,"#84b6c7",u,v,20);
      for(let j=0;j<3;j++)box(u+5+j,v-5+j*4,6-j,.29,.15,.17,"#d2e6de");
    }
    box(8,3,3.6,27,0,.95,"#c9b8a0");
    round(13,11,.16,.74,"#aab981",-11,0,14);
    box(-11,0,9,7,.74,10,"#e1c5ae");
    box(-11,-.5,5,4.5,10,18.6,"#f3d9be");
    for(const [u,v,h,r] of [[-11,-1,19,3.2],[-16,2,13,2.4],[-6,2,12,2.1],[-12,3,10,1.7],[-9,-3,14,1.7]]){
      round(r*1.55,r*1.43,1,h,"#e3c5ac",u,v,12);
      round(r*1.69,r*1.59,h-.82,h-.31,"#e9d3b7",u,v,12);
      box(u,v+r*.69,.51,.24,h-1.9,h-.53,"#756b86");
      loft([worldEllipse(r*1.9,r*1.8,12).map(([a,b])=>[a+u,b+v,h]),
        worldEllipse(r*.22,r*.22,12).map(([a,b])=>[a+u,b+v,h+r*1.82])],["#6489b5","#87adc6"]);
      box(u,v,.14,.14,h+r*1.82,h+r*1.82+1,"#bda268");
    }
  }else if(paint===granite||paint===mountain){
    meshMountain(m,paint===granite);
  }else if(paint===ddp){
    meshDdp(m);
  }else if(paint===gwanghwamunSquare){
    meshGwanghwamun(m);
  }else if(paint===coex){
    meshCoex(m);
  }else if(paint===forest){
    meshSeoulForest(m);
  }else if(paint===floatingDeck){
    for(const [w,d,h,x,y] of [[26,20,19,0,0],[16,13,11,-20,3],[14,11,9,17,-7]]){
      const r=(s,z,lean=0)=>worldEllipse(w*s,d*s,24).map(([u,v])=>[u+x+lean,v+y,z]);
      loft([r(.98,.12),r(.98,1.25)],["#aab7ac","#bec7b3"]);
      loft([r(.68,1.2),r(.86,h*.38),r(1,h*.63,.5),r(.93,h*.82,1.25),r(.75,h*.92,1.4)],
        ["#779caa","#78a2ad","#4e8296","#5d91a0","#9dbbb9"]);
      const low=r(.86,h*.38), high=r(1,h*.63,.5);
      for(let i=0;i<24;i++)face([low[i],low[(i+1)%24],high[(i+1)%24],high[i]],
        i%3===0?"#a5c2bf":"#507a89",false);
      const rim=r(1.012,h*.63,.5), lip=r(.998,h*.66,.61);
      for(let i=0;i<24;i++)face([rim[i],rim[(i+1)%24],lip[(i+1)%24],lip[i]],"#d5d1be",false);
    }
    box(-10,2,11,2.3,1.27,1.63,"#c6b797");
    box(11,-4,9,2.25,1.29,1.73,"#c6b797");
  }else if(paint===jamsilBaseball){
    const oval=(w,d,z)=>worldEllipse(w,d,32).map(p=>[...p,z]);
    const field=oval(27,26,.22), rim=oval(33,32,4.9);
    const foundation=oval(32,31,0);
    face(field,"#86a963",false);
    for(let i=0;i<32;i++){
      const j=(i+1)%32;
      face([foundation[i],foundation[j],rim[j],rim[i]],i%2?"#b2a898":"#c5baaa",false);
      const step=t=>[mix(field[i][0],rim[i][0],t),mix(field[i][1],rim[i][1],t),mix(.22,4.9,t)+.06];
      const next=t=>[mix(field[j][0],rim[j][0],t),mix(field[j][1],rim[j][1],t),mix(.22,4.9,t)+.06];
      for(let row=0;row<5;row++)
        face([step(row/5),next(row/5),next((row+1)/5),step((row+1)/5)],
          row%2?"#6e96a7":"#a5bdc1",false);
    }
    face([[-9,-1,.26],[-5,-6,.26],[0,-2,.26],[-4,3,.26]],"#cb8c61",false);
    face([[-7.3,-1.1,.27],[-5,-4.1,.27],[-2,-2,.27],[-4.2,1,.27]],"#86a963",false);
    for(const [x,y] of [[-9,-1],[-5,-6],[0,-2],[-4,3]])box(x,y,.53,.53,.26,.3,"#f5eed6");
    box(1,15,10,1.1,4.8,6.3,"#4b5b64");
  }else if(paint===olympic){
    const r=(w,d,z)=>worldEllipse(w,d,32).map(p=>[...p,z]);
    const base=r(54,29,.1),outer=r(54,29,7),inner=r(32,14,.6);
    for(let i=0;i<32;i++){
      const j=(i+1)%32;
      face([base[i],base[j],outer[j],outer[i]],i%2?"#a9a398":"#bab3a2",false);
      face([outer[i],outer[j],inner[j],inner[i]],i%2?"#c4a995":"#af9487",false);
    }
    const rim=r(54.3,29.2,7.4), rimInner=r(51.8,27.1,7.4);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      face([rim[i],rim[j],rimInner[j],rimInner[i]],"#e8decd",false);
      face([outer[i],outer[j],rim[j],rim[i]],"#dfd6c6",false);
    }
    face(inner,"#a96751");
    face(r(25,9,.64),"#8da86a",false);
    const surf=(i,t)=>inner[i].map((v,k)=>mix(v,outer[i][k],t)+(k===2?.075:0));
    for(let i=0;i<32;i++){
      const j=(i+1)%32;
      for(const t of [.22,.38,.55,.72,.89])
        face([surf(i,t),surf(j,t),surf(j,t+.025),surf(i,t+.025)],"#e5bc99",false);
    }
  }else if(paint===picnic){
    for(let i=0;i<3;i++){
      const x=(i%4-1.5)*8,y=(Math.floor(i/4)-.4)*11;
      box(x*1.6,y,8,7,0,3,["#d1a165","#c77860","#6c9b98"][i]);
    }
  }else{
    const [w,d,h]=landmarkVolumes.get(paint)[0];
    for(const x of [-w*.31,0,w*.31])for(const j of [-1,1])
      meshProp(m.shiftedModel(x,j*d*.25),"stall",w*.29,d*.43,h*.67,Math.round(x+w+j),k);
    const east=paint===gwangjang, wall=east?"#9e574a":"#b8a18c";
    box(0,-d*.41,w,d*.19,h*.38,h*.78,wall);
    const center=(a,b,c,e,color)=>face([[a,-d*.31,c],[b,-d*.31,c],[b,-d*.31,e],[a,-d*.31,e]],color,false);
    meshSign(center,paint===gwangjang?"광장시장":"남대문시장",w*.55,h*.75);
    if(east){
      for(const sign of [-1,1]){
        box(sign*w*.425,0,w*.13,d,0,h*.78,wall);
        for(let i=0;i<4;i++)box(sign*w*.43,-d*.35+i*d*.21,w*.149,d*.055,h*.56,h*.71,"#c9c2ae");
        face([[sign*w*.49,-d*.46,h*.69],[sign*w*.49,d*.46,h*.69],
          [sign*w*.24,d*.46,h*.86],[sign*w*.24,-d*.46,h*.86]],"#95b1aa");
      }
    }else for(let i=0;i<5;i++)
      box(-w*.39+i*w*.19,d*.24,w*.11,.55,h*.37,h*.61,["#9a5049","#d5ba79","#6b8c88"][i%3]);
  }
}

function worldStrip(mesh,points,width,z,color,style,boundary,hole){
  const band=ribbon(points,()=>width), N=points.length;
  for(let i=0;i<N-1;i++){
    const piece=[band[i],band[i+1],band[2*N-2-i],band[2*N-1-i]].map(p=>unproject(p));
    const panel=(boundary?clipWorldPolygon(piece,boundary):piece).map(([u,v])=>[u,v,z]);
    for(const face of hole?outsideWorldPolygon(panel,hole):[panel])
      worldFace(mesh,face,color,{...style,outline:false});
  }
}
function meshShoreBirds(mesh,d,style){
  const segments=river.slice(1).map((p,i)=>[river[i],p]);
  const docks=d.entries.filter(e=>e.type==="dock").map(e=>localVolume(d,e,e.volume));
  const spots=water.map((edge,index)=>{
    const mid=river[Math.min(index,water.length-1-index)];
    return [mix(edge[0],mid[0],.15),mix(edge[1],mid[1],.15)];
  }).filter(p=>dist(p,d.center)<75).sort((a,b)=>b[1]-a[1]);
  for(const [x,y] of spots){
    const birds=[[x,y,1],[x+2.9,y-2,.68],[x+4.6,y-3.3,.59]];
    const clear=birds.every(([u,v])=>{
      const foot=geom(shifted([[-2,0],[0,-1.5],[2,0],[0,1.5]],u,v));
      return inside(foot,d.surface)&&inside(foot,riverFoot)&&
        segments.every(([a,b])=>lineGap([u,v],a,b)>12.4)&&
        bridgeSolids.every(body=>!overlaps(body,foot))&&docks.every(body=>!overlaps(body,foot));
    });
    if(!clear)continue;
    for(const [u,v,k] of birds){
      const [a,b]=unproject([u,v]);
      const m=model(mesh,(x,y,z)=>[a+x*k,b+y*k,.14+z*k],style);
      m.round(2.8,1.72,.10,.72,k===1?"#e3dcca":"#ba9d67",0,0,10);
      m.round(.81,.83,.55,1.61,"#60766c",.87,0,8);
      m.box(1.35,0,.63,.31,1.12,1.30,"#d6aa63");
    }
    return;
  }
}
const perimeterPatches=[
  [-367,2,3100,115,"river"],
  [2,-350,3101,104,"ridge"],
  [-1,348,3102,126,"forest"],
  [348,7,3103,108,"city"]
];
function meshPerimeter(mesh){
  const shape=[[-1,-.2],[-.81,-.62],[-.36,-.85],[.27,-.91],[.79,-.68],[1,-.31],
    [.90,.30],[.64,.69],[.12,.87],[-.51,.71],[-.88,.35]];
  for(const [u,v,id,from,kind] of perimeterPatches){
    const m=model(mesh,(x,y,z)=>[x+u,y+v,z],{id,from,to:from+23});
    const seed=rng(id), width=kind==="river"?67:58, depth=kind==="city"?47:55;
    const ring=(rx,ry,z,dx=0,dy=0)=>shape.map(([x,y])=>[width*x*rx+dx,depth*y*ry+dy,z]);
    const base=ring(1,1,-.08);
    if(kind==="river"){
      meshPlan(m,base.map(([x,y])=>[x,y]),-.08,"#accde1");
      const island=ring(.61,.50,.18,8,7).map(([x,y])=>[x,y]);
      meshPlan(m,island,.19,"#a9b889",-.09);
      m.box(8,7,62,2,.19,.26,"#e4d7b9");
      m.box(1,17,27,8,.19,.26,"#83a777");
      for(const [x,y] of [[-7,15],[1,17],[9,17]])m.box(x,y,4.5,3,.26,.35,"#adc7b7");
      for(const [x,y,w,d,h] of [[-11,-1,13,7,4],[9,-2,18,8,6],[26,9,11,7,4]]){
        m.box(x,y,w,d,.19,h,"#b5ada0");
        m.box(x,y+d/2,w*.83,.18,h*.50,h*.80,"#709391");
        m.box(x,y,w+1,d+1,h,h+.40,"#7c8980");
      }
      m.box(39,-1,33,2.8,.22,1.5,"#c5a585");
      for(let x=26;x<=55;x+=4)m.box(x,.5,.3,.3,1.5,2.45,"#8f7864");
      m.box(40,.5,31,.22,2.35,2.54,"#a2836b");
      for(let i=0;i<24;i++){
        const x=(seed()-.5)*78,y=-15-seed()*13,w=2+seed()*3;
        m.face([[x-w,y,.06],[x,y-.30,.06],[x+w,y-.11,.06],[x,y+.15,.06]],"#d8e7e8",false);
      }
      for(let i=0;i<17;i++){
        const x=-19+i*3.3,y=11+seed()*5;
        if(x>-15&&x<14)continue;
        meshTree(m.shiftedModel(x,y,.19).scaledModel(.5+seed()*.22),"willow",id+i,true);
      }
    }else if(kind==="city"){
      meshPlan(m,base.map(([x,y])=>[x,y]),-.08,"#dfd7c8",-1.4);
      m.box(0,0,88,9,-.07,.03,"#aaa7a4");
      for(let x=-38;x<=38;x+=7)m.box(x,0,3.6,.27,.03,.04,"#f2ddae");
      for(const [i,[x,y,w,d,h]] of [[-28,-17,14,13,20],[-7,-21,17,15,36],[16,-19,15,15,43],
        [35,-13,13,11,28],[-28,14,18,12,13],[-5,19,15,14,23],[16,19,14,12,16],
        [35,13,12,11,11]].entries()){
        meshBuilding(m.shiftedModel(x,y),w,d,h,roofs[[2,9,2,8,7,4,2,0][i]],i%6,i===2?"테헤란로":"");
      }
      for(let i=0;i<9;i++)meshTree(m.shiftedModel(-36+9*i,8).scaledModel(.46),"zelkova",id+i,true);
    }else{
      const ridge=kind==="ridge", height=ridge?35:24;
      const shoulders=ring(.72,.63,height*.32,1,-1).map(([x,y,z],i)=>[x,y,z+(i%3)*1.4]);
      const crown=ring(.29,.25,height,-6,-5).map(([x,y,z],i)=>[x,y,z-(i%4)*2.7]);
      for(const [a,b,palette] of [[base,shoulders,["#97aa78","#8da371","#a5b283"]],
        [shoulders,crown,ridge?["#b6b29a","#a8ac92","#c1bea5"]:["#9aae80","#809a6e","#a3b289"]]]){
        a.forEach((p,i)=>{const j=(i+1)%a.length;
          m.face([p,a[j],b[j]],palette[i%3],false);
          m.face([p,b[j],b[i]],palette[(i+1)%3],false);
        });
      }
      const summit=[-6,-5,height+3];
      crown.forEach((a,i)=>m.face([a,crown[(i+1)%crown.length],summit],ridge?"#bcb99f":"#a0b186",false));
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length;
        for(let k=0;k<(ridge?3:4);k++){
          const t=.17+seed()*.72, side=.13+k*.20;
          const pos=base[i].map((x,a)=>mix(x,base[j][a],side)*(1-t)+shoulders[j][a]*t);
          meshTree(m.shiftedModel(...pos).scaledModel(.50+seed()*.32),ridge?"pine":i%3?"pine":"zelkova",id+i*4+k,true);
        }
      }
      const entry=base[7], shoulder=shoulders[7], edge=base[8];
      const at=(a,b)=>entry.map((x,i)=>x*(1-a-b)+shoulder[i]*a+edge[i]*b+(i===2?.11:0));
      m.face([at(.08,.08),at(.85,.05),at(.85,.14),at(.08,.19)],"#dac5a1",false);
      if(!ridge){
        const shelter=m.shiftedModel(...at(.28,.19));
        shelter.box(0,0,5,4,0,3.7,"#c5ad86");
        shelter.loft([worldRect(7,6).map(p=>[...p,3.7]),worldRect(1,1).map(p=>[...p,5.5])],
          ["#6f5849","#7a5b47"],true);
      }
    }
  }
}
function worldMapMeshes(){
  const roads=worldMesh(), meshes=[[0,roads]];
  for(const a of arms)for(const vertical of [false,true]){
    const lane=(from,to,v)=>vertical?[iso(v,from),iso(v,to)]:[iso(from,v),iso(to,v)];
    worldStrip(roads,lane(-278,278,a),11.5,-.12,road);
    for(const v of [a-10.1,a+10.1])worldStrip(roads,lane(-278,278,v),.40,-.06,"#f5efe6");
    for(let i=-272;i<276;i+=8)if(arms.every(b=>Math.abs(i-b)>16))
      worldStrip(roads,lane(i,i+3.4,a),.31,-.04,"#f8e8be");
  }
  for(const rail of [-96,-93])worldStrip(roads,[iso(-257,rail),iso(257,rail)],.30,-.008,"#a19481");
  for(let i=-257;i<257;i+=4)worldStrip(roads,[iso(i,-96),iso(i,-93)],.33,-.003,"#b1a089");
  for(const a of arms)for(const b of arms)for(const side of [-1,1]){
    for(let i=-8;i<=8;i+=2.5){
      worldFace(roads,worldRect(1.3,3.25).map(([x,y])=>[a+i+x,b+side*9+y,-.025]),"#f0e9df",{outline:false});
      worldFace(roads,worldRect(3.25,1.3).map(([x,y])=>[a+side*9+x,b+i+y,-.024]),"#f0e9df",{outline:false});
    }
    const signal=model(roads,(x,y,z)=>[a+side*12.3+x,b+side*12.3+y,z],{id:46});
    signal.box(0,0,.37,.37,0,7.3,"#565c57");
    signal.box(0,0,1.1,.82,5.6,8.1,"#544f45");
    for(const [j,tint] of ["#c7725f","#d5b365","#83a583"].entries())
      signal.box(.12,.43,.56,.12,7.49-j*.72,7.84-j*.72,tint);
  }
  for(const {u,v} of crossings){
    for(let x=-8;x<=8;x+=2.45)
      worldFace(roads,worldRect(1.38,22).map(([a,b])=>[u+x+a,v+b,-.022]),"#f5eee0",{outline:false});
    for(const side of [-1,1]){
      const signal=model(roads,(x,y,z)=>[u+side*9.2+x,v+side*11.8+y,z],{id:46});
      signal.box(0,0,.48,.48,0,7.1,"#59605a");
      signal.box(0,0,1.36,1.13,5.2,7.4,"#4d514a");
      signal.box(0,0,1.52,1.26,7.4,7.58,"#666a61");
    }
  }
  meshPerimeter(roads);
  let id=50;
  for(const d of districts){
    const mesh=worldMesh(), boundary=shifted(ground,...d.center).map(p=>unproject(p));
    const from=d.start,to=d.end;
    const groundStyle={id:id++,from,to:mix(from,to,.63)};
    const scene=scenes[d.id], origin=d.center;
    const plaza=d.entries.find(entry=>entry.landmark===ddp);
    const hole=plaza&&ddpCourt.map(([u,v])=>{
      const {x,y,scale}=plaza,[a,b]=unproject([origin[0]+x,origin[1]+y]);
      return [a+scale*u,b+scale*v];
    });
    worldExtrude(mesh,boundary,-4,0,[d.land,"#a99b85","#877861"],groundStyle,hole);
    const surface=(poly,z,color,style=groundStyle,outline=false)=>{
      const panel=clipWorldPolygon(poly.map(p=>unproject(p)),boundary).map(([u,v])=>[u,v,z]);
      for(const piece of hole?outsideWorldPolygon(panel,hole):[panel])worldFace(mesh,piece,color,{...style,outline});
    };
    if(scene.court)surface(plot(scene.court[0]+origin[0],scene.court[1]+origin[1],scene.court[2],scene.court[3]),.016,"#e7dbc4");
    if(d.id===5){
      const plaza=m=>plot(origin[0]+m[0],origin[1]+m[1],m[2],m[3]);
      surface(plaza([...iso(-48,-37),29,62]),.018,"#d8cebe");
      surface(plaza([...iso(-52,-60),28,14]),.024,"#9a9794",groundStyle,true);
      for(let i=-11;i<=11;i+=3.7)
        surface(plaza([...iso(-52+i,-62),.21,7]),.031,"#f0e7d3");
      for(const [i,x] of [-58,-51,-43].entries()){
        const [u,v]=unproject(origin);
        const car=model(mesh,(a,b,z)=>[u+x+b,v-62+a,z+.038],groundStyle);
        meshRoadVehicle(car,{...vehicle(i===0?"sedan":i===1?"suv":"hatch"),seed:i});
      }
    }
    for(const [a,b,w,depth] of scene.gardens??[]){
      const footprint=plot(a+origin[0],b+origin[1],w,depth);
      if(!footprint.some(q=>nearWater(q)))surface(footprint,.029,"#98a770",groundStyle,true);
    }
    const shade={...groundStyle,from:mix(from,to,.20),to:mix(from,to,.82)};
    const walk=shifted(scene.path,...origin);
    worldStrip(mesh,walk,5.05,.043,"#c0b49e",shade,boundary,hole);
    worldStrip(mesh,walk,4.65,.060,pavement,shade,boundary,hole);
    for(const walk of parkWalks[d.id]??[]){
      const path=shifted(walk,...origin);
      worldStrip(mesh,path,4.92,.044,"#a7a279",shade,boundary,hole);
      worldStrip(mesh,path,4.65,.061,"#dfd4b8",shade,boundary,hole);
    }
    for(const v of [-72,72])for(const vertical of [false,true]){
      const curb=shifted(sidewalk(v,vertical),...origin);
      worldStrip(mesh,curb,2.95,.064,"#b7a890",shade,boundary,hole);
      worldStrip(mesh,curb,2.55,.074,pavement,shade,boundary,hole);
    }
    if(cycleways[d.id]){
      const path=shifted(cycleways[d.id],...origin);
      worldStrip(mesh,path,2.675,.080,"#d2b998",shade,boundary,hole);
      worldStrip(mesh,path,1.8,.084,"#ad7b65",shade,boundary,hole);
    }
    const waterStyle={id:id++,from:mix(from,to,.29),to:mix(from,to,.95)};
    const slabWaterStyle={...waterStyle,slabWater:true};
    const N=river.length;
    for(let i=0;i<N-1;i++)surface([water[i],water[i+1],water[2*N-2-i],water[2*N-1-i]],.10,riverBlue,slabWaterStyle);
    if(d.id===2||d.id===7)meshShoreBirds(mesh,d,{...waterStyle,id:id++});
    const rand=rng(420+d.id);
    for(const [x,y] of river){
      const a=x+(rand()-.5)*28,b=y+(rand()-.5)*28,len=2+rand()*8;
      if([[a-len,b],[a+len,b]].every(p=>inPoly(p,water)))
        worldStrip(mesh,[[a-len,b],[a,b-.34],[a+len,b]],.27,.12,"#dce9ec",slabWaterStyle,boundary);
    }
    surface(riverIsland,.17,"#91a975",waterStyle,true);
    const branch=curve([iso(-243,40),iso(-225,63),iso(-191,73),iso(-170,106)]);
    worldStrip(mesh,branch,3,.102,"#a7cbd2",slabWaterStyle,boundary);
    for(const {piers,deck,z,featured,seongsu,span} of bridgeGeometry){
      if(!clipWorldPolygon(deck.map(p=>unproject(p)),boundary).length)continue;
      const style={...waterStyle,id:id++};
      for(const {p,w,d:depth} of piers){
        const foot=clipWorldPolygon(plot(...p,w,depth).map(q=>unproject(q)),boundary);
        if(foot.length>=3)worldExtrude(mesh,foot,0,z,["#c8bdab","#a99e8e","#908879"],style);
      }
      const foot=clipWorldPolygon(deck.map(p=>unproject(p)),boundary);
      if(foot.length>=3)worldExtrude(mesh,foot,z-2,z,["#ded3be","#a69a84","#9c8f7b"],style);
      if(featured&&foot.length>=3)worldExtrude(mesh,foot,1.8,2.7,["#c9c1ae","#aba18d","#aa9b87"],style);
      if(seongsu)for(const edge of [[deck[0],deck[1]],[deck[3],deck[2]]]){
        worldStrip(mesh,edge,.81,z-.65,"#ac613e",style,boundary);
        worldStrip(mesh,edge,.58,1.34,"#ae6548",style,boundary);
        for(let i=0;i<10;i++){
          const a=pointAt(edge,i/10),b=pointAt(edge,(i+1)/10),mid=pointAt(span,(i+.5)/10);
          if(![a,b,mid].every(p=>inPoly(p,d.surface.foot)))continue;
          const [u,v]=unproject(a),[x,y]=unproject(b), low=i%2?1.16:3.6,high=i%2?3.6:1.16;
          worldFace(mesh,[[u,v,low],[x,y,high],[x,y,high+.70],[u,v,low+.70]],"#b86a45",style);
        }
      }
      for(const edge of [[deck[0],deck[1]],[deck[3],deck[2]]]){
        worldStrip(mesh,edge,.37,z+1.7,"#e9dfca",style,boundary);
        for(let i=1;i<13;i++){
          const p=pointAt(edge,i/13);
          if(inPoly(p,shifted(ground,...d.center)))worldExtrude(mesh,plot(...p,.40,.36).map(q=>unproject(q)),
            z,z+1.7,["#ccbca3","#9c8a73","#8a7a66"],style);
        }
      }
    }
    for(const [i,entry] of d.entries.entries()){
      const {x,y,z:base=0,scale:k,volume,type,landmark}=entry;
      const [u,v]=unproject([x+origin[0],y+origin[1]]);
      const start=mix(from,to,entry.start),end=mix(from,to,entry.start+entry.span);
      const style={id:id++,from:start,to:end};
      const offset=volume?unproject([volume[3]??0,volume[4]??0]):[0,0];
      const m=model(mesh,(a,b,z)=>[u+(a+offset[0])*k,v+(b+offset[1])*k,z*k+base+.14],style);
      if(type==="building")meshBuilding(m,...volume,roofs[entry.palette],entry.form,entry.sign);
      else if(type==="hanok")meshBuilding(m,...volume,["#cfbca0","#ac947a",slate],"hanok");
      else if(type==="tree")meshTree(m,entry.species,entry.seed);
      else if(type)meshProp(m,type,...volume.slice(0,3),i,k);
      else meshLandmark(m,landmark,k);
    }
    meshes.push([d.id+1,mesh]);
  }
  return meshes;
}

function meshPerson(model,height,seed,role,stride=0,facing=1,parts){
  const H=12.18, m=model.scaledModel(height/H).asFigure();
  const {box,face,loft}=m;
  const outfit=["#e66550","#58a9cd","#edba52","#72aa69","#c886ab","#9f94ca","#55b293"][seed%7];
  const pants=["#5f789c","#8d985e","#c7a575","#68677c","#4d7d99"][(seed*3+1)%5];
  const skin=["#f0c6ac","#c98d71","#e1ab8a","#91604d"][seed%4];
  const hair=["#50392e","#39312d","#744b37","#5c4239","#bd9051"][seed%5];
  const head=parts?m.tagged(parts.head):m, shirt=parts?m.tagged(parts.shirt):m;
  const sitting=role==="picnic"||role==="sit", short=role==="jog";
  const picnic=role==="picnic";
  const c=f=>H*(picnic?f*.80-.20:sitting?.08+f*.62:role==="umbrella"?f*.82:f);
  const ring=(x,y,z,w,d,n=8)=>worldEllipse(w,d,n).map(([u,v])=>[x+u,y+v,z]);
  const solid=(levels,colors,get=loft,n=8)=>get(levels.map(args=>ring(...args,n)),colors);
  const arm=(a,b,width,tint)=>{
    const a0=[a[0]-width/2,a[1],a[2]], a1=[a[0]+width/2,a[1],a[2]];
    const b0=[b[0]-width/2,b[1],b[2]], b1=[b[0]+width/2,b[1],b[2]];
    const near=p=>[p[0],p[1]+width*.62,p[2]];
    face([a0,a1,b1,b0],sun(tint,.82),false);
    face([near(a0),near(a1),near(b1),near(b0)],tint,false);
    face([a0,near(a0),near(b0),b0],sun(tint,.9),false);
    face([a1,near(a1),near(b1),b1],tint,false);
  };
  for(const k of [-1,1]){
    const u=k*.70, step=short?1.12:.91, v=k*stride*step;
    const knee=[u,sitting?2.30:v*.52,sitting?(picnic?.135:.24)*H:c(.184)];
    const foot=[u,sitting?2.65:v,H*.071+(sitting?0:Math.max(0,k*stride)*H*.042)];
    arm([u,0,c(.382)],knee,.87,pants);
    arm(knee,foot,.72,short||seed%6===4?skin:pants);
    box(u,foot[1]+.16,.85,1.05,foot[2]-H*.071,foot[2],seed%3?"#625149":"#eee1cc");
  }
  const skirt=role!=="jog"&&seed%6===4;
  if(skirt)solid([[0,0,c(.235),3.45,2.29],[0,0,c(.418),2.28,1.86]],[pants,pants]);
  solid([[0,0,c(.37),2.49,1.88],[0,0,c(.518),2.94,2.06],[0,0,c(.635),2.91,1.9],
    [0,0,c(.67),1.57,1.41]],[outfit,outfit,outfit,outfit],shirt.loft);
  box(0,0,.97,.79,c(.64),c(.735),skin);
  const headX=facing*.12, size=role==="child"?1.12:1;
  const dome=(rows,colors)=>solid(rows.map(([v,z,w,d])=>[headX,v,c(z),w*size,d*size]),colors,head.loft,12);
  dome([[.19,.676,1.57,1.60],[.09,.708,2.92,2.81],[0,.777,3.85,3.32],
    [0,.889,4.02,3.55],[-.045,.953,3.14,2.78],[-.05,.98,1.54,1.44]],Array(6).fill(skin));
  const hat=short||seed%7===3, cap=hat?(seed%2?"#6788a0":"#d0ad5c"):hair;
  dome([[-.67,hat?.875:.746,hat?3.95:3.01,hat?2.51:2.02],[-.42,.899,4.11,3.04],
    [-.17,.963,3.31,2.89],[-.13,.995,1.53,1.48]],Array(4).fill(cap));
  if(hat)head.round(3.14,1.02,c(.892),c(.921),cap,headX,1.31,10);
  else if(seed%4===1||seed%4===3)head.round(1.02,1.19,c(.68),c(.871),hair,headX-facing*1.37,-.80,10);
  for(const x of [-.59,.59]){
    const eye=headX+x+facing*.15;
    head.box(eye,1.66*size+.01,.15,.07,c(.791),c(.816),"#624639");
  }
  for(const k of [-1,1]){
    const held=k===facing&&["phone","shop","umbrella","picnic","chat","order","serve"].includes(role);
    const reach=role==="serve"||role==="order";
    const elbow=[k*1.61,held?.78:-k*stride*.50,c(held?.516:.486)];
    const hand=[k*(held?1.20:1.69),held?(reach?2.05:role==="chat"?1.50:1.15):-k*stride*.98,
      c(held?(reach?.486:role==="chat"?.55+stride*.03:.601):.349)];
    arm([k*1.13,.12,c(.616)],elbow,.71,sunHex(outfit,.96));
    arm(elbow,hand,.58,skin);
    if(held&&role==="serve"){
      box(hand[0],hand[1]+.17,.82,.68,c(.55)-.13,c(.55)+.36,"#d7ac71");
      box(hand[0],hand[1]+.17,.24,.72,c(.55)+.36,c(.55)+.39,"#f4e4bd");
    }
    if(held&&role==="phone")box(hand[0],hand[1]+.14,.40,.17,c(.59),c(.67),"#373d43");
    if(held&&role==="shop"){
      box(hand[0],hand[1]+.18,.70,.55,c(.48),c(.616),"#d7b784");
      box(hand[0],hand[1]+.18,.54,.22,c(.615),c(.675),"#785f4d");
    }
    if(held&&role==="umbrella"){
      const u=0,v=.12, z=c(1.12);
      box(u,v,.11,.11,hand[2],z,"#675e54");
      const foot=ring(u,v,z-.36,4.9,3.95,10);
      foot.forEach((a,i)=>face([a,foot[(i+1)%foot.length],[u,v,z+.64]],i%2?outfit:sunHex(outfit,.84),false));
    }
  }
  if(role==="shop"||seed%5===2){
    face([[-.64,.67,c(.696)],[-.49,.67,c(.696)],[.64,.67,c(.435)],[.46,.67,c(.435)]],"#b99969",false);
    box(.42,.64,.74,.40,c(.418),c(.535),"#bb9963");
  }
  if(role==="serve")box(0,.64,1.53,.13,c(.35),c(.65),"#e2c88f");
}

function meshRoadVehicle(m,route){
  const {type,length:L,widthBody:W,height:H,seed=0}=route;
  const bus=type==="bus", truck=type==="truck", scooter=type==="delivery", taxi=type==="taxi";
  const hatch=type==="hatch", suv=type==="suv";
  const fleet=["#e9e9e4","#929da2","#3e444b","#c4cbd0","#f4f0e8","#4e768d","#9a5250"];
  const tint=bus?["#2756a6","#529b41","#bd4744","#dbaf36"][route.livery]:
    taxi?(seed%4===3?"#e88039":"#c0c7cb"):truck?"#eaece5":scooter?"#c44638":fleet[seed%fleet.length];
  const {face,loft,round}=m;
  const box=(x,y,w,d,lo,hi,c)=>m.box(x*L,y*W,w*L,d*W,lo*H,hi*H,c);
  const f=(p,c,edge=false)=>face(p.map(([x,y,z])=>[x*L,y*W,z*H]),c,edge);
  const ring=(back,front,wide,z)=>{
    const s=.045;
    return [[back,-wide+s,z],[back+s,-wide,z],[front-s,-wide,z],[front,-wide+s,z],
      [front,wide-s,z],[front-s,wide,z],[back+s,wide,z],[back,wide-s,z]]
      .map(([x,y,h])=>[x*L,y*W,h*H]);
  };
  const wheel=(x,y,r,w)=>{
    const disc=(radius,v)=>Array.from({length:10},(_,i)=>{
      const a=tau*i/10;
      return [x+Math.cos(a)*radius,v,r+Math.sin(a)*radius];
    });
    const near=disc(r,y),far=disc(r,y+w);
    for(let i=0;i<near.length;i++){
      const j=(i+1)%near.length;
      face([near[i],near[j],far[j],far[i]],"#35363a",false);
    }
    face(near,"#25282c",false);
    face(disc(r*.58,y-Math.sign(w)*.015),"#b7bec0",false);
  };
  f([[-.47,-.46,-.131],[.47,-.46,-.131],[.47,.46,-.131],[-.47,.46,-.131]],"#aca99e");
  if(scooter){
    for(const x of [-.30,.31])wheel(x*L,-W*.12,H*.15,W*.24);
    box(-.02,0,.55,.43,.28,.43,tint);
    box(.19,0,.14,.30,.41,.66,tint);
    box(.23,0,.18,.65,.65,.70,"#55565b");
    box(-.31,0,.34,.89,.47,.78,"#e1e0d7");
    box(-.06,0,.19,.59,.48,.80,"#535c76");
    for(const side of [-1,1]){
      box(.19,side*.28,.022,.24,.56,.61,"#444a50");
      box(.20,side*.43,.033,.085,.59,.65,"#738993");
    }
    round(W*.59,W*.59,H*.80,H,"#f4c759",-.035*L,0,10);
    box(.268,0,.03,.29,.57,.63,"#fcf0bf");
    box(-.49,0,.02,.29,.47,.54,"#d65849");
    return;
  }
  const low=bus?.36:truck?.37:.51, tread=H*(bus?.155:truck?.17:.214);
  const axles=bus?[-.30,.30]:truck?[-.26,.34]:[-.31,.30];
  loft([ring(-.48,.48,.39,.18),ring(-.50,.50,.415,low*.72),ring(-.46,.47,.44,low)],
    [tint,tint,tint]);
  for(const x of axles)for(const side of [-1,1]){
    wheel(x*L,side*W*.475,tread,-side*W*.16);
    const arc=(r,offset)=>Array.from({length:6},(_,i)=>{
      const t=PI*i/5;
      return [x*L+r*Math.cos(t),side*(W*.473+offset),tread+r*Math.sin(t)];
    });
    const a=arc(tread*1.02,0),b=arc(tread*1.15,.012);
    for(let i=0;i<a.length-1;i++)face([a[i],a[i+1],b[i+1],b[i]],sunHex(tint,.78),false);
  }
  if(bus||truck){
    const rear=bus?-.46:.13, front=.46, glass="#496773";
    box((rear+front)/2,0,front-rear,.876,low,.94,tint);
    box((rear+front)/2,0,front-rear,.86,.94,1,bus?"#d7dfde":tint);
    box(.462,0,.022,.75,.49,.86,glass);
    if(bus){
      box(.469,0,.012,.66,.86,.947,"#343d42");
      const digits=["111101101101111","010110010010111","111001111100111","111001111001111",
        "101101111001001","111100111001111","111100111101111","111001010010010","111101111101111","111101111001111"];
      const number=["105","4212","9401","01"][route.livery];
      for(const [i,digit] of [...number].entries())for(const [j,pixel] of [...digits[digit]].entries()){
        if(pixel!=="1")continue;
        const y=(i-(number.length-1)/2)*.106+(j%3-1)*.027,z=.933-Math.floor(j/3)*.012;
        f([[.476,y-.011,z],[.476,y+.011,z],[.476,y+.011,z-.010],[.476,y-.011,z-.010]],"#ffcf70");
      }
      box(-.463,0,.01,.70,.52,.80,glass);
      for(const side of [-1,1])for(let i=0;i<6;i++){
        const x=-.375+i*.152, door=side===1&&(i===3||i===5);
        box(x,side*.441,door?.12:.129,.010,door?.26:.53,.82,glass);
        if(door)box(x,side*.449,.015,.012,.26,.82,"#a4b7b7");
      }
      box(-.14,0,.27,.47,.985,1,"#acbabc");
      for(const side of [-1,1]){
        box(-.01,side*.45,.85,.010,.39,.43,"#e5e7d5");
        box(.42,side*.485,.072,.03,.72,.83,"#37424a");
      }
    }else{
      for(const side of [-1,1]){
        box(.31,side*.444,.19,.011,.53,.84,glass);
        box(.405,side*.485,.055,.03,.66,.76,"#37424a");
      }
      box(-.19,0,.55,.86,.30,.40,"#768892");
      for(const side of [-1,1])box(-.20,side*.426,.55,.036,.38,.54,tint);
      box(-.465,0,.038,.87,.38,.54,tint);
      box(-.20,0,.46,.74,.40,.48,"#bc9a69");
    }
  }else{
    const rear=hatch?-.44:suv?-.43:-.29, roofRear=hatch?-.37:suv?-.35:-.21;
    const sills=ring(rear,.28,.426,low-.012);
    const top=ring(roofRear,.10,suv?.365:.347,taxi?.86:.95);
    loft([sills,top],[tint,"#597884"],false);
    const roof=ring(roofRear+.032,.08,suv?.345:.326,taxi?.91:1);
    loft([top,roof],[tint,tint]);
    for(const s of [-1,1]){
      f([[-.055,s*.428,low],[.002,s*.428,low],[-.018,s*(suv?.367:.349),taxi?.86:.95],[-.056,s*(suv?.367:.349),taxi?.86:.95]],tint);
      box(.158,s*.464,.065,.065,low-.012,low+.092,tint);
      box(-.12,s*.463,.13,.01,low-.11,low-.085,sunHex(tint,.73));
      if(taxi)box(-.098,s*.467,.22,.009,.32,.39,"#e4c770");
    }
    if(taxi){
      box(-.043,0,.16,.33,.909,1,"#ecd993");
      box(.040,0,.010,.20,.943,.970,"#745e3c");
    }
  }
  for(const side of [-1,1]){
    box(.493,side*.295,.014,.19,low*.62,low*.91,"#fff0c8");
    box(-.493,side*.316,.014,.15,low*.57,low*.87,"#c84543");
  }
  box(.493,0,.012,.32,low*.46,low*.63,"#414b50");
  box(-.492,0,.012,.22,low*.47,low*.61,"#e0dfcf");
}

function meshBoat(m,{type,length:L,widthBody:W,height:H,seed=0}){
  const {loft,face}=m;
  const box=(x,y,w,d,lo,hi,c)=>m.box(x*L,y*W,w*L,d*W,lo*H,hi*H,c);
  const profile=[[-.50,-.37],[-.43,-.47],[.12,-.50],[.34,-.32],[.50,0],[.34,.32],[.12,.50],[-.43,.47],[-.50,.37]];
  const hull=(x,y,z)=>profile.map(([u,v])=>[u*L*x,v*W*y,z*H]);
  const cruise=type==="cruise", taxi=type==="waterTaxi", swan=type==="swan";
  const deck=cruise?.23:taxi?.29:swan?.29:.45, stripe=cruise?"#285b83":taxi?"#e9a949":"#367887";
  loft([hull(.91,.76,0),hull(.99,.93,deck*.61),hull(1,1,deck)],
    [stripe,stripe,"#f0eee7"],true);
  if(swan){
    m.round(L*.37,W*.67,H*.26,H*.41,"#92b9ca",-.11*L,0,10);
    for(const side of [-1,1])box(-.10,side*.40,.57,.17,.26,.49,"#faf4e6");
    const neck=[[.29,.30],[.35,.51],[.33,.73],[.31,.90],[.36,.95]];
    loft(neck.map(([x,z])=>worldEllipse(L*.13,W*.26,8).map(([u,v])=>[u+x*L,v,z*H])),
      neck.map(()=>"#f9f4e7"));
    box(.433,0,.13,.17,.884,.956,"#d69c4a");
    for(const s of [-1,1])box(.388,s*.13,.022,.021,.934,.963,"#434144");
  }else if(cruise||taxi){
    const floors=cruise?[[deck,.57,.78,.66],[.57,.86,.58,.53]]:[[deck,.94,.63,.71]];
    for(const [bottom,top,length,width] of floors){
      box(-.065,0,length,width,bottom,top,"#526f7a");
      box(-.065,0,length+.026,width+.053,top-.054,top,"#edece3");
      box(-.065,0,length+.024,width+.038,bottom,bottom+.043,"#e5e6dc");
      for(const v of [-width*.503,width*.503])for(let j=0;j<(cruise?7:4);j++)
        box(-.065+length*((j+.5)/(cruise?7:4)-.5),v,.011,.021,bottom,top,"#ebe9df");
    }
    if(cruise){
      for(const side of [-1,1]){
        box(.337,side*.24,.236,.020,.34,.36,"#e8e9df");
        for(let j=0;j<4;j++)box(.22+j*.067,side*.237,.011,.022,deck,.355,"#f1ece1");
      }
      box(-.195,0,.123,.36,.853,1,"#d3ded9");
      box(-.195,0,.123,.37,.936,1,"#356589");
    }else box(-.06,0,.16,.43,.93,1,"#e5b54d");
  }else{
    box(-.10,0,.31,.60,deck-.03,.58,"#b99371");
    box(.06,0,.07,.65,.53,.65,"#d1cec4");
    face([[.122*L,-.31*W,.59*H],[.122*L,.31*W,.59*H],[.042*L,.27*W,H],[.042*L,-.27*W,H]],"#6d929a",true);
    box(-.459,0,.080,.25,.31,.61,seed%2?"#62676d":"#343942");
  }
}

function worldMovers(actors,n,figureParts){
  const mesh=worldMesh();
  for(const [u,v,id,from,kind] of perimeterPatches){
    if(n<from+23||n<cuts[1])continue;
    const m=model(mesh,(x,y,z)=>[x+u,y+v,z],{id});
    const shuttle=(phase,length,period)=>{
      const t=(n-from)/period+phase, f=t%1;
      return [(f<.5?f*2:2-f*2)*length-length/2,f<.5?1:-1];
    };
    if(kind==="river"){
      const [x,dir]=shuttle(0,54,414);
      meshBoat(m.shiftedModel(x,-24,.04,dir===1?0:PI),vehicle("motorboat"));
      for(let i=0;i<2;i++){
        const [x,dir]=shuttle(.34*i,35,443);
        meshPerson(m.shiftedModel(x+8,7,.28,-dir*PI/2),pedestrian.height,id+i,"walk",Math.sin(n*.25),dir);
      }
    }else if(kind==="city"){
      const [x,dir]=shuttle(.4,70,350);
      meshRoadVehicle(m.shiftedModel(x,dir>0?-2:2,.04,dir===1?0:PI),{...vehicle("taxi"),seed:1});
      for(let i=0;i<3;i++){
        const [x,dir]=shuttle(.23*i,58,515);
        meshPerson(m.shiftedModel(x,5.7,.01,-dir*PI/2),pedestrian.height,id+i,"walk",Math.sin(n*.25),dir);
      }
    }
  }
  if(n>=cuts[1])for(const cross of crossings){
    const open=crossingOpen(n,cross);
    for(const side of [-1,1]){
      const signal=model(mesh,(x,y,z)=>[cross.u+side*9.2+x,cross.v+side*11.8+y,z],{id:46});
      signal.box(.55,0,.36,.64,6.43,6.98,open?"#724e46":"#ef755b");
      signal.box(.55,0,.36,.64,5.56,6.11,open?"#8dde8f":"#416452");
      signal.box(0,.47,.64,.36,6.43,6.98,open?"#724e46":"#ef755b");
      signal.box(0,.47,.64,.36,5.56,6.11,open?"#8dde8f":"#416452");
    }
  }
  for(const {route,body,direction,moving} of actors){
    const [pX,pY]=body.p, c=Math.cos(body.angle),s=Math.sin(body.angle);
    const [x,y]=route.type?unproject(body.p):[];
    const project=route.type?(u,v,z)=>[x+u*c-v*s,y+u*s+v*c,body.z+z+(route.kind==="boat"?.16:.18)]:
      (u,v,z)=>unproject([pX+u*c-v*s,pY+u*s+v*c-(body.z+z+.18)],body.z+z+.18);
    const m=model(mesh,project,{id:route.id});
    const {box,round,loft,face}=m;
    const {kind,seed=0}=route,L=route.length??2.9,W=route.widthBody??1.8,H=body.height;
    const color=["#b9604a","#527e9f","#dba655","#779a61","#a38294"][seed%5];
    if(kind==="boat"){
      meshBoat(m,route);
      if(moving){
        const wet=route.basin??riverFoot;
        for(const side of [-1,1])for(let i=0;i<3;i++){
          const t=i*.24+(n%20)/100, x=-L*.49-W*t*2.1, y=side*W*(.24+t*.62);
          const z=route.basin?-.101:-.010;
          const wake=[[x,y,z],[x-W*.38,y+side*W*.14,z],
            [x-W*.26,y+side*W*.05,z],[x-W*.03,y-side*W*.04,z]];
          if(wake.every(p=>{const [u,v]=project(...p), xy=iso(u,v);return inPoly(xy,wet.foot)&&inPoly(xy,route.d.surface.foot);}))
            face(wake,i===0?"#edf1e3":"#d3e8e5",false);
        }
      }
    }else if(route.type){
      meshRoadVehicle(m,route);
    }else if(kind==="foot"||kind==="cross"){
      const role=route.role!=="walk"?route.role:seed%13===0?"umbrella":seed%5===0?"phone":seed%4===0?"shop":"walk";
      const stride=moving||role==="chat"?Math.sin(n/FPS*(role==="jog"?14:role==="chat"?2.1:9)+seed):0;
      const [a,b]=route.track, heading=route.heading??Math.atan2(b[1]-a[1],b[0]-a[0])-direction*PI/2;
      const hx=Math.cos(heading),hy=Math.sin(heading), shift=role==="dog"?-.48:0;
      meshPerson(model(mesh,(u,v,z)=>{
        const k=role==="child"?.84:1.10;
        return project((u*hx-v*hy)*k+shift,(u*hy+v*hx)*k,z);
      },{id:route.id}),H,seed,role,stride,seed%2?1:-1,figureParts?.get(route.id));
      if(route.role==="dog"){
        const {box}=m.scaledModel(.42);
        const x=1.14,s=direction,tint=seed%2?"#b6804f":"#e2c39a";
        box(x,0,1.72,.84,.60,1.55,tint);
        box(x+.91*s,.05,.73,.69,1.13,2.17,tint);
        box(x+1.25*s,.06,.37,.42,1.23,1.62,"#725041");
        box(x+.83*s,-.25,.27,.20,1.58,2.25,"#80573e");
        for(const u of [-.51,.51])for(const v of [-.27,.27])
          box(x+u+stride*v*.32,v,.21,.20,0,.83,tint);
        box(x-.96*s,0,.45,.16,1.43,1.82,tint);
        face([[shift+.08,0,H*.36],[shift+.12,0,H*.36],[(x+.57*s)*.42,.02,.61],[(x+.48*s)*.42,.02,.61]],"#6a5444",false);
      }
    }else if(kind==="cycle"){
      for(const x of [-L*.27,L*.28]){
        box(x,0,L*.20,W*.21,.06,H*.33,"#46433d");
        box(x,0,L*.14,W*.27,H*.13,H*.25,"#dbcdb4");
      }
      box(0,0,L*.65,W*.35,H*.26,H*.41,color);
      box(-.35,0,L*.28,W*.70,H*.45,H*.78,color);
      round(.91,W*.71,H*.77,H,"#c59970",.3,0,8);
      box(L*.23,0,.24,W*.58,H*.48,H*.54,"#d0b28e");
      round(.94,W*.74,H*.91,H,seed%2?"#b75c49":"#e1c47f",.32,0,8);
    }else{
      const low=H*.30, tint="#438b79";
      box(0,0,L*.90,W*.84,.45,low,tint);
      box(-L*.05,0,L*.81,W*.77,low,H*.83,"#7599ab");
      box(-L*.05,0,L*.83,W*.80,H*.83,H,tint);
      for(let i=1;i<5;i++)box(-L*.05+(i/5-.5)*L*.81,0,.18,W*.79,low,H*.83,tint);
      for(const x of [-L*.27,L*.26])box(x,0,L*.14,W*.94,.055,H*.24,"#4a443d");
      for(const x of [-L*.27,L*.26])for(const v of [-W*.475,W*.475])
        box(x,v,L*.048,.075,H*.11,H*.19,"#b8ad9b");
      for(const v of [-W*.24,W*.24]){
        box(L*.451,v,.14,W*.19,low*.57,low*.84,"#f4dfaa");
        box(-L*.451,v,.14,W*.13,low*.56,low*.82,"#a74540");
      }
      for(const v of [-W*.424,W*.424])box(0,v,L*.85,.061,low*.70,low*.83,"#d6bc70");
    }
  }
  const d=districts[7];
  if(n>=d.end){
    const span=bridges[banpoBridge];
    for(let j=3;j<30;j++){
      const middle=pointAt(span,j/34), p=[middle[0]+3.9,middle[1]+2.14];
      const dx=16+Math.sin(n/FPS*4+j*.38)*4.9, q=[p[0]+dx,p[1]+dx*slope];
      if(!inPoly(q,water)||!inPoly(q,d.surface.foot))continue;
      const a=unproject(p),b=unproject(q);
      const colors=["#d485a7","#f0bc70","#e5d68c","#91c4bb","#86b8d7","#bc9dce"];
      const at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(8,.16,t)+8*Math.sin(PI*t)];
      for(let i=0;i<7;i++){
        const A=at(i/7),B=at((i+1)/7);
        worldFace(mesh,[A,B,[B[0]+.79,B[1],B[2]],[A[0]+.79,A[1],A[2]]],colors[Math.floor(j/3)%colors.length],{id:47,outline:false});
      }
    }
  }
  return mesh;
}

function checkWorldVisibility(camera,statics,movers,n,pick){
  const factor=canvas.width/W, tileSize=24, bins=new Map();
  const screen=([u,v,z])=>[(camera.x+(u-v)*camera.zoom)*factor,
    (camera.y+((u+v)*slope-z)*camera.zoom)*factor,u+v];
  const actors=movers.triangles.filter(t=>t.id>=4096).map(t=>({...t,p:t.points.map(screen)}));
  const layers=[...statics.flatMap(([,m])=>m.triangles.filter(t=>t.to<=n).map(t=>({...t,p:t.points.map(screen)}))),
    ...actors,...movers.triangles.filter(t=>t.id<4096).map(t=>({...t,p:t.points.map(screen)}))];
  for(const t of layers){
    const [x0,y0,x1,y1]=bbox(t.p);
    if(x1<0||y1<0||x0>=canvas.width||y0>=canvas.height)continue;
    for(let y=Math.floor(Math.max(0,y0)/tileSize);y<=Math.floor(Math.min(canvas.height-1,y1)/tileSize);y++){
      for(let x=Math.floor(Math.max(0,x0)/tileSize);x<=Math.floor(Math.min(canvas.width-1,x1)/tileSize);x++){
        const k=x+1000*y;
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(t);
      }
    }
  }
  const seen=new Set();
  let visible=0,hidden=0;
  for(const candidate of actors){
    const x=Math.floor(candidate.p.reduce((s,p)=>s+p[0],0)/3);
    const y=Math.floor(candidate.p.reduce((s,p)=>s+p[1],0)/3);
    if(x<0||y<0||x>=canvas.width||y>=canvas.height||seen.has(x+y*canvas.width))continue;
    const ray=[x+.5,y+.5], best=new Map(), border=[];
    for(const tri of bins.get(Math.floor(x/tileSize)+1000*Math.floor(y/tileSize))??[]){
      const [a,b,c]=tri.p, area=turn(a,b,c);
      if(Math.abs(area)<.00001)continue;
      const u=turn(ray,b,c)/area,v=turn(a,ray,c)/area,w=1-u-v;
      const depth=u*a[2]+v*b[2]+w*c[2];
      const edge=Math.abs(area)*Math.min(u/dist(b,c),v/dist(c,a),w/dist(a,b));
      if(Math.abs(edge)<.06)border.push({depth,id:tri.id});
      if(edge<0)continue;
      if(depth>(best.get(tri.id)?.depth??-Infinity)){
        const dx=((b[1]-c[1])*(a[2]-c[2])+(c[1]-a[1])*(b[2]-c[2]))/area;
        const dy=((c[0]-b[0])*(a[2]-c[2])+(a[0]-c[0])*(b[2]-c[2]))/area;
        best.set(tri.id,{depth,edge,dx,dy});
      }
    }
    const hits=[...best.entries()].sort((a,b)=>b[1].depth-a[1].depth);
    if(!best.has(candidate.id)||!hits.length||hits[0][1].edge<.06||
      border.some(t=>t.id!==hits[0][0]&&t.depth>=hits[0][1].depth-.007)||
      hits.slice(1).some(([,t])=>{
        const top=hits[0][1];
        return top.depth-t.depth<.007+(Math.abs(top.dx-t.dx)+Math.abs(top.dy-t.dy))/32;
      }))continue;
    seen.add(x+y*canvas.width);
    const expected=hits[0][0], actual=pick(x,y);
    if(expected!==actual)throw new Error(`World depth mismatch at frame ${n}, pixel ${x},${y}: ${expected} != ${actual}; ${JSON.stringify(hits.slice(0,3))}`);
    if(expected===candidate.id)visible++;
    else if(expected<4096)hidden++;
  }
  return {visible,hidden};
}
