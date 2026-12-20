"use strict";

const busanLandmarks={
  A:[["금정산",35.28306,129.05556,0,"ridge"],["범어사",35.28389,129.06806,10,"temple"]],
  B:[["영화의전당",35.1712,129.1272,12,"cinema"],["벡스코",35.1691,129.1363,10,"bexco"]],
  C:[["해동용궁사",35.18833,129.22333,9,"coastTemple"]],
  D:[["부산역",35.1152,129.04137,9,"station"],["부산타워",35.1012194,129.0322944,6,"tower"],
    ["자갈치시장",35.09667,129.03000,9,"market"]],
  E:[["광안리해수욕장",35.15417,129.12056,0,"beach"],["광안대교",35.146333,129.128639,0,"bridge"]],
  F:[["해운대해수욕장",35.15855,129.16053,0,"beach"],["엘시티",35.1603056,129.169,11,"lct"]],
  G:[["감천문화마을",35.097,129.009,16,"village"]],
  H:[["흰여울문화마을",35.078,129.045,11,"huinnyeoul"],["태종대",35.05000,129.08306,0,"lighthouse"]],
  I:[["오륙도 스카이워크",35.100677,129.124401,0,"skywalk"],["오륙도",35.09306,129.12667,0,"islands"]]
};

function busanRing(w,d,z,x=0,y=0){
  return worldRect(w,d).map(([u,v])=>[u+x,v+y,z]);
}

function busanTemple(m,k=1){
  m=m.scaledModel(k);
  m.box(0,0,15,10,0,.8,"#a79c8b");
  m.box(0,0,12,7.3,.8,3.7,"#865744");
  m.box(0,0,11.8,7.38,3.28,3.72,"#437e6d");
  for(let i=-2;i<=2;i++){
    m.box(i*2.27,3.75,.23,.30,.82,3.73,"#a64631");
    if(i<2)m.box(i*2.27+1.14,3.73,1.55,.25,1.3,3.03,"#50654b");
  }
  const roof=[busanRing(15.4,10.4,3.65),busanRing(12.6,8.2,4.0),busanRing(7.3,4.34,5.45),
    busanRing(6.9,.74,5.93)];
  m.loft(roof,["#385354","#48545a","#52616a","#475458"]);
  m.box(0,0,7.6,.49,5.9,6.13,"#3b4a4c");
  for(const s of [-1,1])for(const t of [-1,1]){
    m.face([[s*6.2,t*4.2,3.98],[s*7.9,t*5.34,4.11],[s*7.47,t*4.56,4.25]],"#384749");
    m.box(s*3.72,0,.38,.49,5.91,6.28,"#465153");
  }
}

function busanGlass(m,w,d,h,c="#6b929c",tiers=9){
  m.box(0,0,w,d,0,h,c);
  for(let i=1;i<tiers;i++)m.box(0,0,w+.12,d+.12,h*i/tiers,h*i/tiers+.095,"#c0cbca");
  for(const x of [-.31,-.12,.12,.31])m.box(x*w,d/2,.12,.08,.25,h,"#abc3c6");
  for(const y of [-.29,0,.29])m.box(w/2,y*d,.08,.11,.25,h,"#93aab1");
}

function busanHouse(m,w,d,h,wall,roof){
  m.box(0,0,w,d,0,h,wall);
  m.box(0,0,w+.24,d+.22,h,h+.24,roof);
  m.box(.17*w,d*.51,w*.22,.09,.48,h*.66,"#56646d");
  m.box(-.24*w,d*.51,w*.25,.10,h*.44,h*.76,"#557180");
  m.box(-.24*w,d*.53,w*.29,.06,h*.40,h*.45,"#eee4ce");
}

