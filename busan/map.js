"use strict";

const busanFps=30;
const busanCuts=[0,65,260,390,520,650,780,910,1040,1170,1300,1430,1560];
const busanVisit=["E",null,"F","C","B","A","D","G","H","I","E",null];
const busanTour={
  A:[3.02,.63],B:[2.83,.60],C:[2.99,.61],D:[2.88,.60],E:[2.99,.60],
  F:[2.87,.64],G:[3.02,.62],H:[2.98,.62],I:[3.03,.60]
};
const busanCanvas=document.querySelector("#atlas");
const busanMode=new URLSearchParams(location.search);
const busanExport=busanMode.has("render"),busanLive=!busanExport&&busanMode.has("live");
if(busanLive){
  busanCanvas.width=960;
  busanCanvas.height=540;
}
let busanRenderer,busanScene,busanMeshes,busanOutskirts,busanData;

function busanView(key,n){
  if(key===null)return {x:640,y:358,zoom:n>=1430?1.10:1.04};
  const [ox,oy]=busanSlots[key].map(v=>v*busanPitch),[x,y]=busanIso([ox,oy]);
  const [zoom,cy]=busanTour[key];
  return {x:640-x*zoom,y:720*cy-y*zoom,zoom};
}

function busanDraw(n,{picking=false,key=busanVisit[busanCuts.findIndex(c=>c>n)-1],camera=busanView(key,n),preview=false}={}){
  const statics=n<65?busanMeshes.filter(([i])=>i===5):busanMeshes;
  const perimeter=worldMesh();
  if(key===null)busanPerimeterMotion(perimeter,busanOutskirts.routes,n);
  const movers=busanMovers(busanScene,n,key,perimeter.vertices,preview);
  busanRenderer.draw(statics,movers,n,camera,picking);
  return camera;
}

function busanPixel(point,camera){
  const [x,y]=busanIso(point);
  return [(camera.x+x*camera.zoom)*1.5,(camera.y+y*camera.zoom)*1.5];
}

function busanCheck(condition,message){
  if(!condition)throw new Error(message);
}

function busanCheckGeometry(){
  const area=tris=>tris.reduce((a,t)=>a+Math.abs(turn(...t))/2,0);
  const report={};
  for(const d of busanScene){
    const {key,buildings,landmarks,mesh}=d;
    const {land,sea,roads}=busanData[key];
    busanCheck(Math.abs(area(land)+area(sea)-154**2)<.17,`Slab area: ${key}`);
    busanCheck(land.every(t=>t.every(p=>p[2]>=busanSea)),`Terrain below sea: ${key}`);
    const water=mesh.triangles.filter(t=>t.slabWater);
    busanCheck(Math.abs(area(water.map(t=>t.points))-area(sea))<.01&&water.every(t=>t.points.every(([x,y,z])=>
      Math.abs(x-d.origin[0])<=77&&Math.abs(y-d.origin[1])<=77&&z===busanSea)),`Wet surface outside slab: ${key}`);
    busanCheck(roads.length>0&&landmarks.length>0,`Missing road or landmark: ${key}`);
    for(const b of buildings){
      const [lo,hi]=busanTerrainRange(b.x,b.y,b.w,b.d,land);
      busanCheck(Number.isFinite(hi)&&b.base>hi&&b.min===lo,`Terrain through building in ${key}`);
    }
    report[key]={water:water.length,foundations:buildings.length};
  }
  busanCheck(Math.max(...busanData.A.land.flat().map(p=>p[2]))>30,"Geumjeongsan terrain lost its peak");
  const edge=busanPitch+busanHalf;
  const chunks=busanPerimeterSites.map(([,x,y,w,d])=>[x-w*.543,y-d*.543,x+w*.543,y+d*.543]);
  busanCheck(chunks.every(([x,y,u,v],i)=>(u<-edge||x>edge||v<-edge||y>edge)&&
    chunks.slice(i+1).every(([a,b,c,d])=>u<a||x>c||v<b||y>d)),"Perimeter piece is not detached");
  for(const [key,type] of [["D","cruise"],["D","fishing"],["F","yacht"],["E","bus"]])
    busanCheck(busanScene.find(d=>d.key===key).routes.some(r=>r.type===type&&(key!=="E"||r.category==="bridge")),
      `Missing ${type} in ${key}`);
  return report;
}

