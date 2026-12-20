"use strict";

const busanHalf=77, busanPitch=176, busanBoundary=worldRect(154,154);
const busanRoadWidth={motorway:2.5,trunk:2,primary:1.55,secondary:1.15,tertiary:.8};
const busanSlots={A:[-1,-1],B:[0,-1],C:[1,-1],D:[-1,0],E:[0,0],F:[1,0],G:[-1,1],H:[0,1],I:[1,1]};
const busanReveal={E:0,B:72,D:80,F:90,H:103,A:119,C:129,G:140,I:150};
const busanSea=.10;
const busanIso=([x,y,z=0])=>[x-y,(x+y)*.548-z];

function busanRandom(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

function busanSurface(triangles){
  const cells=Array.from({length:16*16},()=>[]);
  const index=x=>Math.max(0,Math.min(15,Math.floor((x+77)/9.625)));
  for(const t of triangles){
    const xs=t.map(p=>p[0]),ys=t.map(p=>p[1]),area=turn(...t);
    if(Math.abs(area)<1e-8)continue;
    for(let y=index(Math.min(...ys));y<=index(Math.max(...ys));y++)
      for(let x=index(Math.min(...xs));x<=index(Math.max(...xs));x++)cells[x+y*16].push([t,area]);
  }
  return (x,y)=>{
    if(Math.abs(x)>77||Math.abs(y)>77)return null;
    const p=[x,y];
    for(const [[a,b,c],area] of cells[index(x)+index(y)*16]){
      const u=turn(b,c,p)/area,v=turn(c,a,p)/area,w=1-u-v;
      if(Math.min(u,v,w)>=-1e-7)return u*a[2]+v*b[2]+w*c[2];
    }
    return null;
  };
}

function busanPavement(triangles){
  const cells=Array.from({length:256},()=>[]);
  const cell=v=>Math.min(15,Math.max(0,Math.floor((v+77)/9.625)));
  const bounds=points=>{
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  };
  const cellRange=function*([left,top,right,bottom]){
    for(let y=cell(top);y<=cell(bottom);y++)for(let x=cell(left);x<=cell(right);x++)
      yield cells[y*16+x];
  };
  const hasArea=points=>{
    let area=0;
    for(let i=1;i<points.length-1;i++)area+=turn(points[0],points[i],points[i+1]);
    return Math.abs(area)>1e-9;
  };
  for(const source of triangles){
    const area=turn(...source);
    if(Math.abs(area)<1e-9)continue;
    const tri=area>0?source:[source[0],source[2],source[1]];
    const box=bounds(tri),item={tri,box,area:Math.abs(area)};
    for(const list of cellRange(box))list.push(item);
  }
  return ([x,y,,heading],length,width)=>{
    const c=Math.cos(heading),s=Math.sin(heading);
    const footprint=worldRect(length,width).map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]);
    const box=bounds(footprint);
    if(box.some(v=>Math.abs(v)>77))return null;
    const candidates=new Set();
    for(const list of cellRange(box))for(const item of list)candidates.add(item);
    let uncovered=[footprint],height=-Infinity;
    for(const {tri,box:[left,top,right,bottom],area} of candidates){
      if(right<box[0]||bottom<box[1]||left>box[2]||top>box[3])continue;
      const overlap=clipWorldPolygon(footprint,tri);
      if(!hasArea(overlap))continue;
      const [a,b,d]=tri;
      for(const p of overlap){
        const u=turn(b,d,p)/area,v=turn(d,a,p)/area;
        height=Math.max(height,u*a[2]+v*b[2]+(1-u-v)*d[2]);
      }
      uncovered=uncovered.flatMap(piece=>outsideWorldPolygon(piece,tri).filter(hasArea));
    }
    return uncovered.length?null:height;
  };
}

function busanLine(m,a,b,width,color){
  const [x,y,z]=a,[u,v,h]=b,l=Math.hypot(u-x,v-y);
  if(l<1e-5)return;
  const dx=(y-v)*width/(2*l),dy=(u-x)*width/(2*l);
  m.face([[x+dx,y+dy,z],[u+dx,v+dy,h],[u-dx,v-dy,h],[x-dx,y-dy,z]],color,false);
}