function busanLandmarkModel(m,type,unit){
  switch(type){
    case "temple":
      busanTemple(m.shiftedModel(0,-1.5,.70));
      for(let i=0;i<8;i++)m.box(0,3.6+i*.54,8.5,.58,0,.70-i*.077,"#b3a99a");
      for(const x of [-4.3,0,4.3])for(let i=0;i<6;i++)
        m.box(x,3.8+i*.62,.19,.62,0,.82-i*.084,"#c5bbaa");
      busanTemple(m.shiftedModel(-7.0,-6.9,.28),.53);
      busanTemple(m.shiftedModel(5.7,-6.0,.28),.47);
      break;
    case "coastTemple":
      busanTemple(m.shiftedModel(0,0,.55),.86);
      busanTemple(m.shiftedModel(-6,-5),.40);
      for(let i=0;i<5;i++)m.box(0,4.2+i*.48,3.2,.56,0,.55-i*.1,"#b9b2a2");
      for(let i=0;i<6;i++)m.round(2.3-i*.28,2.3-i*.28,1+i*.56,1.3+i*.56,"#b5bcb4",5,-3,8);
      m.box(5,-3,1.8,1.8,0,1.05,"#a39c84");
      break;
    case "cinema":{
      m.box(0,0,17,12,0,.8,"#a8a7a0");
      m.box(-4,-1,8,9,.8,5.6,"#807e80");
      busanGlass(m.shiftedModel(4,1,.8),7,7,4.1,"#55727c",4);
      m.loft([busanRing(2.3,2.8,.8,4.7,1.8),busanRing(3.9,4.2,5.1,5.8,1.0),busanRing(5.1,5.8,5.8,5.8,1.0)],
        ["#778891","#b1bdba","#9dabae"]);
      const roof=[[-12,-4.2,6.1],[6,-7.3,5.7],[12.4,-4.1,6.1],[12,4.6,6.55],[-4,7.0,6.7],[-11.2,4.7,6.8]];
      m.face(roof,"#3a4c65",false);m.face(roof.map(([x,y,z])=>[x,y,z+.36]),"#cad1cc");
      for(let i=0;i<roof.length;i++){
        const a=roof[i],b=roof[(i+1)%roof.length];
        m.face([a,b,[b[0],b[1],b[2]+.36],[a[0],a[1],a[2]+.36]],"#7c8a93");
      }
      for(let i=0;i<9;i++)m.box(-7+i*.95,3.35,.58,.27,6.48,6.54,["#ecc878","#72abb5","#ca788b"][i%3]);
      break;
    }
    case "bexco":
      m.box(0,0,18,12,0,2.4,"#abb5b9");
      busanGlass(m.shiftedModel(0,1.9),15,8,2.65,"#648f96",4);
      for(let i=-3;i<=3;i++){
        const x=i*2.50;
        m.loft([busanRing(2.72,12.6,2.5,x),busanRing(2.36,10.4,3.25,x),busanRing(1.45,3.4,3.75,x)],
          ["#9ca9ad","#c3c9c8","#e1ded3"]);
      }
      for(let i=0;i<7;i++)m.box(-7.4+i*2.45,6.18,.22,.37,0,2.45,"#e2ded6");
      m.loft([busanRing(.53,.76,0,-6.1,6.1),busanRing(.34,.58,6.5,-6.1,6.1),
        busanRing(.14,.31,8,-6.1,6.1)],["#a5aeab","#c1cbca","#dddcd5"],true);
      break;
    case "station":
      m.box(0,0,18,11,0,.4,"#c4bfb1");
      busanGlass(m.shiftedModel(0,-1,.4),16,8,3.6,"#688eaa",4);
      m.loft([busanRing(18,8.8,4.05),busanRing(16.6,5.5,4.90,0,-.7),busanRing(14.4,1.5,5.25,0,-1.5)],
        ["#acaeb2","#cbd0d2","#dddcd5"]);
      for(let i=-5;i<=5;i++)m.box(i*1.42,3.13,.16,.27,.35,3.98,"#d4d6d0");
      m.box(0,4.2,15.8,2.2,2.85,3.1,"#b4bac0");
      for(let i=0;i<4;i++)m.box(0,5.8+i*.44,16, .46,0,.40-i*.084,"#c2c1b5");
      break;
    case "tower":{
      const h=120*unit;
      m.round(7,7,0,.65,"#bbc0b2",0,0,14);
      m.round(2.1,2.1,.65,h*.77,"#ebdec4");
      m.loft([[2.05,.72],[3.7,.77],[3.95,.87],[3.37,.92],[1.25,.95]]
        .map(([d,z])=>worldEllipse(d,d,12).map(([x,y])=>[x,y,h*z])),
      ["#d6d4bc","#c1af91","#536c72","#f1dfbd","#6a7772"]);
      m.round(.34,.34,h*.90,h,"#f0e6d3",0,0,8);
      break;
    }
    case "market":{
      m.box(0,0,17,10,0,1.0,"#c4c9b5");
      busanGlass(m.shiftedModel(0,0,1),15.5,8.7,4.3,"#829eaa",5);
      for(let i=-1;i<=1;i++){
        const x=i*5.1;
        const h=8+(i===0?.78:0);
        const sections=Array.from({length:9},(_,j)=>{
          const t=j/8,y=mix(-4.95,5.0,t),z=mix(5.02,h,t**1.85);
          const w=mix(2.86,2.04,t*t);
          return [[x-w,y,z],[x+w,y,z]];
        });
        for(let j=1;j<sections.length;j++){
          const [a,b]=sections[j-1],[d,c]=sections[j];
          m.face([a,b,c,d],"#e2e4db",false);
          for(const [p,q] of [[a,d],[b,c]])
            m.face([p,q,[q[0],q[1],q[2]-.18],[p[0],p[1],p[2]-.18]],"#a5b3b2",false);
        }
      }
      for(let i=0;i<7;i++)m.box(-7.1+i*2.34,4.81,1.45,1.54,.67,.94,["#aa5846","#4e8d96","#d5a85d"][i%3]);
      break;
    }
    case "lct":{
      m.box(0,0,18,11,0,2.35,"#c3c0b5");
      for(const [x,y,h,w,c] of [[0,0,411.6,5.2,"#7294a5"],[-5.6,2.5,339.1,4.0,"#8daab5"],[5,-2.6,333.1,4.1,"#7f9da9"]]){
        const t=m.shiftedModel(x,y,2.35);
        busanGlass(t,w,w*.82,h*unit*.983,c,Math.round(h/12));
        t.box(-.28,0,w*.87,w*.74,h*unit*.972,h*unit,"#afc4c8");
        t.box(w*.48,0,.19,w*.85,h*unit*.21,h*unit*.984,"#c6d3cf");
      }
      break;
    }
  }
}
