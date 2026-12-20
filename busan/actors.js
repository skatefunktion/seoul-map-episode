"use strict";

function busanOval(x,y,length,radius,heading,t){
  const circle=(cx,a)=>[cx+radius*Math.cos(a),radius*Math.sin(a),a+PI/2];
  const straight=length*2,arc=PI*radius,perimeter=2*(straight+arc);
  let d=((t%1+1)%1)*perimeter;
  let p;
  if(d<straight)p=[-length+d,-radius,0];
  else if((d-=straight)<arc)p=circle(length,d/radius-PI/2);
  else if((d-=arc)<straight)p=[length-d,radius,PI];
  else p=circle(-length,PI/2+(d-straight)/radius);
  const [u,v,a]=p,c=Math.cos(heading),s=Math.sin(heading);
  return [x+u*c-v*s,y+u*s+v*c,a+heading];
}

function busanRoadLoop(path,from,to,radius,t){
  const turnTime=.06,reach=.9/path.length;
  const center=f=>{
    const a=busanAt(path,f-reach),b=busanAt(path,f+reach),p=busanAt(path,f);
    return [.5*p[0]+.25*(a[0]+b[0]),.5*p[1]+.25*(a[1]+b[1]),p[2],
      Math.atan2(b[1]-a[1],b[0]-a[0])];
  };
  const atStart=t<.25||t>.75,edge=atStart?from:to;
  const f=t<.25?t:t>.75?t-1:t-.5;
  if(Math.abs(f)<=turnTime){
    const [x,y,z,h]=center(edge),a=h+(atStart?-PI/2:PI/2)-(f+turnTime)*PI/(2*turnTime);
    return [x+radius*Math.cos(a),y+radius*Math.sin(a),z,a-PI/2];
  }
  const straightTime=.5-2*turnTime;
  const forward=t<.5,u=((t%.5)-turnTime)/straightTime;
  const slope=Math.min(1,radius*PI*straightTime/(2*turnTime*(to-from)*path.length));
  const progress=mix(u*u*(3-2*u),u,slope);
  const [x,y,z,h]=center(mix(from,to,forward?progress:1-progress));
  const side=forward?radius:-radius;
  return [x-Math.sin(h)*side,y+Math.cos(h)*side,z,h+(forward?0:PI)];
}

function busanOnPavement(pavement,[x,y,z,h],length,width){
  const c=Math.cos(h),s=Math.sin(h);
  for(const u of [-length/2,0,length/2])for(const v of [-width/2,0,width/2])
    if(pavement(x+u*c-v*s,y+u*s+v*c)===null)return false;
  return true;
}

function busanPavedLoop(path,pavement,length,width,period,phase){
  const halfRoad=path.width/2-.025;
  if(halfRoad<=length/2)return null;
  const maxRadius=Math.min(.32,Math.sqrt(halfRoad**2-(length/2)**2)-width/2);
  if(maxRadius<=0)return null;
  const candidates=[[.12,.88]];
  const parts=16;
  for(let span=parts-1;span>=1&&span/parts*path.length>=Math.max(3,4*length);span--)
    for(let i=0;i<=parts-span;i++)candidates.push([.05+.9*i/parts,.05+.9*(i+span)/parts]);
  for(const scale of [1,.75,.5])for(const [from,to] of candidates){
    const radius=maxRadius*scale;
    const at=t=>busanRoadLoop(path,from,to,radius,t);
    let safe=true;
    for(let i=0;i<period*2;i++){
      if(!busanOnPavement(pavement,at((i/(period*2)+phase)%1),length,width)){
        safe=false;
        break;
      }
    }
    if(safe)return {at,length:(to-from)*path.length};
  }
  return null;
}