function busanBeam(m,a,b,width,color){
  const [x,y,z]=a,[u,v,h]=b,l=Math.hypot(u-x,v-y);
  if(l<1e-5)return;
  const dx=(y-v)*width/(2*l),dy=(u-x)*width/(2*l);
  for(const s of [-1,1])m.face([[x+s*dx,y+s*dy,z],[u+s*dx,v+s*dy,h],
    [u+s*dx,v+s*dy,h-width],[x+s*dx,y+s*dy,z-width]],color);
  busanLine(m,a,b,width,color);
}

function busanFootprint(x,y,w,d,terrain){
  const heights=worldRect(w,d).flatMap(([u,v])=>[terrain(x+u,y+v),terrain(x+u,y),terrain(x,y+v)]);
  heights.push(terrain(x,y));
  return heights.includes(null)?null:[Math.min(...heights),Math.max(...heights)];
}

function busanTerrainRange(x,y,w,d,triangles){
  const foot=worldRect(w,d).map(([a,b])=>[a+x,b+y]);
  let min=Infinity,max=-Infinity;
  for(const t of triangles){
    if(t.every(p=>p[0]<x-w/2)||t.every(p=>p[0]>x+w/2)||
      t.every(p=>p[1]<y-d/2)||t.every(p=>p[1]>y+d/2))continue;
    for(const p of clipWorldPolygon(t,foot)){
      min=Math.min(min,p[2]);max=Math.max(max,p[2]);
    }
  }
  return [min,max];
}

function busanTree(m,scale,pine,seed){
  const h=scale,c=["#7e9c68","#6c925d","#8dab6d","#547c5a","#8e9e61"][seed%5];
  m.box(0,0,.12*h,.12*h,0,.56*h,"#82795d");
  const rows=pine?[[.55,.34],[.38,.58],[.60,.70],[.29,.86],[.04,1]]:
    [[.32,.36],[.67,.57],[.70,.69],[.48,.87],[.08,1]];
  m.loft(rows.map(([d,z])=>worldEllipse(h*d,h*d*.89,6).map(([x,y])=>[x,y,h*z])),
    rows.map((_,i)=>sun(c,.81+i*.053)));
}

function busanPoint(bounds,lat,lon){
  const [left,bottom,right,top]=bounds;
  return [154*(lon-left)/(right-left)-77,77-154*(lat-bottom)/(top-bottom)];
}

function busanPath(points){
  const ends=[0];
  for(let i=1;i<points.length;i++)ends.push(ends.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  return {points,ends,length:ends.at(-1)};
}

function busanAt({points,ends,length},t,offset=0){
  const distance=Math.max(0,Math.min(length,t*length));
  let i=1;
  while(i<ends.length-1&&ends[i]<distance)i++;
  const a=points[i-1],b=points[i],d=ends[i]-ends[i-1];
  const f=d?(distance-ends[i-1])/d:0,angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
  return [mix(a[0],b[0],f)-Math.sin(angle)*offset,mix(a[1],b[1],f)+Math.cos(angle)*offset,mix(a[2],b[2],f),angle];
}

function busanBridge(m,roads,terrain){
  const trunk=roads.filter(([kind,bridge])=>kind==="trunk"&&bridge).map(([, ,p])=>p);
  const anchors=[[-19.6,70.9],[1.46,44.31],[31.43,6.41],[48.75,-57.81]];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const span=anchors.slice(0,-1).map((a,i)=>{
    const b=anchors[i+1],oriented=trunk.flatMap(p=>[p,[...p].reverse()]);
    const score=p=>distance(p[0],a)+distance(p.at(-1),b);
    const p=oriented.sort((p,q)=>score(p)-score(q))[0];
    if(!p||score(p)>5)throw new Error("Gwangan Bridge alignment differs from the checked OSM extract");
    return p;
  });
  const xyz=span.flatMap((p,i)=>i?p.slice(1):p);
  const path=busanPath(xyz.map(([x,y])=>[x,y,3.3]));
  const approach=busanPath(span[0]).length/path.length;
  const center=approach+busanPath(span[1]).length/path.length;
  const towerAt=[approach+.052,center-.025];
  for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i];
    busanBeam(m,a,b,2.8,"#686f78");
    busanBeam(m,[a[0],a[1],a[2]-.56],[b[0],b[1],b[2]-.56],2.4,"#8b9194");
    busanLine(m,[a[0],a[1],3.31],[b[0],b[1],3.31],.10,"#daca9e");
  }
  const bridgePoint=(t,s,z)=>{
    const [x,y]=busanAt(path,t,s*1.46);return [x,y,z];
  };
  const cable=(t)=>{
    const edge=t<towerAt[0]?[approach-.07,towerAt[0]]:t>towerAt[1]?[towerAt[1],center+.08]:towerAt;
    const f=(t-edge[0])/(edge[1]-edge[0]);
    if(t<towerAt[0])return mix(4.9,12.2,f);
    if(t>towerAt[1])return mix(12.2,4.9,f);
    return mix(5.6,12.2,(2*f-1)**2);
  };
  for(const t of towerAt){
    const [x,y,,heading]=busanAt(path,t);
    const p=m.shiftedModel(x,y,0,heading);
    for(const s of [-1,1]){
      const [u,v]=busanAt(path,t,s*1.48);
      p.box(0,s*1.48,1.0,.57,(terrain(u,v)??0)-.2,12.35,"#d8dbd4");
      p.box(0,s*1.48,1.36,.89,1.9,2.68,"#a9b2b0");
    }
    for(const z of [5.9,10.55])p.box(0,0,.61,3.1,z,z+.5,"#c6ccc7");
  }
  for(const s of [-1,1])for(let i=1;i<=32;i++){
    const t=mix(approach-.07,center+.08,i/32),p=mix(approach-.07,center+.08,(i-1)/32);
    const top=bridgePoint(t,s,cable(t));
    busanBeam(m,bridgePoint(p,s,cable(p)),top,.18,"#afbbbd");
    m.box(top[0],top[1],.07,.07,3.3,Math.max(3.35,top[2]),"#c4c9c1");
  }
  for(let t=.43;t<1;t+=.09){
    const [x,y]=busanAt(path,t);
    m.box(x,y,1.1,1.1,(terrain(x,y)??0)-.25,3.0,"#b6b6a8");
  }
  return path;
}

