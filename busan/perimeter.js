"use strict";

const busanPerimeterSites=[
  ["을숙도", -303,49,55,39,"wetland"],
  ["다대포", -172,302,61,39,"beach"],
  ["송도해상케이블카", -6,283,64,36,"cable"],
  ["이기대", 290,118,54,41,"headland"]
];

function busanPerimeter(){
  const mesh=worldMesh(),routes=[];
  for(const [i,[name,x,y,w,d,kind]] of busanPerimeterSites.entries()){
    const id=991+i,start=178+i*13;
    const make=(from,to)=>model(mesh,(a,b,z)=>[x+a,y+b,z],{id,from:from+start,to:to+start});
    const rock=make(0,24),plants=make(21,56);
    const scale=kind==="wetland"?1:kind==="beach"?.52:.84;
    const rng=busanRandom(238+i*31);
    const ring=(r,z,n=12)=>Array.from({length:n},(_,j)=>{
      const a=j*tau/n,k=1+.085*Math.sin(j*8.8+i);
      return [r*w/2*k*Math.cos(a),r*d/2*k*Math.sin(a),z];
    });
    rock.loft([ring(.84,-5),ring(1,0),ring(.82,.7)],kind==="headland"?
      ["#8e9a8b","#a7a99a","#a2af8e"]:["#91b1b9","#99bac3","#9fc2c9"]);
    if(kind==="wetland"){
      const island=plants.shiftedModel(-3,1,0,-.12);
      island.loft([worldEllipse(w*.73,d*.49,14).map(([a,b])=>[a,b,.72]),
        worldEllipse(w*.68,d*.43,14).map(([a,b])=>[a,b,1.43])],["#b3b98f","#a9b78a"]);
      for(let j=0;j<19;j++){
        const u=-18+j*2,v=Math.sin(j*.47)*4;
        island.box(u,v,.67,1.2,1.40,1.56,"#cdb891");
      }
      island.box(9,4,3.5,3.1,1.43,2.52,"#d5c3aa");
      island.loft([busanRing(4.09,3.6,2.52,9,4),busanRing(3.4,.4,3.46,9,4)],["#6f7770","#788781"]);
      for(let j=0;j<9;j++){
        const a=tau*j/9,u=16*Math.cos(a),v=5.6*Math.sin(a);
        for(let k=0;k<5;k++)island.box(u+.18*k,v+.45, .1,.13,1.43,1.8+k*.12,"#83946b");
      }
    }else if(kind==="beach"){
      const beach=plants.shiftedModel(0,-5,0,.13);
      beach.loft([worldEllipse(w*.78,d*.55,14).map(([a,b])=>[a,b,.73]),
        worldEllipse(w*.68,d*.51,14).map(([a,b])=>[a,b,1.25])],["#d1c09f","#e3d2a4"]);
      beach.round(w*.52,d*.29,1.24,1.48,"#b7bf9b",0,-3,14);
      for(let j=0;j<11;j++){
        const u=-16+j*3.2,v=Math.sin(j*.5)*1.9+3;
        const c=["#be6558","#dca65e","#79a2b1"][j%3];
        beach.box(u,v,.07,.07,1.25,1.97,"#a89876");
        beach.loft([worldEllipse(1.45,1.45,7).map(([a,b])=>[a+u,b+v,1.86]),
          worldEllipse(.13,.13,7).map(([a,b])=>[a+u,b+v,2.14])],[c,c]);
        beach.box(u+.43,v+.65,.32,.63,1.26,1.36,c);
      }
    }else if(kind==="cable"){
      for(const [u,v,k] of [[-21,3,1],[22,-2,1.2]]){
        const land=plants.shiftedModel(u,v,0);
        land.loft([worldEllipse(15,19,12).map(([a,b])=>[a,b,.71]),
          worldEllipse(12,13,12).map(([a,b])=>[a,b,2.71*k])],["#a4a993","#aebe98"]);
        land.box(0,0,5.5,4,2.5*k,4.1*k,"#a8b5b1");
        land.box(0,0,5.8,4.3,4.05*k,4.4*k,"#d4d4c2");
        land.box(0,0,.45,.47,4.3*k,10*k,"#bdc2bc");
        land.box(0,0,.54,4.2,9.7*k,10*k,"#c8c9c0");
      }
      for(const s of [-1,1])for(let j=0;j<16;j++){
        const point=t=>[mix(-21,22,t),mix(3,-2,t)+s*1.7,mix(10,12,t)-5.25*t*(1-t)];
        busanBeam(plants,point(j/16),point((j+1)/16),.16,"#9ca6a1");
      }
      for(const s of [-1,1])for(let j=0;j<3;j++)routes.push({x,y,s,phase:(j+.25)/3,start,id:1991+j+(s===1?3:0)});
    }else{
      rock.loft([ring(.86,.74),ring(.73,3.1),ring(.52,6.1),ring(.37,7.2)],
        ["#a8a38d","#b4aa95","#9f9d8a","#a0b189"]);
      for(let j=0;j<15;j++){
        const a=mix(-2.25,1.2,j/14),u=w*.38*Math.cos(a),v=d*.36*Math.sin(a);
        plants.box(u,v,.84,.87,2.9,3.3,"#bdad8e");
        plants.box(u,v,.1,.1,3.27,4.0,"#a28f72");
      }
    }
    if(kind!=="cable")for(let j=0;j<48;j++){
      const a=rng()*tau,r=Math.sqrt(rng()),u=w*.30*r*Math.cos(a),v=d*.19*r*Math.sin(a)-3;
      const z=kind==="wetland"?1.41:kind==="beach"?1.47:r<.64?7.16:5.78;
      if(kind==="beach"&&v>-3)continue;
      busanTree(plants.shiftedModel(u,v,z),scale*(1.4+rng()*2.6),kind==="headland",j);
    }
    routes.push({name,point:[x,y,kind==="headland"?10:6],id,start});
  }
  return {mesh,routes};
}

function busanPerimeterMotion(mesh,routes,n){
  for(const {x,y,s,phase,start,id} of routes)if(s&&n>start+49){
    const clock=(n/410+phase)%1;
    const t=s===1?clock:1-clock;
    if(t<.04||t>.96)continue;
    const u=mix(-21,22,t),v=mix(3,-2,t)+s*1.7,z=mix(10,12,t)-5.25*t*(1-t);
    const m=model(mesh,(a,b,h)=>[x+u+a,y+v+b,z+h],{id});
    m.box(0,0,.10,.10,-.6,0,"#7d827d");
    m.box(0,0,1.51,1.17,-1.66,-.65,s===1?"#c66e5b":"#6899a8");
    m.box(0,0,1.39,1.19,-1.33,-.85,"#a7c1c1");
  }
}