function busanActorRoutes(district){
  const {key,unit,terrain,sea,roadFollow,pavement,bridgePath,landmarks,buildings}=district;
  const rng=busanRandom(key.charCodeAt(0)*249);
  const routes=[];
  const add=(category,type,meters,at,period,phase)=>{
    const id=(key.charCodeAt(0)-64)*1000+routes.length+100;
    const [length,widthBody,height]=meters.map(v=>v*unit);
    routes.push({id,category,type,length,widthBody,height,at,period,phase,seed:id,livery:key==="E"?0:1});
  };
  const laneZ=(at,bridge,frame)=>{
    const [x,y,z,heading]=at(frame);
    return [x,y,bridge?z+.035:Math.max(z,(terrain(x,y)??0)+.145),heading];
  };
  const separated=[];
  for(const [j,path] of [...roadFollow].sort((a,b)=>b.length-a.length).entries()){
    const [x,y]=busanAt(path,.48);
    if(separated.length>=5||separated.some(([u,v])=>Math.hypot(x-u,y-v)<16))continue;
    const type=j%5===0?"bus":j%3===0?"taxi":"hatch";
    const meters=type==="bus"?[11.0,2.48,3.2]:[4.45,1.78,1.53];
    const period=330+j%7*30,phase=rng();
    const loop=busanPavedLoop(path,pavement,meters[0]*unit,meters[1]*unit,period,phase);
    if(!loop)continue;
    separated.push([x,y]);
    add("road",type,meters,t=>laneZ(loop.at,false,t),period,phase);
    routes.at(-1).roadLength=loop.length;
  }
  if(bridgePath)for(const direction of [-1,1])for(let i=0;i<4;i++){
    const type=i===0?"bus":i===3?"taxi":"suv";
    const meters=type==="bus"?[11.0,2.48,3.2]:[4.69,1.87,1.62];
    add("bridge",type,meters,t=>{
      const v=direction===1?t:1-t;
      const p=busanAt(bridgePath,v,direction*.63);
      return [p[0],p[1],p[2]+.020,p[3]+(direction===1?0:PI),Math.min(v,1-v)>.009];
    },380,i/4+(direction===1?.03:.14));
  }
  const types={
    C:[["fishing",[14,4.2,4.3]]],
    D:[["cruise",[66,12.8,11.8]],["fishing",[22,5.1,5.0]],["fishing",[14,4.2,4.6]]],
    E:[["cruise",[56,10.2,10.0]],["yacht",[17,4.5,12.4]]],
    F:[["yacht",[24,5.5,15]],["yacht",[17,4.5,12.4]],["waterTaxi",[17,5.2,4.0]]],
    H:[["cruise",[53,11,9.4]],["fishing",[16,4.8,4.7]]],
    I:[["fishing",[18,4.8,4.5]],["waterTaxi",[17,5.2,4.0]]]
  }[key]??[];
  const waterways=[];
  for(const [i,[type,meters]] of types.entries()){
    for(let j=0;j<900;j++){
      const x=(rng()-.5)*132,y=(rng()-.5)*132,a=rng()*PI;
      const length=(type==="cruise"?13:8)+rng()*4,radius=type==="cruise"?4.8:3;
      if(waterways.some(([u,v,r])=>Math.hypot(x-u,y-v)<r+length+5))continue;
      if(bridgePath&&bridgePath.points.some(([u,v])=>Math.hypot(x-u,y-v)<length+radius+5))continue;
      const orbit=t=>busanOval(x,y,length,radius,a,t);
      const clearance=1+meters[0]*unit/2;
      if(!Array.from({length:90},(_,n)=>orbit(n/90)).every(([u,v])=>
        [[u,v],[u+clearance,v],[u-clearance,v],[u,v+clearance],[u,v-clearance]].every(p=>sea(...p)!==null)))continue;
      waterways.push([x,y,length]);
      add("boat",type,meters,t=>{
        const [u,v,h]=orbit(t);return [u,v,busanSea+.035,h];
      },(type==="cruise"?790:660)+i*89,rng());
      break;
    }
  }
  const signed=(x,y)=>buildings.every(b=>Math.abs(b.x-x)>b.w/2+.26||Math.abs(b.y-y)>b.d/2+.26);
  for(const l of landmarks){
    const [x,y]=l.point;
    const u=x-district.origin[0],v=y-district.origin[1],spread=l.r>0?l.r+4:12;
    const walks=[];
    for(let j=0;j<210&&walks.length<12;j++){
      const a=u+(rng()-.5)*spread*2.5,b=v+(rng()-.5)*spread*2;
      if(walks.some(([p,q])=>Math.hypot(a-p,b-q)<1.0))continue;
      const len=.75+rng()*1.1,angle=rng()*tau;
      const f=t=>busanOval(a,b,len,.26,angle,t);
      const samples=Array.from({length:72},(_,i)=>f(i/72));
      if(!samples.every(([p,q])=>signed(p,q)&&
        [[p,q],[p-.16,q],[p+.16,q],[p,q-.16],[p,q+.16]].every(pos=>terrain(...pos)!==null)))continue;
      const zs=samples.map(([p,q])=>terrain(p,q));
      if(Math.max(...zs)-Math.min(...zs)>.85)continue;
      walks.push([a,b]);
      add("foot",j%9===0?"jog":"walk",[.44,.35,1.72],t=>{
        const [p,q,h]=f(t);return [p,q,terrain(p,q)+.03,h];
      },140+j%8*27,rng());
    }
  }
  return routes;
}

function busanMoverPose(route,frame){
  return route.at((frame/route.period+route.phase)%1);
}

function busanActorVisible(district,route,n){
  return n>=district.start+46&&(route.category!=="bridge"||n>=district.bridgeReady);
}

function busanBoat(m,route){
  if(route.type!=="yacht"&&route.type!=="fishing"){
    meshBoat(m,route);
    return;
  }
  const {length:l,widthBody:w,height:h}=route;
  meshBoat(m,{...route,type:"dinghy",height:h*(route.type==="yacht"?.30:.80)});
  if(route.type==="yacht"){
    m.box(0,0,l*.024,w*.055,.14*h,h,"#727e7d");
    for(const s of [-1,1]){
      m.face([[-l*.32,s*.007,h*.22],[0,s*.007,h*.22],[0,s*.007,.96*h]],
        s===1?"#ebe6d7":"#eee9de");
      m.face([[.035*l,s*.01,h*.25],[.37*l,s*.01,h*.24],[.045*l,s*.01,.82*h]],"#f1e9d5");
    }
  }else{
    m.box(-l*.13,0,l*.20,w*.69,h*.34,h*.52,"#dbd1b2");
    m.box(-l*.24,0,l*.19,w*.60,h*.51,h*.74,"#92abaf");
    m.box(-l*.24,0,l*.21,w*.66,h*.74,h*.79,"#ebe9dc");
    m.box(l*.03,0,l*.021,w*.055,.31*h,h,"#675f52");
    m.box(l*.12,0,l*.20,w*.051,.83*h,.87*h,"#b8a17b");
  }
}