function busanCheckMotion(){
  const counts={foot:0,road:0,bridge:0,boat:0};
  let wraps=0,roadPairs=0;
  for(const {key,terrain,sea,pavement,routes,unit,bridgePath} of busanScene){
    for(const route of routes){
      const {category,length,widthBody,height}=route;
      if(category==="foot")busanCheck(Math.abs(height/unit-1.72)<1e-8,`Figure scale in ${key}`);
      if(category==="bridge")busanCheck(length/unit>4&&widthBody/unit<2.6,"Bridge vehicle scale");
      let previous,previousTime=0;
      for(let n=0;n<1560;n++){
        const pose=busanMoverPose(route,n);
        const [x,y,z,heading,visible=true]=pose;
        busanCheck(pose.slice(0,4).every(Number.isFinite)&&Math.max(Math.abs(x),Math.abs(y))<=77,`Invalid path in ${key}`);
        if(category==="boat"){
          const l=length*.485,w=widthBody*.475,c=Math.cos(heading),s=Math.sin(heading);
          const hull=worldRect(2*l,2*w);
          busanCheck(z>=busanSea&&hull.every(([u,v])=>sea(x+u*c-v*s,y+u*s+v*c)!==null),`Hull on land in ${key}`);
          if(previous){
            busanCheck(Math.hypot(x-previous[0],y-previous[1])<.28&&
              Math.cos(heading-previous[3])>.97,`Boat discontinuity in ${key} (${route.type} at ${n})`);
            if(previousTime>(n/route.period+route.phase)%1)wraps++;
          }
        }else if(category==="road"){
          const roadZ=pavement.get(route.roadId)(pose,length,widthBody);
          busanCheck(roadZ!==null&&Math.abs(z-roadZ-busanPavementClearance)<1e-6,
            `Vehicle off or under pavement in ${key} (${route.type} at ${n})`);
          if(previous){
            const step=Math.hypot(x-previous[0],y-previous[1]);
            busanCheck(step<=4*route.roadLength/route.period+.25&&Math.cos(heading-previous[3])>0,
              `Road vehicle discontinuity in ${key} (${route.type} at ${n})`);
            roadPairs++;
          }
        }else if(category==="foot"){
          busanCheck(z-(terrain(x,y)??Infinity)>.02,`Figure left land in ${key}`);
        }else if(category==="bridge"){
          busanCheck(bridgePath&&Math.abs(z-3.32)<1e-6,`Vehicle left Gwangan deck in ${key}`);
        }
        counts[category]+=Number(visible);
        previous=pose;previousTime=(n/route.period+route.phase)%1;
      }
    }
  }
  busanCheck(wraps>10,"No repeat boat turns exercised");
  busanCheck(roadPairs>0,"No road vehicle continuity samples");
  busanCheck(busanScene.find(d=>d.key==="A").routes.some(r=>r.category==="road"&&r.type==="bus"),
    "Missing Geumjeongsan bus to check against pavement");
  return {frames:1560,counts,boatWraps:wraps,roadPairs};
}

function busanCheckBridgeReveal(){
  const district=busanScene.find(d=>d.key==="E");
  const bridge=district.landmarks.find(l=>l.type==="bridge");
  const deck=district.mesh.triangles.filter(t=>t.id===bridge.id);
  const ready=Math.max(...deck.map(t=>t.to));
  const ids=new Set(district.routes.filter(r=>r.category==="bridge").map(r=>r.id));
  const count=n=>{
    const {vertices}=busanMovers([district],n,"E"),seen=new Set();
    for(let i=15;i<vertices.length;i+=16)if(ids.has(vertices[i]))seen.add(vertices[i]);
    return seen.size;
  };
  for(let n=district.start;n<ready;n++)busanCheck(count(n)===0,`Bridge traffic before deck reveal at ${n}`);
  const traffic=count(ready);
  busanCheck(traffic>0,"Bridge traffic did not start when the deck finished revealing");
  return {ready,traffic};
}

