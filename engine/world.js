"use strict";

const PI = Math.PI, tau = 2*PI;
const mix = (a,b,t) => a+(b-a)*t;
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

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