function busanPreviewActor(m,{type,category,length:l,widthBody:w,height:h,seed}){
  if(category==="foot"){
    m=m.asFigure();
    m.box(0,0,h*.23,h*.23,h*.77,h,"#d2ad89");
    m.box(0,0,h*.32,h*.28,h*.34,h*.76,["#b75c51","#6e9ba3","#cea66c"][seed%3]);
    for(const s of [-1,1])m.box(0,s*h*.07,h*.12,h*.11,0,h*.37,"#5a6771");
  }else if(category==="boat"){
    m.loft([[.77,0],[1,.30]].map(([k,z])=>[
      [-.48*l*k,-.44*w*k,z*h],[.24*l*k,-.48*w*k,z*h],[.49*l*k,0,z*h],
      [.24*l*k,.48*w*k,z*h],[-.48*l*k,.44*w*k,z*h]
    ]),["#5d8e9a","#d9dfd6"]);
    if(type==="yacht"){
      m.face([[-.36*l,0,.30*h],[0,0,.30*h],[0,0,h]],"#f3efdf");
    }else m.box(-l*.13,0,l*.46,w*.69,h*.30,h,"#e4dfd0");
  }else{
    const bus=type==="bus";
    const tint=bus?"#57844f":["#598092","#bdaca2","#c47460"][seed%3];
    m.box(0,0,l,w,h*.13,h*(bus?1:.58),tint);
    m.box(bus?0:-l*.08,0,l*(bus?.91:.48),w*.86,h*.55,h*.91,"#708995");
    for(const x of [-l*.28,l*.28])m.box(x,0,l*.18,w,0,h*.22,"#3e4547");
  }
}

const busanPreviewMeshes=new WeakMap();
function busanPreviewMovers(scene,n,only,mesh){
  const batches=[];
  let size=mesh.vertices.length;
  for(const district of scene){
    if(only&&district.key!==only)continue;
    for(const route of district.routes){
      if(!busanActorVisible(district,route,n))continue;
      const [x,y,z,a,visible=true]=busanMoverPose(route,n);
      if(!visible)continue;
      let vertices=busanPreviewMeshes.get(route);
      if(!vertices){
        const local=worldMesh();
        busanPreviewActor(model(local,(u,v,h)=>[u,v,h],{id:route.id}),route);
        vertices=new Float32Array(local.vertices);
        busanPreviewMeshes.set(route,vertices);
      }
      batches.push([district.origin[0]+x,district.origin[1]+y,z,a,vertices,
        route.category==="foot"?route.height*.15*Math.sin(n*.28+route.seed):0]);
      size+=vertices.length;
    }
  }
  const packed=new Float32Array(size);
  packed.set(mesh.vertices);
  let at=mesh.vertices.length;
  for(const [x,y,z,a,vertices,stride] of batches){
    packed.set(vertices,at);
    const c=Math.cos(a),s=Math.sin(a),leg=12*3*16;
    for(let i=0;i<vertices.length;i+=16){
      const u=vertices[i]+(i>=2*leg?(i<3*leg?-stride:stride):0),v=vertices[i+1];
      packed[at+i]=x+u*c-v*s;
      packed[at+i+1]=y+u*s+v*c;
      packed[at+i+2]=z+vertices[i+2];
    }
    at+=vertices.length;
  }
  return {vertices:packed};
}

function busanMovers(scene,n,only){
  const mesh=worldMesh();
  for(const district of scene){
    if(only&&district.key!==only)continue;
    for(const route of district.routes){
      if(!busanActorVisible(district,route,n))continue;
      const [x,y,z,a,visible=true]=busanMoverPose(route,n);
      if(!visible)continue;
      const m=model(mesh,(u,v,h)=>[district.origin[0]+x+u*Math.cos(a)-v*Math.sin(a),
        district.origin[1]+y+u*Math.sin(a)+v*Math.cos(a),h+z],{id:route.id});
      if(route.category==="foot"){
        meshPerson(m.shiftedModel(0,0,0,-PI/2),route.height,route.seed,route.type,Math.sin(n*.28+route.seed));
      }else if(route.category==="boat"){
        busanBoat(m,route);
        const [l,w]=[route.length,route.widthBody];
        for(const s of [-1,1]){
          m.face([[-l*.49,s*w*.19,-.013],[-l*1.32,s*w*.78,-.013],[-l*1.04,s*w*.48,-.013]],"#c7dce0",false);
        }
      }else meshRoadVehicle(m,route);
    }
  }
  return mesh;
}