function busanCheckPavement(){
  const strip=(left,right)=>{
    const a=[left,-1,2+left],b=[right,-1,2+right],c=[right,1,2+right],d=[left,1,2+left];
    return [[a,b,c],[a,c,d]];
  };
  const pose=[0,0,0,0];
  const intact=busanPavement([...strip(-1,.35),...strip(.35,1)]);
  const gap=busanPavement([...strip(-1,.3),...strip(.4,1)]);
  const upper=busanPavement(strip(-1,1).map(tri=>tri.map(([x,y,z])=>[x,y,z+4])));
  busanCheck(Math.abs((intact(pose,2,2)??0)-3)<1e-9,"Pavement height is not the highest overlapping surface");
  busanCheck(gap(pose,2,2)===null,"Footprint crossing an internal pavement gap was accepted");
  busanCheck(Math.abs((upper(pose,2,2)??0)-7)<1e-9,"Stacked road did not retain its own height");
  return {groundHeight:3,overpassHeight:7,gapRejected:true};
}

function busanCheckVisibility(){
  const visible={};
  for(const d of busanScene){
    const n=busanCuts[busanVisit.lastIndexOf(d.key)]+45;
    busanDraw(n,{picking:true});
    for(const l of d.landmarks){
      const pixels=busanRenderer.countId(l.id,[0,0,1920,1080]);
      busanCheck(pixels>=3,`Landmark not visible in tour: ${l.name} (${pixels})`);
      visible[l.name]=pixels;
    }
  }
  const occlusion=(()=>{
    const mesh=worldMesh();
    const add=(id,x)=>worldFace(mesh,[[x-9,x-9,x*1.096],[x+9,x-9,x*1.096],
      [x+9,x+9,x*1.096],[x-9,x+9,x*1.096]],"#b9b3a4",{id});
    add(16401,24);add(16400,0);
    busanRenderer.draw([],mesh,0,{x:640,y:360,zoom:2},true);
    return busanRenderer.countId(16400,[952,532,968,548])===0&&
      busanRenderer.countId(16401,[952,532,968,548])===256;
  })();
  busanCheck(occlusion,"Back object was not depth-occluded");
  return {landmarkPixels:visible,occlusion};
}

function busanCheckBoatPixels(){
  let tested=0,positive=0,adjacent=0;
  for(const d of busanScene){
    const routes=d.routes.filter(r=>r.category==="boat");
    if(!routes.length)continue;
    const n=busanCuts[busanVisit.lastIndexOf(d.key)]+59;
    const previous=new Map();
    for(let i=0;i<5;i++){
      const camera=busanDraw(n+i,{picking:true});
      for(const r of routes){
        const [x,y,z]=busanMoverPose(r,n+i),[u,v]=busanPixel([x+d.origin[0],y+d.origin[1],z],camera);
        const radius=Math.ceil((r.length+r.height+3)*camera.zoom*1.5);
        if(u-radius<0||v-radius<0||u+radius>=1920||v+radius>=1080)continue;
        const pixels=busanRenderer.countId(r.id,[Math.floor(u)-radius,Math.floor(v)-radius,
          Math.ceil(u)+radius,Math.ceil(v)+radius]);
        const before=previous.get(r.id);
        busanCheck(!(before>=5&&pixels===0),`Boat dropped out in ${d.key} at frame ${n+i}`);
        tested++;positive+=Number(pixels>0);adjacent+=Number(before>0&&pixels>0);
        previous.set(r.id,pixels);
      }
    }
  }
  busanCheck(positive>=20&&adjacent>=16,"Too few on-screen boats for the continuity check");
  return {tested,positive,adjacent};
}

function busanLabeledWide(){
  const camera=busanDraw(1495);
  const image=document.createElement("canvas");
  image.width=2520;image.height=1330;
  const ctx=image.getContext("2d");
  ctx.fillStyle="#f2ece3";ctx.fillRect(0,0,image.width,image.height);
  ctx.drawImage(busanCanvas,300,110);
  const labels=[...busanScene.flatMap(d=>d.landmarks),...busanOutskirts.routes.filter(r=>r.name)]
    .map(l=>{
      const [x,y]=busanPixel(l.point,camera);
      return {name:l.name,point:[x+300,y+110]};
    });
  ctx.font="30px Gowun";
  ctx.lineWidth=1.45;
  for(const side of [-1,1]){
    const group=labels.filter(({point:[x,y]})=>x<1260||(x===1260&&y<650)?side===-1:side===1)
      .sort((a,b)=>a.point[1]-b.point[1]);
    for(const [i,{name,point:[x,y]}] of group.entries()){
      const baseline=232+i*860/Math.max(1,group.length-1);
      const edge=side<0?288:2232,textX=side<0?271:2249,elbow=side<0?349:2171;
      ctx.strokeStyle="#66756f";
      ctx.beginPath();ctx.moveTo(edge,baseline);ctx.lineTo(elbow,baseline);ctx.lineTo(x,y);ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,3.1,0,tau);ctx.fillStyle="#47626a";ctx.fill();
      ctx.textAlign=side<0?"right":"left";ctx.textBaseline="middle";
      ctx.fillStyle="#322e29";ctx.fillText(name,textX,baseline);
    }
  }
  ctx.textAlign="center";ctx.fillStyle="#36494c";ctx.font="40px Gowun";
  ctx.fillText("부산 · 아홉 곳의 풍경",1260,77);
  return image.toDataURL("image/png").split(",")[1];
}