function busanDistrict(key,data,ordinal){
  const [ou,ov]=busanSlots[key].map(v=>v*busanPitch),start=busanReveal[key];
  const mesh=worldMesh(),terrain=busanSurface(data.land),sea=busanSurface(data.sea);
  const rng=busanRandom(915+ordinal*317);
  const unit=154/((data.bounds[3]-data.bounds[1])*111200);
  const wpos=([x,y,z])=>[x+ou,y+ov,z];
  const style=(id,from,to)=>({id,from:Math.max(-2,start+from),to:start+to});
  const base=model(mesh,(x,y,z)=>wpos([x,y,z]),style(ordinal*100, -2,15));
  const coastModel=model(mesh,(x,y,z)=>wpos([x,y,z]),style(ordinal*100+1,5,25));
  const landStyle={...style(ordinal*100+2,7,31),outline:false};
  const waterStyle={...style(ordinal*100+3,5,25),outline:false,slabWater:true};
  base.box(0,0,154,154,-8,0,"#b7a58a");
  const landmarks=busanLandmarks[key].map(([name,lat,lon,r,type],i)=>{
    const [x,y]=busanPoint(data.bounds,lat,lon);
    return {name,x,y,r,type,id:ordinal*100+10+i,point:wpos([x,y,terrain(x,y)??busanSea])};
  });
  const beach=landmarks.find(l=>l.type==="beach");
  const shoreSamples=data.sea.flat().filter((_,i)=>i%11===0);
  for(const tri of data.land){
    if(Math.abs(turn(...tri))<1e-7)continue;
    const x=tri.reduce((v,p)=>v+p[0]/3,0),y=tri.reduce((v,p)=>v+p[1]/3,0);
    const z=tri.reduce((v,p)=>v+p[2]/3,0);
    const sand=beach&&z<1.85&&Math.hypot(x-beach.x,y-beach.y)<48&&shoreSamples.some(p=>Math.hypot(x-p[0],y-p[1])<5);
    const c=sand?"#e8d7aa":z>24?"#97a281":z>12?"#93a782":z>7?"#a8b28b":
      key==="C"||key==="I"||key==="H"||key==="A"?"#bdc3a2":"#d6cdb6";
    worldFace(mesh,tri.map(wpos),sun(c,1+(Math.floor(rng()*4)-1.5)*.024),landStyle);
  }
  for(const tri of data.sea)if(Math.abs(turn(...tri))>=1e-7)
    worldFace(mesh,tri.map(wpos),"#94bbc9",waterStyle);
  for(let i=0;i<230;i++){
    const x=(rng()-.5)*146,y=(rng()-.5)*148,l=1+rng()*5;
    if([x-l,x,x+l].every(u=>sea(u,y)!==null)){
      coastModel.face([[x-l,y,.11],[x+l,y-.45,.11],[x+l*.81,y-.12,.11],[x-l,y+.18,.11]],
        i%4?"#b1ccd2":"#d2e0db",false);
    }
  }
  const roadFollow=[],pavement=new Map();
  const roadTraces=[];
  for(const [roadId,[kind,bridge,path]] of data.roads.entries()){
    if(key==="E"&&bridge&&kind==="trunk")continue;
    const width=busanRoadWidth[kind],pavedTriangles=[];
    const tint=bridge?"#aaa99f":kind==="tertiary"?"#e9e0d0":"#b4b0a7";
    const pave=(m,polygon)=>{
      const clipped=clipWorldPolygon(polygon,busanBoundary);
      if(clipped.length<3)return;
      m.face(clipped,tint,false);
      for(let j=1;j<clipped.length-1;j++)pavedTriangles.push([clipped[0],clipped[j],clipped[j+1]]);
    };
    let previous;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
      if(l<.001)continue;
      const n=[-dy/l,dx/l];
      const m=model(mesh,(x,y,z)=>wpos([x,y,z]),style(ordinal*100+4,23+i%10,48+i%10));
      const quad=[...[[a,1],[b,1],[b,-1],[a,-1]].map(([[x,y,z],s])=>{
        const u=x+n[0]*s*width/2,v=y+n[1]*s*width/2;
        return [u,v,bridge?z:Math.max(z,(terrain(u,v)??0)+.12)];
      })];
      pave(m,quad);
      if(previous){
        const bend=previous.dx*dy-previous.dy*dx;
        if(Math.abs(bend)>1e-8){
          const [x,y,z]=a,middle=[x,y,bridge?z:Math.max(z,(terrain(x,y)??0)+.12)];
          pave(m,bend>0?[middle,previous.quad[2],quad[3]]:[middle,previous.quad[1],quad[0]]);
        }
      }
      previous={dx,dy,quad};
      if(width>=1.55&&l>2&&[a,b].every(p=>Math.max(Math.abs(p[0]),Math.abs(p[1]))<74))
        busanLine(m,[mix(a[0],b[0],.24),mix(a[1],b[1],.24),mix(a[2],b[2],.24)+.025],
          [mix(a[0],b[0],.63),mix(a[1],b[1],.63),mix(a[2],b[2],.63)+.025],.07,"#f3e6bd");
      roadTraces.push({a,b,dx,dy,l,width});
    }
    const p=busanPath(path);
    if(p.length>12){
      roadFollow.push({...p,width,roadId});
      pavement.set(roadId,busanPavement(pavedTriangles));
    }
  }
  const nearRoad=(x,y,r)=>roadTraces.some(({a,dx,dy,l,width})=>{
    const t=Math.min(1,Math.max(0,((x-a[0])*dx+(y-a[1])*dy)/(l*l)));
    return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<r+width/2;
  });
  const featureRevealEnd=75;
  const byFeature=(l,x,y,z,advance=0)=>model(mesh,(u,v,w)=>wpos([x+u,y+v,z+w]),
    style(l.id,46+advance,featureRevealEnd+advance));
  const buildings=[];
  const fixed=[];
  function founded(l,x,y,w,d,draw,advance=0){
    const heights=busanFootprint(x,y,w,d,terrain);
    if(!heights)return false;
    const [min,max]=busanTerrainRange(x,y,w,d,data.land);
    const m=byFeature(l,x,y,max+.12,advance);
    m.box(0,0,w,d,min-max-.32,0,"#b5ad94");
    draw(m);
    buildings.push({x,y,w,d,base:max+.12,min});
    fixed.push([x,y,Math.hypot(w,d)*.50]);
    return true;
  }
  let bridgePath,bridgeReady;
  for(const l of landmarks){
    const {x,y,r,type}=l;
    if(type==="bridge"){
      bridgeReady=start+featureRevealEnd;
      bridgePath=busanBridge(byFeature(l,0,0,0),data.roads,terrain);
      const [u,v]=busanAt(bridgePath,.2);
      l.point=wpos([u,v,12]);
    }else if(type==="beach"){
      const walk=[];
      for(let i=0;i<180;i++){
        const u=x+(rng()-.5)*63,v=y+(rng()-.5)*44,g=terrain(u,v);
        if(g===null||g>2.1||Math.max(Math.abs(u),Math.abs(v))>72||nearRoad(u,v,.7)||
          !shoreSamples.some(p=>Math.hypot(u-p[0],v-p[1])<6))continue;
        if(walk.some(([a,b])=>Math.hypot(a-u,b-v)<3.2))continue;
        walk.push([u,v]);
        const m=byFeature(l,u,v,g+.06,i%19);
        const c=["#c36e59","#77aabc","#e1b65b","#e0e2ce"][i%4];
        m.box(0,0,.08,.08,0,1.07,"#9c876d");
        m.loft([worldEllipse(1.78,1.78,7).map(([a,b])=>[a,b,.89]),
          worldEllipse(.13,.13,7).map(([a,b])=>[a,b,1.20])],[c,c]);
        m.box(.11,.7,.55,.85,.025,.075,c);
      }
    }else if(type==="village"||type==="huinnyeoul"){
      const hillside=type==="village";
      for(let row=0;row<7;row++)for(let col=0;col<12;col++){
        const u=x+(col-5.5)*3.25+(row%2)*.8,v=y+(row-3)*2.85+(rng()-.5)*1.25;
        if(Math.max(Math.abs(u),Math.abs(v))>73||nearRoad(u,v,.88))continue;
        const colors=hillside?["#d8a894","#e5c578","#90bbc5","#ead8c8","#8ab3a6","#c2a8bc"]:
          ["#ede7d5","#d9dfdb","#e6cdbb","#e1e2cf"];
        founded(l,u,v,2.6,1.98,m=>busanHouse(m,2.44,1.81,1.05+rng()*1.32,
          colors[(row+2*col)%colors.length],["#628789","#a76459","#8e969d","#bec7b7"][(row+col)%4]),(row+col)*2);
      }
      l.point=wpos([x,y,(terrain(x,y)??0)+4]);
    }else if(type==="lighthouse"||type==="skywalk"){
      const candidates=busanNear(terrain,x,y,8,g=>g!==null&&g>busanSea);
      const [u,v,z]=candidates??[x,y,0];
      const m=byFeature(l,u,v,z);
      if(type==="lighthouse"){
        m.round(3.5,3.5,-.9,0,"#c8c8b9",0,0,12);
        m.round(1.1,1.1,0,5.4,"#e8e4d2",0,0,12);
        m.round(1.46,1.46,4.95,5.40,"#d3d3c9",0,0,12);
        m.round(.9,.9,5.4,6.15,"#557c87",0,0,10);
        m.round(1.24,1.24,6.14,6.45,"#607677",0,0,12);
      }else{
        const [a,b]=busanNear(sea,u,v,11,g=>g!==null)??[u+3,v+1];
        const direction=Math.atan2(b-v,a-u);
        const walk=m.shiftedModel(0,0,.66,direction);
        walk.box(0,0,3.2,2.5,-1.2,0,"#aaa89b");
        walk.box(2.1,0,4.8,1.52,.02,.23,"#7ea4b1");
        walk.round(2.7,2.4,.02,.24,"#8eafbc",4.2,0,14);
        for(let i=0;i<13;i++){
          const a=PI*(i/12-.5);
          walk.box(4.2+1.2*Math.cos(a),1.1*Math.sin(a),.06,.07,.2,1.03,"#d7ddd7");
        }
        for(const s of [-1,1])walk.box(2,s*.73,4.6,.09,.93,1.03,"#d7ddd7");
      }
      l.point=wpos([u,v,z+(type==="lighthouse"?6.45:1.5)]);
    }else if(r>0){
      const [width,depth]=({temple:[18,17],coastTemple:[16,13],cinema:[25,15],bexco:[18.2,13],station:[18.2,17.5],
        tower:[7.1,7.1],market:[17.2,11.5],lct:[18.5,11.5]})[type];
      const spot=busanNear(terrain,x,y,10,(_,u,v)=>busanFootprint(u,v,width,depth,terrain)!==null);
      if(!spot)throw new Error(`No land foundation for ${l.name}`);
      const [u,v]=spot;
      founded(l,u,v,width,depth,m=>busanLandmarkModel(m,type,unit));
      const h=({temple:6,coastTemple:5.6,cinema:7,bexco:4,station:5.25,tower:120*unit,market:8.78,lct:411.6*unit+2.35})[type];
      l.point=wpos([u,v,buildings.at(-1).base+h]);
    }else if(type==="ridge"){
      const peak=data.land.flat().filter(([a,b])=>Math.hypot(a-x,b-y)<16).reduce((p,q)=>q[2]>p[2]?q:p,[x,y,0]);
      l.point=wpos(peak);
      for(let i=0;i<10;i++){
        const a=peak[0]+(rng()-.5)*7,b=peak[1]+(rng()-.5)*6,z=terrain(a,b);
        if(z===null)continue;
        byFeature(l,a,b,z-.30,i%3).loft([busanRing(1.3,1.12,0),busanRing(.87,.84,.68),busanRing(.56,.45,.85)],
          ["#a6a898","#b9b1a2","#cbc3b0"]);
      }
    }else if(type==="islands"){
      const candidates=data.land.flat().filter(([u,v,z])=>z>.11&&Math.hypot(u-x,v-y)<14);
      const [u,v,z]=candidates.sort((a,b)=>b[2]-a[2])[0]??[x,y,busanSea];
      const m=byFeature(l,u,v,z);
      m.round(1.8,1.45,-.3,.28,"#b6aa96",0,0,8);
      m.box(-.32,0,1.15,.76,.13,.70,"#d7d5c5");
      m.round(.47,.47,.22,1.43,"#e2e0cf",.34,0,8);
      m.round(.55,.55,1.37,1.63,"#73888a",.34,0,8);
      m.round(.62,.62,1.59,1.72,"#a9afa1",.34,0,8);
      l.point=wpos([u,v,z+1.72]);
    }
  }
  const urban="BDEFG".includes(key);
  const infill={id:ordinal*100+60};
  const sites=landmarks.filter(l=>l.r>0);
  for(let row=0;row<24;row++)for(let col=0;col<24;col++){
    const x=(col-11.5)*6.12+(rng()-.5)*3.2,y=(row-11.5)*6.12+(rng()-.5)*3.2;
    const z=terrain(x,y),random=rng();
    if(z===null||fixed.some(([u,v,r])=>Math.hypot(u-x,v-y)<r+1.4)||
      sites.some(({x:u,y:v,r})=>Math.hypot(u-x,v-y)<r*.87)||nearRoad(x,y,.9))continue;
    const byTown=urban&&z<("G".includes(key)?13:8)&&nearRoad(x,y,key==="G"?16:12);
    if(byTown&&random<.57){
      const w=2+rng()*2.6,d=2+rng()*2.5,h=1.05+rng()*3.4+(key==="B"||key==="F"?rng()*3:0);
      if(!nearRoad(x,y,Math.hypot(w,d)*.50)&&(!beach||z>2||Math.hypot(x-beach.x,y-beach.y)>33))
        founded(infill,x,y,w+.2,d+.2,m=>{
          const walls=["#cbc4b4","#acb7b5","#e0cab7","#b8b7ad","#c6d3ca","#bda89c"];
          busanHouse(m,w,d,h,walls[(row+col)%walls.length],["#788e8d","#8e9294","#b09e8a"][(col+row)%3]);
          if(h>3.7)for(let i=1;i<Math.floor(h/.8);i++)
            m.box(0,d*.51,w*.75,.075,i*.8,i*.8+.13,"#8b9d9d");
        },(col*2+row)%37);
    }else if((z>1.4||!beach)&&(random<.56||z>15)){
      const scale=(urban?1.22:1.39)+rng()*2.18;
      const m=byFeature(infill,x,y,z-.07,(row*2+col)%45);
      busanTree(m,scale,!urban||z>11,row*24+col);
      if(!urban&&rng()>.58){
        const u=x+1.2,v=y+.83,g=terrain(u,v);
        if(g!==null)busanTree(byFeature(infill,u,v,g-.06,(row+col)%31),scale*.74,true,row);
      }
    }
  }
  return {key,mesh,terrain,sea,unit,landmarks,buildings,roadFollow,pavement,bridgePath,bridgeReady,origin:[ou,ov],start};
}

function busanNear(surface,x,y,r,predicate){
  for(let d=0;d<=r;d+=.5)for(let i=0;i<(d?Math.max(8,Math.ceil(d*5)):1);i++){
    const a=i*tau/Math.max(8,Math.ceil(d*5)),u=x+d*Math.cos(a),v=y+d*Math.sin(a),z=surface(u,v);
    if(predicate(z,u,v))return [u,v,z];
  }
  return null;
}