function busanReviewFrame(key){
  const i=busanVisit.lastIndexOf(key);
  const n=key===null?1495:busanCuts[i]+57;
  const camera=busanDraw(n);
  const positions=busanScene.find(d=>d.key===key)?.landmarks.map(l=>[l.name,busanPixel(l.point,camera)]);
  return {frame:n,positions,png:busanCanvas.toDataURL("image/png").split(",")[1]};
}

if(busanExport||busanLive)busanCanvas.hidden=false;
window.atlas=busanExport||busanLive?{
  fps:busanFps,totalFrames:busanCuts.at(-1),
  ready:Promise.all([
    fetch("geography.json").then(response=>{
      if(!response.ok)throw new Error("Generate geography.json using prepare-geography.py");
      return response.json();
    }),
    document.fonts.load("26px Gowun",Object.values(busanLandmarks).flat().map(p=>p[0]).join(" "))
  ]).then(([data,fonts])=>{
    busanCheck(fonts.length===1,"Gowun Dodum did not load");
    busanData=data;
    busanRenderer=createWorld(busanCanvas);
    busanScene=Object.entries(data).map(([key,d],i)=>busanDistrict(key,d,i+1));
    for(const d of busanScene){
      d.routes=busanActorRoutes(d);
      for(const route of d.routes)busanMoverTemplate(route,busanLive);
    }
    busanOutskirts=busanPerimeter();
    busanMeshes=busanScene.map((d,i)=>[i+1,d.mesh]);
    busanMeshes.push([0,busanOutskirts.mesh]);
    for(const [id,mesh] of busanMeshes)busanRenderer.upload(id,mesh);
    busanDraw(0);
  }),
  capture(start,count){
    return Array.from({length:count},(_,i)=>{
      busanDraw(start+i);
      return busanCanvas.toDataURL("image/jpeg",.94).split(",")[1];
    });
  },
  checks:{
    geometry:busanCheckGeometry,motion:busanCheckMotion,visibility:busanCheckVisibility,
    boatPixels:busanCheckBoatPixels,bridgeReveal:busanCheckBridgeReveal,pavement:busanCheckPavement
  },
  review:{wide:busanLabeledWide,frame:busanReviewFrame}
}:undefined;

if(busanLive){
  document.querySelector("#controls").hidden=false;
  const play=document.querySelector("#play"),seek=document.querySelector("#seek"),clock=document.querySelector("#clock");
  seek.max=atlas.totalFrames-1;
  let playing=true,last=0,start=null;
  const stamp=n=>"0:"+String(Math.floor(n/busanFps)).padStart(2,"0");
  function display(n){
    last=n;seek.value=n;clock.value=stamp(n)+" / "+stamp(atlas.totalFrames);
    busanDraw(n,{preview:true});
  }
  function loop(ms){
    if(playing){
      if(start===null)start=ms-last*1000/busanFps;
      const n=Math.floor((ms-start)*busanFps/1000)%atlas.totalFrames;
      if(n!==last)display(n);
    }
    requestAnimationFrame(loop);
  }
  play.onclick=()=>{playing=!playing;start=null;play.textContent=playing?"Pause":"Play";};
  seek.oninput=()=>{start=null;display(Number(seek.value));};
  window.atlas.ready.then(()=>{display(0);requestAnimationFrame(loop);}).catch(error=>{clock.value=error.message;});
}else if(!busanExport){
  const video=document.querySelector("#episode");
  video.src="busan-in-miniature.mp4";
  video.hidden=false;
}
