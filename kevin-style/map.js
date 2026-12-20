"use strict";

const canvas = document.querySelector("#atlas");
const worldRenderer=createWorld(canvas);
const W = 1280, H = 720, FPS = 30;
const slate = "#3d4961";
const road = "#ddd9cf", pavement = "#eee9df", lawn = "#b9cc91", riverBlue = "#a7c9e3";
const PI = Math.PI, tau = 2*PI;
const mix = (a,b,t) => a+(b-a)*t;
const seg = (t,a,b) => Math.max(0,Math.min(1,(t-a)/(b-a)));
function rng(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function tile(w,h){
  const c=document.createElement("canvas");c.width=w;c.height=h;return c;
}
function curve(points){
  return points.flatMap((b,i)=>{
    if(i===points.length-1)return [b];
    const a=points[Math.max(i-1,0)],c=points[i+1],d=points[Math.min(i+2,points.length-1)];
    return Array.from({length:8},(_,j)=>{
      const t=j/8;
      return b.map((_,k)=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t));
    });
  });
}
function pointAt(p,t) {
  const i=Math.min(p.length-2,Math.floor(t*(p.length-1))),j=t*(p.length-1)-i;
  return p[i].map((v,k)=>mix(v,p[i+1][k],j));
}
const dist = (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function inPoly([x,y],p){
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])inside=!inside;
  }
  return inside;
}
function ribbon(points,size) {
  const edge=(p,i,side)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const d=dist(a,b), w=size(i/(points.length-1))*side;
    return [p[0]-(b[1]-a[1])*w/d,p[1]+(b[0]-a[0])*w/d];
  };
  return [...points.map((p,i)=>edge(p,i,-1)),...points.map((p,i)=>edge(p,i,1)).reverse()];
}
const shifted=(p,x,y)=>p.map(([a,b])=>[a+x,b+y]);
function plot(x,y,w,d){
  return shifted([iso(-w/2,-d/2),iso(w/2,-d/2),iso(w/2,d/2),iso(-w/2,d/2)],x,y);
}
const roofs=[
  ["#ab4a32","#803c31","#61697b"],["#edd4a9","#ae8e64","#984b43"],
  ["#dce5e7","#9aacbc","#5e7592"],["#e9baca","#b58291","#884b61"],
  ["#f2eae0","#c3beb4","#61697b"],["#984b43","#753c37","#3d4961"],
  ["#b9cc91","#8ba682","#477363"],["#ecdbc2","#b59c7a","#aa6954"],
  ["#d8d5e3","#a39eb5","#61697b"],["#e6ebe4","#a1afaa","#608087"]
];
const palace=Symbol("palace");
const gate=Symbol("gate");
const bukchon=Symbol("bukchon");
const tower=Symbol("tower");
const ddp=Symbol("ddp");
const yeouido=Symbol("yeouido");
const coex=Symbol("coex");
const gwanghwamunSquare=Symbol("gwanghwamunSquare");
const heunginjimun=Symbol("heunginjimun");
const sungnyemun=Symbol("sungnyemun");
const assemblyHall=Symbol("assemblyHall");
const magicIsland=Symbol("magicIsland");
const seokchonPonds=[[-11,2,38,23],[26,4,31,22]];
const lotte=Symbol("lotte");
const olympic=Symbol("olympic");
const jamsilBaseball=Symbol("jamsilBaseball");
const mountain=Symbol("mountain");
const granite=Symbol("granite");
const trailGate=Symbol("trailGate");
const pavilion=Symbol("pavilion");
const gwangjang=Symbol("gwangjang");
const namdaemun=Symbol("namdaemun");
const picnic=Symbol("picnic");
const floatingDeck=Symbol("floatingDeck");
const forest=Symbol("forest");

const namsanPeak=43;
const namsanSummit=[10.84,-2.29];
const namsanMountain={x:-5,y:-8,scale:1.15};
const namsanTowerScale=1.91;
const terrainDem=[
  [
  [52,45,47,62,64,53,57,54,57,60,58,60,59,61,64,67,70,65,64,62,62,66,60,52,48,52,50,49,47],
  [52,52,51,51,54,46,52,55,61,63,64,55,55,64,71,74,76,70,79,79,79,74,66,60,53,44,38,48,53],
  [57,57,53,49,52,51,54,58,63,73,72,62,61,70,76,77,79,80,80,91,95,81,71,53,48,56,57,59,53],
  [61,66,58,53,55,55,57,65,75,75,75,79,79,73,85,92,95,103,98,107,99,90,82,74,68,65,62,55,53],
  [72,75,67,60,57,63,68,81,83,80,87,83,81,93,95,101,110,103,112,112,110,103,100,89,64,68,67,62,58],
  [79,81,73,68,63,64,62,81,92,84,97,98,96,112,113,108,115,123,119,118,125,113,98,91,83,75,69,57,58],
  [94,88,83,84,80,75,77,86,102,108,113,114,121,141,127,110,129,138,138,129,127,112,102,89,84,77,70,66,63],
  [111,107,98,97,100,87,81,92,111,128,150,133,122,132,137,122,132,158,154,144,131,123,110,102,82,79,81,76,67],
  [109,116,120,123,115,105,104,120,131,143,151,169,163,156,148,152,159,160,153,143,137,138,117,105,95,97,91,86,76],
  [111,124,130,140,136,133,135,132,145,204,209,211,177,160,167,163,170,176,162,149,143,139,132,114,112,110,102,91,81],
  [117,127,131,127,123,128,139,146,154,177,212,218,217,204,192,181,193,189,166,162,157,145,136,135,132,119,94,94,97],
  [112,115,121,114,112,122,132,136,144,169,189,201,227,226,217,212,216,207,179,169,166,163,150,142,137,134,117,111,111],
  [99,105,113,114,113,114,123,138,155,170,175,208,228,247,247,254,260,231,205,199,180,169,162,154,151,137,127,119,118],
  [91,98,99,100,103,108,124,132,156,170,181,209,216,248,266,269,270,258,248,236,218,207,194,169,167,153,131,136,139],
  [83,88,80,93,96,94,107,115,143,163,186,204,219,252,271,263,263,254,242,245,231,221,199,191,181,167,158,146,138],
  [70,73,72,81,91,97,108,116,139,149,160,186,213,236,251,245,249,234,222,234,235,237,228,207,185,181,165,160,150],
  [63,67,73,89,90,93,107,114,135,141,150,185,205,225,224,218,216,199,192,210,230,237,230,232,200,185,181,174,171],
  [59,65,70,76,78,86,97,107,135,162,165,162,178,208,206,201,193,193,196,192,208,215,219,218,223,216,206,199,189],
  [55,58,62,63,70,85,91,95,113,143,146,157,177,194,196,184,174,180,185,189,198,203,211,210,220,225,223,227,224],
  [53,56,57,57,58,60,70,95,119,126,132,148,167,178,187,190,175,158,162,178,186,200,205,222,235,234,241,236,247],
  [48,48,50,52,54,59,72,81,92,119,148,158,172,181,183,174,161,154,155,166,178,183,186,201,211,225,244,251,260],
  [41,45,46,45,49,54,62,78,86,106,133,144,156,161,157,151,147,140,146,146,157,166,180,201,207,220,241,263,263],
  [38,43,44,44,49,63,69,77,89,103,114,126,130,143,145,135,124,124,132,135,147,162,162,189,212,224,237,255,253],
  [38,40,39,39,46,58,68,76,90,97,101,104,106,107,123,122,110,106,113,123,130,141,158,171,196,215,224,231,235],
  [37,40,41,46,50,57,70,71,81,92,96,98,98,96,108,121,105,89,97,105,126,138,141,156,176,187,204,218,215],
  [38,45,49,48,53,62,67,75,79,88,96,94,91,91,89,80,82,81,87,92,112,129,129,158,164,166,175,180,185],
  [47,53,44,51,60,66,72,77,91,94,92,90,86,85,82,69,70,72,73,88,100,104,118,136,142,155,167,164,169],
  [47,47,48,52,59,72,82,88,96,98,97,93,86,79,69,67,64,63,64,77,92,109,125,132,133,137,144,143,145],
  [45,52,58,56,66,83,93,94,97,94,89,80,73,65,63,63,59,59,64,75,89,103,115,130,125,124,128,128,136],
  ],
  [
  [336,344,351,369,379,395,411,426,442,446,468,489,497,491,467,431,393,376,377,386,390,393,399,387,377,352,340,350,373],
  [328,348,371,386,417,452,474,470,463,487,506,524,524,498,458,432,407,395,402,411,417,423,423,404,386,359,350,358,378],
  [317,335,364,387,420,446,472,493,511,531,531,525,509,482,453,425,414,421,428,431,443,442,423,397,379,366,369,373,385],
  [323,330,349,373,394,418,436,460,489,512,528,518,495,474,450,435,438,452,459,463,459,440,420,397,386,380,391,401,404],
  [341,347,345,354,369,392,409,429,456,493,517,522,498,480,465,455,462,475,483,481,464,439,420,408,399,402,413,427,430],
  [361,364,376,378,383,392,400,420,444,471,511,530,519,511,496,488,497,512,512,500,472,449,429,421,411,411,433,455,460],
  [382,384,401,409,410,417,425,425,435,458,548,573,563,548,516,510,522,550,541,517,489,476,454,444,434,429,442,459,466],
  [401,403,407,425,446,448,452,462,460,470,537,573,582,566,549,541,558,577,554,533,516,503,484,467,453,443,441,452,461],
  [431,425,428,445,465,485,495,499,496,501,511,564,587,580,580,591,595,605,585,563,548,528,505,490,475,455,453,457,469],
  [454,450,453,469,490,513,531,546,547,545,538,565,589,592,593,621,642,637,592,591,582,562,532,522,499,488,475,467,480],
  [468,478,485,489,500,529,547,592,599,579,556,597,604,620,615,648,682,680,652,619,607,602,583,557,534,504,485,483,491],
  [485,501,511,521,523,539,558,596,648,676,648,643,634,649,676,686,696,722,712,672,642,624,585,568,549,525,506,503,510],
  [502,524,538,541,549,569,586,612,654,685,705,738,771,718,710,723,720,758,763,702,672,648,612,583,563,551,525,514,518],
  [507,545,568,585,613,610,614,622,641,661,706,736,760,779,774,765,750,741,729,704,677,662,628,604,581,564,537,534,524],
  [526,581,596,603,620,616,612,613,619,646,677,699,755,799,810,790,756,729,711,683,665,646,626,600,576,571,555,540,509],
  [511,524,551,563,576,576,570,573,594,623,641,675,702,730,775,789,768,726,704,684,655,635,622,617,610,596,557,527,503],
  [476,491,508,527,526,517,523,547,561,598,613,611,634,669,693,741,729,714,701,689,671,656,650,642,621,589,564,539,520],
  [435,457,482,501,503,491,490,519,547,570,578,571,599,665,664,680,679,717,722,721,693,669,646,622,605,587,574,548,516],
  [406,421,434,454,456,450,461,488,514,526,536,544,560,610,634,662,705,743,752,731,694,664,617,594,578,563,552,531,490],
  [377,388,402,415,416,425,443,457,474,492,509,524,552,586,628,663,725,749,764,712,669,647,602,574,549,533,522,495,469],
  [354,360,373,383,395,407,433,440,457,476,492,519,548,579,621,661,722,741,727,704,653,622,577,550,522,508,489,469,449],
  [342,357,370,377,405,423,438,462,472,500,519,543,573,587,607,664,700,735,725,681,633,615,571,539,514,499,473,455,436],
  [364,369,381,395,414,429,458,485,500,533,556,581,599,606,630,662,691,727,733,683,645,604,574,547,531,510,478,465,439],
  [396,399,403,415,436,452,475,497,517,552,592,607,653,667,660,670,672,683,684,679,648,615,588,568,541,515,496,468,451],
  [426,432,433,438,459,476,497,503,518,535,541,665,683,678,671,656,644,638,653,664,650,626,588,557,532,512,492,456,440],
  [464,462,457,448,450,463,467,477,493,514,532,554,613,648,650,634,617,615,623,628,626,619,579,548,530,507,486,452,437],
  [439,452,446,431,421,424,433,444,466,489,502,526,550,587,603,613,606,594,598,616,636,619,590,563,548,515,484,465,459],
  [413,424,416,408,396,394,404,420,437,454,473,497,529,551,562,578,585,567,573,586,620,624,606,579,553,525,500,484,481],
  [380,384,388,381,370,374,384,400,415,431,449,467,487,517,528,541,549,547,554,578,599,602,595,576,554,528,514,504,492],
  ]
];
const mountainTerrain=[
  {id:3910, trees:6000, origin:namsanSummit, extent:[36,28], floor:42, peak:271, rise:namsanPeak},
  {id:3911, trees:6600, origin:[1,-5], extent:[35,32], floor:290, peak:810, rise:53}
];
const towerPlinth=[
  [0,9.0,"#c5baa2"],[.1,9.0,"#e0d0b5"],[.5,7,"#c2b49f"],
  [4.4,6.6,"#809598"],[5.3,8.8,"#e0d3bd"],[6.4,9.1,"#b9ad9a"],[6.7,4.8,"#e1d8c6"]
];
const towerProfile=[
  [[6.7,4.8,"#f4eee0"],[33.2,4.5,"#e7e2d6"]],
  [[32.2,11.5,"#263e4b"],[33.6,14.7,"#354d5e"],[40.2,14.7,"#527285"],
    [41,12.4,"#a4a9a4"],[44.3,12.4,"#5b798c"],[45,10.6,"#b0b8b0"],
    [46,10.6,"#4d6c7a"],[46.5,9.1,"#c6cbc3"],[47,7.3,"#859491"],
    [47.5,5.7,"#d6d7c8"]],
  [[47.5,3.8,"#b35342"],[58,3.1,"#a6493c"],[67,2.4,"#efe4cf"],
    [73.5,1.9,"#a54a3d"],[80,1.55,"#e8e0cc"],[85,1.15,"#aa5141"],
    [90,.70,"#f1eadb"],[91,.48,"#b35643"],[95,.23,"#aa503a"]]
];
const lotteProfile=[
  [3,20.5,"#bfd2db"],[24,20.2,"#bfd2db"],[44,19.0,"#bfd2db"],[62,16.9,"#bfd2db"],
  [77,14.4,"#bfd2db"],[90.75,10.9,"#bfd2db"],[102,8.9,"#bfd2db"],[108.3,7.2,"#bfd2db"],
  [115,3.2,"#c5d0d6"],[120,1.4,"#d9dedb"]
];
function profileRings(profile,segments=16){
  return profile.map(([z,w])=>Array.from({length:segments},(_,i)=>{
    const a=i*tau/segments-PI/4, r=w/(2*Math.SQRT2);
    return [Math.cos(a)*r,Math.sin(a)*r,z];
  }));
}
const towerParts={shaft:3900,pod:3901,mast:3902,lotte:3903,gold:3904,plinth:3905};
const ddpId=3906, ddpMetre=.194, ddpVerticalMetre=.50, ddpHeight=28*ddpVerticalMetre;
const ddpCourt=[[.4,14.0],[11.6,10.8],[16.5,11.7],[16.3,14.3],[6.4,15.8]];
const ddpLocal=points=>points.map(([e,n])=>[e*ddpMetre,-n*ddpMetre]);
const ddpTrace=points=>points.map(([x,y])=>[(x-490)*ddpMetre*80/390,(y-713)*ddpMetre*80/390]);
const ddpPlan=ddpTrace([
  [603,36],[565,53],[525,99],[490,164],[452,261],[420,382],[390,515],[380,615],[391,662],
  [425,697],[446,714],[425,727],[347,747],[284,778],[230,819],[177,879],[128,944],[83,1011],
  [46,1085],[30,1150],[36,1207],[65,1268],[112,1317],[176,1361],[237,1385],[304,1391],
  [376,1384],[492,1348],[625,1297],[762,1231],[875,1170],[924,1131],[949,1100],[947,1081],
  [926,1059],[894,1040],[850,1039],[732,1050],[592,1063],[453,1075],[383,1080],[352,1074],
  [356,1063],[401,1040],[495,997],[593,950],[652,910],[688,870],[711,817],[725,759],
  [733,697],[735,577],[731,413],[726,302],[704,185],[682,109],[656,63],[629,43]
]);
const ddpLawns=[
  [[607,80],[644,81],[674,123],[693,211],[706,310],[665,329],[630,353],[546,482],[465,609],
    [439,628],[421,610],[428,522],[452,409],[475,300],[513,197],[552,127]],
  [[697,346],[711,433],[714,561],[706,651],[689,704],[658,723],[597,714],[522,693],
    [483,665],[477,638],[517,571],[566,490],[620,397],[654,357]],
  [[257,1028],[248,1004],[268,938],[299,870],[339,821],[402,794],[473,785],[541,792],
    [588,807],[607,833],[590,873],[545,922],[477,961],[369,1005],[291,1041]],
  [[303,1139],[324,1116],[405,1102],[558,1088],[698,1076],[812,1063],[864,1071],[885,1091],
    [863,1116],[800,1139],[722,1121],[675,1129],[589,1165],[460,1200],[364,1189],[317,1162]]
].map(ddpTrace);
const ddpCrest=[[0,.30],[.12,.43],[.25,.55],[.40,.68],[.52,.68],[.64,.85],[.78,.98],[.87,1],[.96,.94],[1,.80]];
const ddpWall=ddpLocal([
  [67.8,120.9],[57.7,118.7],[62.1,101.3],[82.9,59],[98.2,41.7],[110.5,48.8],
  [106.2,56.8],[98.7,53.5],[85.4,74.1]
]);
const ddpPark=ddpLocal([
  [19.3,170.4],[7.1,160.9],[-55.6,52.3],[-125.8,-62],[-132.8,-90.6],[-131,-101.9],
  [-121.9,-116.5],[-111.9,-123],[-16.6,-161],[-5.6,-163.2],[11.3,-159.7],[23.1,-151.7],[47.2,-127.1]
]);
function landmarkSilhouette(n,...parts){
  drawWorld(n,cuts.findIndex(c=>c>n)-1,true);
  const pick=worldRenderer.read(), rows={};
  for(let y=0;y<canvas.height;y++){
    for(let x=0;x<canvas.width;x++){
      const part=pick(x,y);
      if(!parts.includes(part))continue;
      const row=rows[part]??(rows[part]=new Map());
      const span=row.get(y);
      if(span)span[1]=x;
      else row.set(y,[x,x]);
    }
  }
  return parts.map(part=>{
    const row=rows[part];
      if(!row)throw new Error(`Landmark part ${part} missing at frame ${n}`);
    const top=Math.min(...row.keys()),bottom=Math.max(...row.keys());
    const width=f=>{
      const [l,r]=row.get(Math.round(mix(bottom,top,f)))??[0,-1];
      return r-l+1;
    };
    const spans=[...row.values()];
    const left=Math.min(...spans.map(([l])=>l)),right=Math.max(...spans.map(([,r])=>r));
    return {top,bottom,left,right,height:bottom-top+1,width,maxWidth:Math.max(...spans.map(([l,r])=>r-l+1))};
  });
}
function towerRatios(){
  const {shaft,pod,mast,lotte,gold,plinth}=towerParts;
  const [S,P,M,B]=landmarkSilhouette(30,shaft,pod,mast,plinth);
  const [L]=landmarkSilhouette(325,lotte),[G]=landmarkSilhouette(975,gold);
  const h=B.bottom-M.top+1;
  const [BRevisit]=landmarkSilhouette(1365,plinth);
  if(B.bottom<S.bottom||B.height<20||Math.abs(B.bottom-BRevisit.bottom)>2||M.top<24)
    throw new Error("N Seoul Tower must be framed from plinth to mast tip in both tours");
  const namsan=frameCamera(0);
  const summitZ=namsanPeak*namsanMountain.scale;
  const towerHeight=towerProfile[2].at(-1)[0]*namsanTowerScale;
  const ratios={
    nHeightToPod:h/P.maxWidth,nShaftToPod:S.width(.5)/P.maxWidth,nPodHeight:P.height/h,
    nShaftBelowPod:(B.bottom-P.bottom)/h,nAntennaLength:(P.top-M.top)/h,
    nTowerToSummit:towerHeight/summitZ,nTowerToBox:h/(4*half*namsan.zoom*canvas.width/W),
    lotteHeightToWidth:L.height/L.maxWidth,lotteAt75:L.width(.75)/L.maxWidth,lotteAt90:L.width(.9)/L.maxWidth,
    goldHeightToWidth:G.height/G.maxWidth,goldUpperToMid:G.width(.90)/G.width(.5)
  };
  const targets=[6.59,.333,.194,.312,.494,3.67,.60,5.96,.537,.352,3.51,1];
  const tolerances=[.30,.035,.030,.030,.032,.12,.035,.24,.04,.035,.18,.03];
  for(const [i,[name,value]] of Object.entries(ratios).entries()){
    if(Math.abs(value-targets[i])>tolerances[i])
      throw new Error(`Tower ratio ${name} out of range: ${JSON.stringify(ratios)}`);
    ratios[name]=Number(value.toFixed(3));
  }
  return ratios;
}
function ddpSection(skin,y){
  const spans=[];
  for(const poly of skin){
    if(poly.every(p=>p[1]<=y)||poly.every(p=>p[1]>y))continue;
    const ends=[];
    for(const [a,b] of edges(poly)){
      if((a[1]<=y)===(b[1]<=y))continue;
      const t=(y-a[1])/(b[1]-a[1]);
      ends.push([mix(a[0],b[0],t),mix(a[2],b[2],t)]);
    }
    spans.push(ends);
  }
  return spans;
}
function ddpSpanUnion(spans){
  const merged=[];
  for(const [left,right] of spans.sort((a,b)=>a[0]-b[0])){
    const end=merged.at(-1);
    if(end&&left<=end[1]+1e-7)end[1]=Math.max(end[1],right);
    else merged.push([left,right]);
  }
  return merged;
}
function checkDdp(){
  const frame=585, shot=4, camera=frameCamera(shot);
  const [shape]=landmarkSilhouette(frame,ddpId);
  const mesh=worldMeshes.find(([id])=>id===2)[1];
  const skin=mesh.triangles.filter(t=>t.id===ddpId).map(t=>t.points);
  const shell=skin.flat();
  const [x0,y0,x1,y1]=bbox(shell);
  const entry=districts[1].entries.find(e=>e.landmark===ddp);
  const base=(entry.z??0)+.14;
  const z=shell.reduce((max,p)=>Math.max(max,p[2]-base),0);
  const section=f=>ddpSection(skin,mix(y0,y1,f));
  const hullHalf=points=>{
    const side=[];
    for(const p of points){
      while(side.length>=2&&turn(side.at(-2),side.at(-1),p)<=0)side.pop();
      side.push(p);
    }
    return side.slice(0,-1);
  };
  const sorted=shell.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const hull=[...hullHalf(sorted),...hullHalf(sorted.reverse())];
  const area=Math.abs(edges(hull).reduce((a,[p,q])=>a+p[0]*q[1]-q[0]*p[1],0))/2;
  const samples=180;
  let skinArea=0;
  for(let i=0;i<samples;i++){
    const spans=ddpSpanUnion(section((i+.5)/samples).map(s=>s.map(p=>p[0]).sort((a,b)=>a-b)));
    skinArea+=spans.reduce((sum,[left,right])=>sum+right-left,0);
  }
  const planFill=skinArea*(y1-y0)/samples/area;
  const crest=ddpCrest.slice(1,-1).map(([f])=>
    section(f).flat().reduce((h,p)=>Math.max(h,p[1]-base),0)/z);
  const crestError=Math.max(...crest.map((height,i)=>Math.abs(height-ddpCrest[i+1][1])));
  const referenceScaleHeight=z/(entry.scale*ddpVerticalMetre);
  const projection=camera.zoom*canvas.width/W;
  const lengthToHeight=(shape.right-shape.left+1)/(z*projection);
  const footprintAspect=(y1-y0)/(x1-x0);
  const planEdgeCoverage=(shape.right-shape.left+1)/
    ((Math.max(...shell.map(([u,v])=>u-v))-Math.min(...shell.map(([u,v])=>u-v)))*projection);
  if(x0<districts[1].u-half||x1>districts[1].u+half||y0<districts[1].v-half||y1>districts[1].v+half||
    Math.abs(footprintAspect-1.474)>.045||referenceScaleHeight<26||referenceScaleHeight>30||
    Math.abs(planFill-.766)>.025||crestError>.065||planEdgeCoverage<.87||
    lengthToHeight<4.6||lengthToHeight>5.6)
    throw new Error(`DDP out of frame or proportions: ${JSON.stringify({lengthToHeight,footprintAspect,planEdgeCoverage,referenceScaleHeight,planFill,crest,crestError})}`);
  return {lengthToHeight:+lengthToHeight.toFixed(3),footprintAspect:+footprintAspect.toFixed(3),
    referenceScaleHeight:+referenceScaleHeight.toFixed(2),planFill:+planFill.toFixed(3),
    crest:crest.map(n=>+n.toFixed(3)),crestError:+crestError.toFixed(3),
    planEdgeCoverage:+planEdgeCoverage.toFixed(3),silhouette:[shape.left,shape.top,shape.right,shape.bottom]};
}
const goldHeight=75, goldWidth=26.8;
function checkNature(){
  return [4,0].map((district,index)=>{
    const d=districts[district], terrain=mountainTerrain[index], shot=visit.indexOf(district);
    const landmark=index?granite:mountain;
    const {x,y,scale,volume}=d.entries.find(e=>e.landmark===landmark), [u,v]=unproject([d.center[0]+x,d.center[1]+y]);
    const [a,b]=volume?unproject(volume.slice(3,5)):[0,0];
    const layer=district+1, mesh=worldMeshes.find(([key])=>key===layer)[1], mask=worldMesh();
    const triangles=mesh.triangles.filter(t=>t.id===terrain.id);
    const trees=new Set(mesh.triangles.filter(t=>t.id>=terrain.trees&&t.id<terrain.trees+600).map(t=>t.id));
    const {zoom,x:cx,y:cy}=frameCamera(shot), factor=canvas.width/W;
    const project=([u,v,z])=>[(cx+(u-v)*zoom)*factor,(cy+((u+v)*slope-z)*zoom)*factor];
    const reference=terrainDem[index].map((row,j)=>row.map((elevation,i)=>{
      const dx=i/14-1, dy=j/14-1;
      const fade=Math.max(0,Math.min(1,(1-Math.max(Math.abs(dx),Math.abs(dy),Math.hypot(dx,dy)*.77))/.26));
      const z=Math.max(0,(elevation-terrain.floor)/(terrain.peak-terrain.floor))*terrain.rise*fade**2*(3-2*fade);
      return project([u+(a+terrain.origin[0]+dx*terrain.extent[0])*scale,
        v+(b+terrain.origin[1]+dy*terrain.extent[1])*scale,.14+z*scale]);
    }));
    const area=triangles.reduce((sum,{points:[a,b,c]})=>{
      const [ux,uy,uz]=b.map((n,i)=>n-a[i]), [vx,vy,vz]=c.map((n,i)=>n-a[i]);
      return sum+.5*Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
    },0);
    const density=1000*trees.size/area;
    const segments=reference.flatMap((row,j)=>row.flatMap((p,i)=>[
      ...(i<28?[[p,row[i+1]]]:[]),...(j<28?[[p,reference[j+1][i]]]:[])
    ]));
    triangles.forEach(({points})=>worldFace(mask,points,"#ffffff",{id:terrain.id}));
    let maxError=0;
    try{
      worldRenderer.upload(layer,mask);
      worldRenderer.draw([[layer,mask]],worldMesh(),cuts[shot]+40,frameCamera(shot),true);
      const pick=worldRenderer.read(), center=reference[14][14][0], radius=scale*zoom*factor*(terrain.extent[0]+terrain.extent[1]);
      for(let i=-10;i<=10;i++){
        const x=Math.round(center+i*.045*radius), probe=x+.5;
        const expected=segments.reduce((top,[[a,b],[c,d]])=>
          (a<=probe&&probe<c||c<=probe&&probe<a)?Math.min(top,mix(b,d,(probe-a)/(c-a))):top,Infinity);
        let y=Math.max(0,Math.floor(expected)-8);
        for(;y<canvas.height&&pick(x,y)!==terrain.id;y++);
        maxError=Math.max(maxError,Math.abs(y+.5-expected));
      }
    }finally{
      worldRenderer.upload(layer,mesh);
    }
    if(!Number.isFinite(density)||density<(index?2:19)||density>(index?5:85)||maxError>3)
      throw new Error(`Terrain ${d.cap}: ${trees.size} trees, density ${density}, DEM ridge error ${maxError}px`);
    return {mountain:d.cap,trees:trees.size,slopeArea:+area.toFixed(1),treesPer1000:+density.toFixed(2),
      maxRidgeErrorPx:+maxError.toFixed(2)};
  });
}
function goldFoot(){
  const foot=plot(0,-2,goldWidth*.55,goldWidth*.45), clip=(p,q)=>pointAt([p,q],.075);
  return foot.flatMap((p,i)=>[clip(p,foot[(i+3)%4]),clip(p,foot[(i+1)%4])]);
}
const pitch=180, half=77, slope=.548;
const iso=(u,v,z=0)=>[u-v,(u+v)*slope-z];
const unproject=([x,y],z=0)=>[((y+z)/slope+x)/2,((y+z)/slope-x)/2,z];
const placed=(symbol,u,v,scale=1)=>[symbol,...iso(u,v),scale];
const squareAxis=-24, squareOrigin=17, squareScale=.88;
const squarePoint=(u,v)=>iso(squareAxis+u*squareScale,squareOrigin+v*squareScale);
const squareParts={plaza:3920,sejong:3921,yi:3922};
const squarePlan=[[25,496],[20,474],[15,419],[9,363],[10,317],[9,147],[8,76],[0,72],[2,12],
  [15,0],[28,13],[28,165],[30,186],[38,216],[43,372],[42,415],[35,491],[32,495]]
  .map(([u,v])=>[(u-22)*.66,v*.15-11]);
const forestLake=[[24,0],[8,11],[0,39],[17,59],[32,64],[45,78],[61,107],[63,135],[83,146],[118,159],
  [134,149],[116,152],[105,140],[109,118],[99,98],[87,80],[84,59],[76,39],[62,28],[41,15]]
  .map(([u,v])=>[(u-60)*.32,(v-77)*.31]);
const coexPlan=[[144,0],[34,48],[56,98],[0,123],[53,241],[68,244],[128,378],[229,336],
  [315,299],[316,254],[297,219],[275,212],[256,160],[225,134],[196,111],[169,46]]
  .map(([u,v])=>[(u-158)*.26,(v-190)*.21]);
const [summitX,summitY]=iso(...namsanSummit).map((v,i)=>v*namsanMountain.scale+(i===0?namsanMountain.x:namsanMountain.y));
const ground=plot(0,0,2*half,2*half);
const slots=[1,2,5,0,4,8,3,6,7];
const districts=[
  ["북한산",212,255,lawn,[[granite,6,-7,1.66],[trailGate,-13,28,1.76]]],
  ["동대문",131,171,pavement,[[ddp,10,13,1.98],[gwangjang,-61,-35,1.62],placed(heunginjimun,48,-48,1.24)]],
  ["서울숲 · 성수",166,207,"#c4d49e",[placed(forest,3,-38)]],
  ["경복궁 · 광화문광장",147,183,pavement,[placed(palace,squareAxis,-41,2.08),placed(gate,squareAxis,-.5,1.13),
    placed(gwanghwamunSquare,squareAxis,squareOrigin,squareScale)]],
  ["남산",0,0,"#c5d2a1",[[mountain,namsanMountain.x,namsanMountain.y,namsanMountain.scale],
    [tower,summitX,summitY,namsanTowerScale,namsanPeak*namsanMountain.scale],
    [namdaemun,-62,-27,1.53],[pavilion,34,45,1.38],placed(sungnyemun,-26,44,1.02)]],
  ["잠실",73,106,pavement,[[lotte,63,7,1.54],placed(magicIsland,9,19),placed(olympic,-26,-48,.76),
    placed(jamsilBaseball,-48,-18)]],
  ["여의도",179,218,pavement,[[yeouido,-92,14,1.78],placed(assemblyHall,-32,-43,1.29)]],
  ["반포",98,139,lawn,[[picnic,-52,28,1.38],[floatingDeck,41,7,1.30]]],
  ["강남 · 코엑스",197,238,pavement,[placed(coex,0,-5)]]
].map(([cap,start,end,land,icons],id)=>{
  const slot=slots[id];
  return {id,cap,start,end,land,icons,u:(slot%3-1)*pitch,v:(Math.floor(slot/3)-1)*pitch};
});
for(const d of districts)d.center=iso(d.u,d.v);
const riverCourse=[[-272,-6],[-231,10],[-188,30],[-170,106],[-151,143],[-132,147],[-64,115],
  [-20,89],[45,56],[117,34],[169,32],[204,54],[229,51],[260,5],[272,-55]];
const river=curve(riverCourse.map(p=>iso(...p)));
const water=ribbon(river,t=>16+5*Math.sin(t*4.7)**2);
const nearWater=p=>river.some(q=>dist(p,q)<24);
const banpoBridge=2;
const bridges=[[-195,27],[-166,116],[-132,147],[-20,89],[117,34],[169,32],[229,51]].map(([u,v],i)=>
  i===1?[iso(u-29,v-19),iso(u+25,v+18)]:[iso(u,v-27),iso(u,v+30)]);
const cuts=[0,65,260,390,520,650,780,910,1040,1170,1300,1430,1560];
const visit=[4,null,5,2,1,0,3,6,7,8,4,null];
const phase=t=>(t%1+1)%1;

const districtTrees=[
  ["zelkova","pine","pine","pine"],["zelkova","ginkgo","willow","zelkova"],
  ["plane","willow","plane","zelkova"],["zelkova","ginkgo","zelkova","zelkova"],
  ["zelkova","pine","zelkova","pine"],["cherry","willow","cherry","cherry"],
  ["cherry","ginkgo","cherry","willow"],["plane","willow","willow","plane"],
  ["ginkgo","ginkgo","zelkova","ginkgo"]
];
const amenities=[
  [[-38,34,"kiosk"],[32,49,"mat"],[-60,40,"garden"],[75,27,"bench"]],
  [[-15,51,"truck"],[-6,3,"ramen"],[48,-31,"garden"],[57,-41,"kiosk"],[79,30,"mat"],[8,-27,"terrace"]],
  [[-23,-5,"ramen"],[28,4,"mat"],[65,8,"mat"],[38,23,"kiosk"],[30,33,"dock"]],
  [[-42,32,"garden"],[-20,46,"kiosk"],[34,22,"garden"],[14,53,"bench"]],
  [[-62,33,"ramen"],[22,30,"mat"],[1,35,"garden"],[51,-9,"kiosk"],[-108,17,"truck"]],
  [[-28,8,"truck"],[28,18,"fountain"],[46,36,"kiosk"],[73,25,"ramen"],[-50,54,"garden"],[-48,-22,"bench"],[2,11,"terrace"]],
  [[40,13,"ramen"],[54,36,"truck"],[11,-13,"fountain"],[-43,9,"dock"],[-28,-39,"kiosk"],[22,39,"mat"],[62,-28,"kiosk"],[39,-24,"garden"],[-1,-24,"terrace"]],
  [[-58,-13,"mat"],[1,1,"mat"],[10,20,"mat"],[26,30,"mat"],[10,41,"ramen"],[44,38,"kiosk"],[46,19,"dock"],[-40,23,"truck"],[-3,-42,"mat"],[16,-33,"mat"],[33,-22,"garden"],[-18,-22,"terrace"]],
  [[-46,4,"truck"],[-14,3,"fountain"],[16,-5,"kiosk"],[39,32,"ramen"],[-25,45,"garden"],[66,15,"mat"],[-29,-32,"kiosk"],[3,-28,"garden"],[-11,-15,"terrace"]]
];
const cycleways={
  2:[[-110,11],[-77,16],[-58,25]],
  7:[[-81,36],[-67,37],[-42,39],[-11,34],[18,27],[47,32],[63,33]]
};
const queueStalls=new Set(["ramen","kiosk","truck"]);
const crowdBaseline=[
  [29,15,23],[30,29,22],[31,14,27],[33,23,26],[15,10,16],
  [27,23,22],[29,20,24],[36,32,32],[32,30,22]
];
const parkWalks={
  2:[[[-116,27],[-76,37],[-48,54],[-10,67]],[iso(49,-44),iso(49,-1)]],
  3:[[squarePoint(-15,0),squarePoint(-15,62)],[squarePoint(16,0),squarePoint(16,62)],[iso(19,-13),iso(19,54)]],
  5:[[iso(-68,-41),iso(-68,-12),iso(-50,3),iso(-34,-6),iso(-28,9)]],
  6:[[[11,-16],[45,-23],[78,-13]],[[29,46],[42,52],[62,44]]],
  7:[[[-104,30],[-77,42],[-53,57],[-11,72]], [[-61,-18],[-46,-6],[-29,-8],[-8,-18]]]
};
const extraAmenities={
  0:[[29,46,"bollards"]],
  1:[[33,50,"lamp"],[32,57,"bench"],[-8,56,"map"],[28,38,"vending"]],
  2:[[-53,52,"bench"],[-25,58,"mat"],[-14,48,"lamp"],[19,50,"bollards"]],
  3:[[-35,42,"lamp"],[-38,49,"bench"],[39,50,"map"],[-17,61,"bollards"],
    [...iso(21,24),"garden"],[...iso(34,36),"bench"],[...iso(18,5),"map"]],
  4:[[24,37,"bench"],[7,47,"lamp"],[-30,35,"map"],[21,49,"vending"]],
  5:[[16,56,"vending"],[-43,4,"lamp"],[-51,8,"bench"],[-59,13,"map"],[-67,17,"bench"],[-51,26,"lamp"],[86,30,"lamp"]],
  6:[[-24,45,"bollards"]],
  7:[[-67,31,"bench"],[-65,51,"mat"],[-38,-13,"terrace"],[-36,53,"mat"],[-75,41,"bollards"]],
  8:[[-4,51,"vending"],[48,51,"garden"],[53,49,"bench"]]
};
const scenes=[
  {
    path:[[0,73],[-24,53],[-7,40],[-14,24],[15,10]],
    buildings:[[-61,17,26,15,16,7,0,"산장"],[51,23,24,14,15,6,1,"안내소"],[20,53,21,12,10,4,6,"쉼터"]],
    trees:[[-108,9,1.02,1],[-86,30,1,1],[-53,35,1.1,0],[-31,52,.85,0],[56,43,1.05,1],[79,29,.93,1],[108,10,1.05,0],[5,67,.83,0],[35,64,.87,3]],
    props:[[-28,29,"map"],[27,39,"bench"],[-49,46,"stall"],[48,58,"garden"],[119,7,"garden"]]
  },
  {
    court:[0,29,62,52,"#e7e0d2"],
    path:[[-108,22],[-77,23],[-70,37],[-38,52],[-5,59],[23,55]],
    buildings:[[-83,-5,25,15,26,0,0,"동대문"],[-30,-50,29,15,24,4,9,"원단"],[81,-23,24,17,8,3,5,"시장"],[-30,-16,26,13,17,7,3,"식당"],[1,-61,20,12,25,5,1,"한복"],[-48,-6,20,11,13,6,6,"편의점"],[106,1,20,12,8,2,2,"수선"]],
    trees:[[83,25,1.2,2],[-91,21,1.1,0],[15,58,1.01,3],[27,-48,1.04,1]],
    carts:[[19,45],[-63,42],[35,42],[66,36]],
    props:[[-109,13,"stop"],[55,26,"poster"],[-5,67,"stall"],[40,-35,"garden"],[111,-12,"poster"]]
  },
  {
    path:[[-105,20],[-67,26],[-34,40],[2,31],[38,22]],
    buildings:[[-83,17,29,17,10,0,8,"공방"],[-22,-56,30,18,10,5,8,"성수창고"],[101,-14,23,13,9,0,1,"카페"],
      [79,-29,20,14,9,5,9,"성수"],[22,-65,21,11,8,0,6,"꽃집"]],
    trees:[[-112,-5,1.07,0],[-73,-7,1.27,2],[-37,-37,1.14,2],[-24,-18,1.10,2],[-45,37,1.23,0],[-4,57,1.24,2],[54,9,1.15,1],[112,0,.95,3]],
    props:[[-100,22,"stop"],[-64,31,"garden"],[-26,47,"tent"],[-12,22,"garden"],[27,23,"map"],[18,41,"garden"],[75,19,"stall"]],
    gardens:[[-37,-3,24,15],[-13,6,14,11]]
  },
  {
    path:[[-98,12],[-57,21],[-11,53],[23,65]],
    buildings:[],
    homes:[[89,8,21,7],[56,32,19,6]],
    trees:[[-109,13,1.02,0],[71,31,1.12,1],[45,49,1.15,2],[-43,48,1.06,3],[17,65,.83,0],[-22,60,.88,2],[26,35,.95,1],[61,-38,.93,0]],
    props:[[-95,25,"map"],[-72,27,"garden"],[-34,26,"poster"],[58,39,"garden"],[32,58,"stall"],[2,69,"bench"],[113,6,"garden"],
      [...iso(29,4),"lamp"],[...iso(28,19),"bench"],[...iso(29,45),"garden"],[...iso(35,-20),"garden"]]
  },
  {
    path:[[-118,12],[-78,26],[-39,41],[11,48],[47,57]],
    buildings:[[-86,1,27,17,23,0,1,"남산"],[66,19,30,16,19,6,8,"전망대"],[-25,54,26,14,16,4,6,"찻집"],[-110,-5,19,11,17,3,3,"약국"],[-48,28,23,12,14,5,5,"칼국수"],[53,-30,25,16,20,2,7,"회현"],[104,6,20,12,13,7,1,"매점"]],
    trees:[[-66,35,1.14,2],[-47,7,1.13,0],[46,12,1.05,1],[22,57,1.12,0],[23,-40,1.08,1],[38,-29,.94,0],[81,28,1.02,2]],
    carts:[[-10,46],[-73,27],[-85,35]],
    props:[[-112,15,"stop"],[75,37,"map"],[-36,44,"poster"],[52,38,"garden"],[-9,69,"garden"]]
  },
  {
    court:[-6,24,60,46,"#e6e0d4"],
    path:[[-104,19],[-71,27],[-26,44],[13,49],[37,58]],
    buildings:[[-72,-9,27,15,12,8,7,"잠실"],[-8,54,27,12,8,2,9,"백화점"],[-79,26,26,13,11,1,3,"놀이공원"],[-47,43,23,12,9,4,7,"아파트"],[-106,7,24,15,20,7,7,"아파트"],[25,51,19,11,8,3,6,"아이스크림"],[100,8,24,13,20,9,8,"호텔"],
      [...iso(7,-56),20,9,19,4,7,"잠실"],[...iso(7,-40),20,9,17,2,7,"잠실"]],
    trees:[[-38,-14,1.1,2],[-19,47,1.25,0],[46,31,1.2,3],[-3,62,1.15,2],[12,64,.97,2],[26,62,1.08,2],
      ...[-61,-48,-35,-22,-9].map((v,i)=>[...iso(-68,v),.68+i%2*.12,0])],
    carts:[[-12,53],[37,56],[-62,38]],
    props:[[-102,23,"stop"],[-34,56,"poster"],[7,62,"garden"],[72,32,"bench"],[15,-9,"garden"]]
  },
  {
    court:[-30,31,57,46,"#eee8de"],
    path:[[-106,13],[-63,27],[-19,37],[8,58]],
    buildings:[[-46,-38,22,13,10,0,0,"여의도"],[23,-42,22,14,10,4,9,"증권"],[28,25,31,18,19,6,8,"선착장"],[82,0,27,14,19,7,1,"한강"],[-7,48,28,16,25,2,7,"오피스"],[-71,30,25,13,15,8,6,"커피"],[105,14,21,11,16,9,2,"한강공원"]],
    trees:[[-107,15,1.11,2],[-42,34,1.16,1],[14,50,1.23,0],[28,55,1.09,0],[42,57,1.16,2],[51,-15,1.2,1]],
    carts:[[-51,20],[66,18],[30,53]],
    props:[[-57,43,"stop"],[58,22,"map"],[81,12,"bench"],[-11,61,"poster"],[12,63,"garden"]],
    gardens:[[59,-23,20,14],[13,-14,16,12]]
  },
  {
    path:[[-115,12],[-78,24],[-48,50],[-7,64]],
    buildings:[[-68,-5,30,17,22,4,7,"반포"],[-104,10,21,13,12,1,1,"매점"],[-22,41,24,13,12,6,6,"한강"],[-30,5,29,18,17,9,8,"자전거"]],
    trees:[[-87,22,1.15,2],[-52,30,1.12,0],[-32,51,1.19,2],[7,67,1.05,1],[-38,-22,1.14,1],[-60,-7,1.02,2],[-74,31,.92,0],[24,56,.89,3],[-20,-38,.95,2],[4,-31,.96,0],[20,-19,.96,2],[21,40,.93,1]],
    carts:[[-17,62],[-43,54]],
    props:[[-108,22,"map"],[-76,7,"garden"],[-56,43,"tent"],[-48,58,"tent"],[-35,62,"garden"],[0,55,"tent"],[29,47,"bench"],[79,-5,"garden"],[110,7,"map"],[-14,-16,"tent"],[-32,-16,"tent"],[5,-16,"map"]],
    gardens:[[-12,-27,24,16],[3,-12,18,15]]
  },
  {
    court:[6,31,62,53,"#e8e3d7"],
    path:[[-91,25],[-48,32],[-13,48],[26,52],[45,50]],
    buildings:[[-68,-19,30,21,11,0,5,"강남"],[-90,14,26,19,15,2,2,"극장"],[71,-7,24,15,17,4,9,"상가"],[65,38,22,12,10,3,3,"음반"],[-22,-57,27,15,28,8,7,"아파트"],[24,-49,25,14,23,9,9,"학원"],[-48,34,17,10,3.2,7,6,"편의점"],[104,5,20,12,11,5,8,"카페"],[-11,66,18,10,10,4,6,"분식"]],
    trees:[[-41,49,1.15,2],[29,48,1.22,0]],
    carts:[[22,56],[-62,37]],
    props:[[-104,26,"stop"],[-61,51,"poster"],[-9,49,"map"],[77,27,"poster"],[44,44,"bench"],[89,23,"garden"]]
  }
];
function tileEntries(d){
  const [X,Y]=d.center, entries=[];
  const {path:walk,buildings,trees,carts=[],homes=[],props=[]}=scenes[d.id];
  const add=(x,y,scale,type,volume,details={})=>entries.push({x,y,scale,type,volume,...details});
  const prop=(x,y,scale,type)=>add(x,y,scale*(propScale[type]??1),type,propVolumes[type]);
  const dry=(x,y)=>inPoly([x,y],ground)&&!nearWater([x+X,y+Y]);
  const dryFoot=foot=>foot.every(([x,y])=>inPoly([x,y],ground)&&!inPoly([x+X,y+Y],water))&&
    !river.some(([x,y])=>inPoly([x-X,y-Y],foot));
  const plots=[...buildings.map(([x,y,w,depth])=>[x,y,w,depth]),...homes.map(([x,y,w])=>[x,y,w,w*.47])]
    .filter(args=>dryFoot(plot(...args)));
  const spans=(x,y)=>[(y/slope+x)/2,(y/slope-x)/2];
  const intersects=([x,y,w,depth],[a,b,ww,dd])=>{
    const [u,v]=spans(x-a,y-b);
    return Math.abs(u)<(w+ww)/2&&Math.abs(v)<(depth+dd)/2;
  };
  const room=(x,y,w,depth)=>{
    const base=[x,y,w,depth];
    for(const scale of [1.41,1.31,1.21,1.11,1]){
      const candidate=[x,y,w*scale,depth*scale];
      if(dryFoot(plot(...candidate))&&plots.every(p=>intersects(base,p)||!intersects(candidate,p)))return scale;
    }
    return 1;
  };
  d.lots=[];
  for(let [x,y,w,depth,h,palette,form,sign] of buildings){
    if(!dry(x,y)||!dryFoot(plot(x,y,w,depth)))continue;
    const growth=room(x,y,w,depth);
    w*=growth;depth*=growth;
    h*=d.id===8?1.20:1.41;
    const footprint=plot(x,y,w,depth);
    if(!dryFoot(footprint))continue;
    d.lots.push(footprint);
    add(x,y,1,"building",[w,depth,h],{palette,form,sign});
  }
  for(let [x,y,w,h] of homes){
    if(!dryFoot(plot(x,y,w,w*.47)))continue;
    w*=room(x,y,w,w*.47);h*=1.28;
    const foot=plot(x,y,w,w*.47);
    if(!dryFoot(foot))continue;
    d.lots.push(foot);
    add(x,y,1,"hanok",[w,w*.47,h+w*.12]);
  }
  for(const [j,[x,y,s,i]] of trees.entries()){
    if(!dry(x,y))continue;
    add(x,y,s,"tree",[2.6,2.6,12],{species:districtTrees[d.id][i],seed:d.id*101+j+11});
  }
  const free=(x,y)=>dry(x,y)&&!d.lots.some(foot=>inPoly([x,y],foot));
  for(const [x,y,kind] of amenities[d.id]){
    if(kind==="dock"? !inPoly([x,y],ground)||!nearWater([x+X,y+Y]):!free(x,y))continue;
    prop(x,y,1.23,kind);
  }
  for(const [x,y] of carts)if(free(x,y))prop(x,y,1.35,"stall");
  for(const [x,y,kind] of props)if(free(x,y))prop(x,y,1.18,kind);
  for(const [i,[x,y]] of walk.slice(1,-1).entries()){
    if(free(x+5,y+5)){
      const type=i%2?"bench":"lamp";
      prop(x+5,y+5,1.25,type);
    }
    if(free(x-13,y+9)&&[1,4,6,8].includes(d.id)){
      const type=i%2?"lamp":"stall";
      prop(x-13,y+9,1.35,type);
    }
  }
  for(const [x,y,type] of extraAmenities[d.id]??[]){
    const [w,l]=propVolumes[type], k=propScale[type]??1, footprint=plot(x,y,w*k,l*k);
    if(free(x,y)&&dryFoot(footprint)&&d.lots.every(lot=>!overlaps(geom(lot),geom(footprint))))
      prop(x,y,1,type);
  }
  for(const entry of entries.filter(e=>(e.type==="building"&&e.sign)||e.type==="hanok")){
    const [w,l]=entry.volume;
    const type=entry.type==="hanok"?"plant":/시장|식당|칼국수|떡집/.test(entry.sign)?"produce":
      /커피|카페|찻집/.test(entry.sign)?"menu":
      ["plant","bike","sandwich","scooter"][(entry.form+d.id)%4];
    const volume=propVolumes[type], k=propScale[type]??1;
    for(const u of [-w*.31,w*.32,0]){
      const [a,b]=iso(u,l/2+volume[1]*k/2+1.25),x=entry.x+a,y=entry.y+b;
      const foot=geom(plot(x,y,volume[0]*k,volume[1]*k));
      if(free(x,y)&&dryFoot(foot.foot)&&entries.every(e=>{
        const [ew,el,,dx=0,dy=0]=e.volume, k=e.scale;
        return !overlaps(foot,geom(plot(e.x+dx*k,e.y+dy*k,ew*k,el*k)));
      })){
        prop(x,y,1,type);
        break;
      }
    }
  }
  const support=[...entries].sort((a,b)=>a.y-b.y);
  for(const [i,entry] of support.entries()){
    entry.start=.18+.37*i/Math.max(1,support.length-1);
    entry.span=.38;
  }
  for(const [i,[landmark,x,y,scale,z=0]] of d.icons.entries()){
    entries.push({x,y,z,scale,landmark,start:.10+i*.115,span:.63-i*.08});
  }
  return entries.sort((a,b)=>a.y-b.y);
}
const arms=[-90,90];
const nominalStoreyHeight=4.65, adultHeight=2.64;
const vehicleMetres={
  sedan:[4.72,1.84,1.46],hatch:[3.60,1.60,1.49],suv:[4.63,1.87,1.67],
  taxi:[4.90,1.86,1.64],bus:[10.95,2.49,3.18],truck:[5.10,1.74,2.07],
  delivery:[2.05,.72,1.76],cruise:[16,4.75,4.35],waterTaxi:[9.6,2.82,2.45],
  motorboat:[5.5,2.10,1.11],swan:[2.75,1.58,1.68]
};
function vehicle(type){
  const [length,widthBody,height]=vehicleMetres[type].map(m=>m*nominalStoreyHeight/3);
  return {type,length,widthBody,height,align:true,z:0};
}
const pedestrian={length:1.18,widthBody:1.02,z:0,height:adultHeight};
const propScale={bench:.60,stall:.66,tent:.65,mat:.60,terrace:.68,ramen:.66,kiosk:.66,truck:.67,
  stop:.66,map:.58,poster:.62,lamp:.68,vending:.57,bollards:.70,produce:.55,menu:.64,sandwich:.63,
  plant:.64,bike:.64,scooter:.66};
const propVolumes={
  bench:[6,2,1.18],stall:[9,5,6.4],tent:[11,6,8],mat:[10,7,1],terrace:[18,12,1.75],
  fountain:[12,9,2],dock:[17,5,2,4,2],ramen:[9,5.6,6],kiosk:[9,5.6,6],
  truck:[16,5.6,5,2.5,1.3],garden:[11,6,1.4],stop:[13,5.4,8],map:[5.7,1,8,6.3,1.6],
  poster:[5.7,1,8,2.8,1.6],lamp:[1.2,1.2,11],vending:[2.55,1.58,5.2],bollards:[5.0,.7,2.1],
  produce:[4.7,2.1,2.7],menu:[2.05,1.08,3.57],sandwich:[2.13,1.4,2.85],
  plant:[1.7,1.7,3.45],bike:[3.95,1.07,2.92],scooter:[4.27,1.25,3.14]
};
const landmarkVolumes=new Map([
  [granite,[[76,68,46,5,-7]]],[trailGate,[[27,9,14]]],
  [gwangjang,[[34,22,15]]],[forest,[[33,25,4,29,-15],[38,28,4,-54,-4]]],
  [palace,[[49,32,33,-2,0]]],[bukchon,[[35,22,17]]],[gate,[[36,16,23],
    ...[-28,28].map(x=>[22,4.6,5.22,...iso(x,-2)]),...[-15.8,15.8].map(x=>[3.4,3.5,3.18,...iso(x,11)])]],
  [gwanghwamunSquare,[[8,7,18,...iso(0,16)],[6,6,20,...iso(0,49)],
    [24,19,16,...iso(-45,13)],[19,10,17,...iso(-43,-7)]]],
  [heunginjimun,[[31,20,27]]],[sungnyemun,[[31,18,25]]],[assemblyHall,[[35,24,28]]],
  [magicIsland,[[15,12,31,-24,-7]]],
  [mountain,[[53,39,24,16,-10]]],[tower,[[6.4,6.4,7.8]]],
  [namdaemun,[[34,23,14]]],[pavilion,[[27,12,15,0,5]]],
  [lotte,[[26,17,6,0,3]]],[olympic,[[54,29,7]]],[jamsilBaseball,[[33,32,6.3]]],[yeouido,[[32,20,6,0,4]]],
  [picnic,[[11,6,8,-18,-4],[11,6,8,-2,4],[11,6,8,14,-4]]],
  [floatingDeck,[[21,18,24,-1,2],[14,12,9,-22,-8],[13,12,8,20,6]]],
  [coex,[[55,47,18,18,-9],[46,28,14,-20,9],[41,29,32,...iso(12,34)],
    [28,11,39,...iso(-29,31)],[20,15,57,...iso(51,2)]]]
]);
const riverIsland=[iso(-224,11),iso(-210,11),iso(-196,19),iso(-208,21),iso(-220,17)];
const bbox=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),
  Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
const over=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const geom=foot=>({foot,box:bbox(foot),edges:edges(foot)});
function cutsEdge(a,b){
  return a.some(([p,q])=>b.some(([r,s])=>turn(p,q,r)*turn(p,q,s)<0&&turn(r,s,p)*turn(r,s,q)<0));
}
function overlaps(a,b){
  return over(a.box,b.box)&&(a.foot.some(p=>inPoly(p,b.foot))||b.foot.some(p=>inPoly(p,a.foot))||
    cutsEdge(a.edges,b.edges));
}
function inside(a,b){
  return a.box[0]>=b.box[0]&&a.box[1]>=b.box[1]&&a.box[2]<=b.box[2]&&a.box[3]<=b.box[3]&&
    a.foot.every(p=>inPoly(p,b.foot))&&!cutsEdge(a.edges,b.edges);
}
function worldVolume(foot,height,z=0){
  return {...geom(foot),height,z};
}
function localVolume(d,{x,y,z=0,scale:k},[w,l,h,dx=0,dy=0,dz=0]){
  const [X,Y]=d.center;
  return worldVolume(plot(X+x+dx*k,Y+y+dy*k,w*k,l*k),h*k,z+dz*k);
}
const mountainIndex=d=>d.id===0?1:d.id===4?0:-1;
const isMountain=e=>e.landmark===granite||e.landmark===mountain;
function terrainFootprints(d,entry,padding=0){
  if(isMountain(entry))return [];
  if(entry.landmark===tower){
    const [u,v]=unproject([d.center[0]+entry.x,d.center[1]+entry.y]);
    const diameter=towerPlinth[0][1]*entry.scale;
    return [{points:worldEllipse(diameter,diameter,24).map(([x,y])=>[u+x,v+y]),base:entry.z+.14}];
  }
  const volumes=entry.volume?[entry.volume]:landmarkVolumes.get(entry.landmark);
  return volumes.map(([w,l,h,x,y,z])=>{
    const roof=entry.type==="building"?2:0;
    const volume=localVolume(d,entry,[w+roof+padding,l+roof+padding,h,x,y,z]);
    return {points:volume.foot.map(p=>unproject(p)),base:volume.z+.14};
  });
}
function terrainSurface(triangles){
  return triangles.map(points=>({points,box:bbox(points)}));
}
function terrainIntrusion(surface,{points,base}){
  const box=bbox(points);
  let excess=0;
  for(const triangle of surface){
    if(!over(box,triangle.box))continue;
    for(const p of clipWorldPolygon(triangle.points,points))excess=Math.max(excess,p[2]-base);
  }
  return excess;
}
function groundMountainEntries(d,index){
  const entry=d.entries.find(isMountain), [u,v]=unproject([d.center[0]+entry.x,d.center[1]+entry.y]);
  const surface=terrainSurface(mountainGeometry(index).cells.flatMap(({points:[a,b,c,e]})=>
    [[a,b,c],[a,c,e]].map(triangle=>triangle.map(([x,y,z])=>[u+x*entry.scale,v+y*entry.scale,z*entry.scale+.14]))));
  const fixed=d.entries.filter(e=>isMountain(e)||e.landmark===tower);
  const candidates=d.entries.filter(e=>!fixed.includes(e));
  const clear=e=>terrainFootprints(d,e,4).every(foot=>terrainIntrusion(surface,foot)<.001);
  const occupied=candidates.filter(clear).flatMap(e=>terrainFootprints(d,e).map(f=>geom(f.points)));
  const slab=geom(shifted(ground,...d.center).map(p=>unproject(p)));
  const river=geom(water.map(p=>unproject(p)));
  const offsets=[];
  for(let y=-74;y<=74;y+=2)for(let x=-100;x<=100;x+=2)offsets.push([x,y]);
  offsets.sort(([a,b],[x,y])=>a*a+b*b-x*x-y*y);
  const moving=candidates.filter(e=>!clear(e)).sort((a,b)=>
    Number(Boolean(b.landmark||b.type==="building"))-Number(Boolean(a.landmark||a.type==="building")));
  for(const e of moving){
    search: for(const scale of [1,.9,.8,.7,.6])for(const [x,y] of offsets){
      const next={...e,x:e.x+x,y:e.y+y,scale:e.scale*scale};
      const feet=terrainFootprints(d,next).map(f=>geom(f.points));
      if(!feet.every(f=>inside(f,slab)&&!overlaps(f,river)&&!occupied.some(g=>overlaps(f,g)))||!clear(next))continue;
      Object.assign(e,next);
      occupied.push(...feet);
      break search;
    }
  }
}
function checkMountainClearance(){
  return districts.filter(d=>mountainIndex(d)>=0).map(d=>{
    const id=mountainTerrain[mountainIndex(d)].id;
    const mesh=worldMeshes.find(([key])=>key===d.id+1)[1];
    const surface=terrainSurface(mesh.triangles.filter(t=>t.id===id).map(t=>t.points));
    if(!surface.length)throw new Error(`Missing rendered terrain mesh for ${d.cap}`);
    let footprints=0, maxIntrusion=0;
    for(const entry of d.entries)for(const foot of terrainFootprints(d,entry)){
      const excess=terrainIntrusion(surface,foot);
      if(excess>.001)throw new Error(`${d.cap}: ${entry.sign??entry.type??entry.landmark.description} intersects rendered terrain by ${excess.toFixed(3)}`);
      maxIntrusion=Math.max(maxIntrusion,excess);
      footprints++;
    }
    return {mountain:d.cap,footprints,maxIntrusion:+maxIntrusion.toFixed(4)};
  });
}
function lineGap(p,a,b){
  const dx=b[0]-a[0], dy=b[1]-a[1], t=seg((p[0]-a[0])*dx+(p[1]-a[1])*dy,0,dx*dx+dy*dy);
  return dist(p,[a[0]+dx*t,a[1]+dy*t]);
}
function follows(foot,path,width){
  return foot.every(p=>path.some((q,i)=>i>0&&lineGap(p,path[i-1],q)<width));
}
function bodyAt(p,angle,length,width,z,height){
  const c=Math.cos(angle),s=Math.sin(angle);
  const foot=[[-length/2,-width/2],[length/2,-width/2],[length/2,width/2],[-length/2,width/2]]
    .map(([x,y])=>[p[0]+x*c-y*s,p[1]+x*s+y*c]);
  return {...geom(foot),p,angle,z,height,pos:unproject([p[0],p[1]-z],z)};
}
const sidewalk=(v,vertical=false)=>vertical?[iso(v,-73),iso(v,73)]:[iso(-73,v),iso(73,v)];
const roadTrack=(a,v,vertical=false)=>vertical?[iso(a+v,-278),iso(a+v,278)]:[iso(-278,a+v),iso(278,a+v)];
const roadways=arms.flatMap(a=>[roadTrack(a,0),roadTrack(a,0,true)]);
const riverFoot=geom(water);
const bridgeRoad=geom(ribbon(bridges[banpoBridge],()=>4.5));
const railTrack=[iso(-257,-94.5),iso(257,-94.5)];
const bridgeGeometry=bridges.map((span,index)=>{
  const featured=index===banpoBridge, seongsu=index===4, z=featured?8:6, w=featured?4.5:4.6;
  const pierPositions=featured?[.11,.22,.33,.44,.55,.66,.77,.88]:[.24,.50,.76];
  const piers=pierPositions.map(t=>({p:pointAt(span,t),w:featured?3.8:3.1,d:featured?4:3.2}));
  return {span,z,w,deck:ribbon(span,()=>w),piers,featured,seongsu};
});
function bridgeSlabGeometry({piers,deck},boundary){
  const clip=foot=>clipWorldPolygon(foot.map(p=>unproject(p)),boundary);
  const deckFoot=clip(deck);
  const pierFeet=deckFoot.length?piers.map(({p,w,d})=>clip(plot(...p,w,d))).filter(p=>p.length>=3):[];
  return {deckFoot,pierFeet};
}
const bridgeSolids=bridgeGeometry.flatMap(bridge=>districts.flatMap(d=>{
  const {deckFoot,pierFeet}=bridgeSlabGeometry(bridge,shifted(ground,...d.center).map(p=>unproject(p)));
  const solids=pierFeet.map(foot=>worldVolume(foot.map(p=>iso(...p)),bridge.z));
  if(deckFoot.length>=3)solids.push(worldVolume(deckFoot.map(p=>iso(...p)),2,bridge.z-2));
  return solids;
}));
let collisionWorld, worldRoutes=[], worldFrames=[], crossings=[];
const crossingPeriod=264, crossingStart=58, crossingEnd=180;
const crossingClock=(n,cross)=>((n+cross.offset)%crossingPeriod+crossingPeriod)%crossingPeriod;
const crossingOpen=(n,cross)=>n>=cross.ready&&crossingClock(n,cross)>=crossingStart&&crossingClock(n,cross)<crossingEnd;
const crossingStopsRoad=(n,cross)=>n>=cross.ready&&crossingClock(n,cross)>=crossingStart-34&&crossingClock(n,cross)<crossingEnd+10;
const solidHit=(a,b)=>a.z<b.z+b.height-.05&&a.z+a.height>b.z+.05&&overlaps(a,b);
function allowed(body,route){
  const {d,kind,track,walkway=track,width}=route;
  if(kind==="boat"){
    if(!inside(body,d.surface)||!inside(body,route.basin??riverFoot))return false;
  }else if(kind==="road"){
    if(!roadways.some(path=>follows(body.foot,path,11.5)))return false;
  }else if(kind==="bridge"){
    if(!inside(body,bridgeRoad))return false;
  }else if(kind==="rail"){
    if(!follows(body.foot,railTrack,4))return false;
  }else if(kind==="cross"){
    if(!inside(body,route.cross.walkway)||overlaps(body,riverFoot))return false;
  }else{
    if(!inside(body,d.surface)||overlaps(body,riverFoot)||!follows(body.foot,walkway,width))return false;
  }
  return !(d?.blockers??collisionWorld).some(v=>solidHit(body,v));
}
function poseOn(path,t,route,headingOffset=0){
  if(route.type){
    const p=pointAt(path,t);
    const a=pointAt(path,Math.max(0,t-.002)), b=pointAt(path,Math.min(1,t+.002));
    const [du,dv]=unproject([b[0]-a[0],b[1]-a[1]]);
    const angle=Math.atan2(dv,du)+headingOffset, c=Math.cos(angle), s=Math.sin(angle);
    const foot=worldRect(route.length,route.widthBody).map(([u,v])=>{
      const [x,y]=iso(u*c-v*s,u*s+v*c);
      return [p[0]+x,p[1]+y];
    });
    return {...geom(foot),p,angle,z:route.z,height:route.height,pos:unproject([p[0],p[1]-route.z],route.z)};
  }
  const i=Math.min(path.length-2,Math.floor(t*(path.length-1))), a=path[i],b=path[i+1];
  const angle=route.align?Math.atan2(b[1]-a[1],b[0]-a[0]):0;
  return bodyAt(pointAt([a,b],t*(path.length-1)-i),angle,route.length,route.widthBody,route.z,route.height);
}
function boatShuttle(route,progress){
  const leg=progress*2, step=leg%1, returning=leg>=1;
  const travel=Math.min(step/.92,1);
  const rotation=Math.max(0,(step-.92)/.08);
  const t=returning?1-travel:travel;
  return poseOn(route.track,mix(route.a,route.b,t),route,PI*(Number(returning)+rotation));
}
function boatTurnEnds(route){
  const canTurn=t=>Array.from({length:16},(_,i)=>poseOn(route.track,t,route,tau*i/16))
    .every(body=>allowed(body,route));
  const points=Array.from({length:33},(_,i)=>mix(route.a,route.b,i/32)).filter(canTurn);
  if(points.length<2)return null;
  return [points[0],points.at(-1)];
}
function fitRuns(path,route,count){
  const runs=[];
  let start=null;
  for(let i=0;i<=count;i++){
    if(allowed(poseOn(path,i/count,route),route)){if(start===null)start=i;}
    else if(start!==null){runs.push([start/count,(i-1)/count]);start=null;}
  }
  if(start!==null)runs.push([start/count,1]);
  return runs;
}
function parkCrowds(d){
  const paths=[...(parkWalks[d.id]??[]),scenes[d.id].path,
    ...[-72,72].flatMap(v=>[sidewalk(v),sidewalk(v,true)])];
  const lanes=paths.map(path=>shifted(path,...d.center));
  const capacity=[29,28,35,34,19,34,30,39,30][d.id];
  const claimed=[], crowd=[], pairs=[];
  const rnd=rng(647+d.id*103);
  const makeRoute=(track,walkway,width,seed,extra={})=>({d,track,walkway,width,kind:"foot",
    ...pedestrian,seed,a:0,b:1,...extra});
  const reserve=routes=>{
    const boxes=[];
    for(const route of routes){
      const poses=route.fixed?[route.fixed]:Array.from({length:9},(_,p)=>poseOn(route.track,p/8,route));
      if(!poses.every(b=>allowed(b,route)))return false;
      const [x0,y0,x1,y1]=bbox(poses.flatMap(p=>p.foot));
      const envelope=geom([[x0-.01,y0-.01],[x1+.01,y0-.01],[x1+.01,y1+.01],[x0-.01,y1+.01]]);
      if([...claimed,...boxes].some(p=>overlaps(p,envelope)))return false;
      boxes.push(envelope);
    }
    claimed.push(...boxes);
    crowd.push(...routes);
    return true;
  };
  const fixed=(xy,lane,width,seed,role,heading,group)=>{
    const route=makeRoute([xy,xy],lane,width,seed,{role,heading,group});
    route.fixed=bodyAt(xy,0,route.length,route.widthBody,0,route.height);
    return route;
  };
  for(const entry of d.entries.filter(e=>queueStalls.has(e.type)||e.type==="stall")){
    const [w,l,,dx=0,dy=0]=entry.volume, k=entry.scale;
    const center=[entry.x+d.center[0]+dx*k,entry.y+d.center[1]+dy*k];
    const front=iso(0,l*k*.5), start=[center[0]+front[0]-1.38,center[1]+front[1]+.85];
    const queue=shifted([[0,0],[-1.7,1.9],[-4.0,2.7]],...start);
    const group=`${d.id}:stall:${entry.x}:${entry.y}`;
    const routes=[fixed(start,queue,3.2,d.id+crowd.length,"order",-2.18,group),
      fixed(queue[1],queue,3.2,d.id+crowd.length+7,"shop",-2.18,group),
      fixed(queue[2],queue,3.2,d.id+crowd.length+14,"queue",-2.18,group)];
    reserve(routes)||reserve(routes.slice(0,2));
    if(crowd.filter(r=>r.role==="order").length>=2)break;
  }
  for(const lane of lanes.slice(0,-4)){
    for(let j=1;j<lane.length&&pairs.length<2;j++){
      const a=lane[j-1],b=lane[j],length=dist(a,b);
      if(length<12)continue;
      const ux=(b[0]-a[0])/length,uy=(b[1]-a[1])/length;
      for(const t of [.3,.7,.49]){
        const p=pointAt([a,b],t), group=`${d.id}:chat:${pairs.length}`, seed=d.id*6+j+pairs.length;
        const [x,y]=[p[0]-uy*2,p[1]+ux*2];
        const left=[x-ux*1.1,y-uy*1.1],right=[x+ux*1.1,y+uy*1.1];
        const angle=Math.atan2(uy,ux)-PI/2;
        if(reserve([fixed(left,lane,4.65,seed,"chat",angle,group),
          fixed(right,lane,4.65,seed+5,"chat",angle+PI,group)])){
          pairs.push(group);
          break;
        }
      }
    }
  }
  const walkGroupCounts={child:0,couple:0};
  for(const span of [7,10,4,3]){
    for(const [i,lane] of lanes.entries()){
      for(let j=1;j<lane.length;j++){
        const a=lane[j-1],b=lane[j],length=dist(a,b), slots=Math.floor(length/(span+3.1));
        const normal=[-(b[1]-a[1])/length,(b[0]-a[0])/length];
        const wide=i<paths.length-4;
        for(let k=0;k<slots&&crowd.filter(r=>!r.fixed).length<capacity;k++){
          const radius=span/(2*length), middle=Math.max(radius,Math.min(1-radius,(k+.35+rnd()*.30)/slots));
          const drift=(rnd()-.5)*(wide?5.3:1.55), y2=drift+(rnd()-.5)*(wide?1.8:.6);
          const track=[middle-radius,middle+radius].map((t,i)=>{
            const [x,y]=pointAt([a,b],t), v=i?y2:drift;
            return [x+normal[0]*v,y+normal[1]*v];
          });
          const seed=d.id*37+(crowd.length+1)*31;
          const width=wide?4.65:2.55, offset=rnd(), speed=(1.9+seed%5*.28)/(span*2);
          const group=`${d.id}:walk:${seed}`;
          if(!wide&&slots>=7&&k%4===2&&span>4)continue;
          const route=makeRoute(track,lane,width,seed,{role:seed%7===0?"jog":"walk",offset,speed});
          if(wide&&span<=7&&span>=4&&walkGroupCounts.child+walkGroupCounts.couple<3){
            const tracks=[-1.24,1.24].map(v=>[middle-radius,middle+radius].map(t=>{
              const [x,y]=pointAt([a,b],t);
              return [x+normal[0]*v,y+normal[1]*v];
            }));
            const child=walkGroupCounts.child<=walkGroupCounts.couple;
            if(reserve(tracks.map((t,i)=>makeRoute(t,lane,width,seed+7*i,{
              role:child?(i?"child":"parent"):"couple",height:adultHeight*(i?(child?.67:.94):1),offset,speed,group})
            ))){
              walkGroupCounts[child?"child":"couple"]++;
              continue;
            }
          }
          if(wide&&seed%5===0&&reserve([{...route,role:"dog",length:2.45}]))continue;
          reserve([route]);
        }
      }
    }
  }
  return crowd;
}
function addCrossings(){
  crossings=[];
  const candidates=[[-90,90],[90,90]];
  for(const [i,[a,v]] of candidates.entries()){
    for(const offset of [28,-28,36,-36,22,-22,46,-46,54,-54]){
      const u=a+offset, at=(x,y)=>iso(u+x,v+y);
      const [low,high]=[-1,1].map(k=>districts.find(d=>inPoly(at(0,k*18),d.surface.foot)));
      if(!low||!high)continue;
      const cross={u,v,offset:i*89,ready:Math.max(low.end,high.end),
        walkway:geom(plot(...at(0,0),24,48)),zone:geom(plot(...at(0,0),25,27))};
      const routes=[];
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const x=side*(2.85+(j%2)*4.15)+(j>=2?.28:0), lead=j>=2?4.5:0;
        const track=[at(x,side*(16+lead)),at(x,-side*(16-lead))];
        const seed=31+13*i+4*(side+1)+j;
        const route={kind:"cross",cross,track,seed,role:j===3?"child":"walk",
          ...pedestrian,height:adultHeight*(j===3?.67:.97),delay:j%2?4:0,originSide:side};
        if(Array.from({length:37},(_,k)=>poseOn(track,k/36,route)).every(p=>allowed(p,route)))routes.push(route);
      }
      if(routes.length!==8)continue;
      crossings.push(cross);
      const ends=routes.map(route=>geom(ribbon(route.track,()=>1.46)));
      const conflicts=route=>route.d&&["foot","cycle"].includes(route.kind)&&
        Array.from({length:17},(_,k)=>route.fixed??poseOn(route.track,mix(route.a,route.b,k/16),route))
          .some(body=>ends.some(foot=>overlaps(body,foot)));
      worldRoutes=worldRoutes.filter(route=>!conflicts(route));
      worldRoutes.push(...routes);
      break;
    }
  }
}
function prepareMovement(){
  worldRoutes=[];
  collisionWorld=[...bridgeSolids,worldVolume(riverIsland,1)];
  for(const d of districts){
    const [X,Y]=d.center;
    d.surface=geom(shifted(ground,X,Y));
    d.blockers=[...collisionWorld.slice(0,bridgeSolids.length+1)];
    for(const entry of d.entries){
      const list=entry.volume?[entry.volume]:landmarkVolumes.get(entry.landmark)??[];
      const solids=entry.landmark===ddp?[ddpPlan,ddpWall,ddpCourt].map((plan,i)=>worldVolume(
        plan.map(([u,v])=>iso(u*entry.scale,v*entry.scale))
          .map(([x,y])=>[x+X+entry.x,y+Y+entry.y]),[ddpHeight*1.08,2,1][i]*entry.scale
      )):list.map(v=>localVolume(d,entry,v));
      d.blockers.push(...solids);
    }
    collisionWorld.push(...d.blockers.slice(bridgeSolids.length+1));
    const move=(track,options,minRun,count)=>{
      const route={d,track,...pedestrian,width:4.65,...options};
      const runs=fitRuns(track,route,count).filter(([a,b])=>(b-a)*count>=minRun);
      for(const [i,[a,b]] of runs.entries()){
        const segment={...route,a,b,offset:route.offset+i*.41};
        if(route.kind==="boat"){
          const ends=boatTurnEnds(segment);
          if(!ends)continue;
          [segment.a,segment.b]=ends;
          segment.shuttle=true;
          segment.offset=phase(segment.offset);
          segment.speed*=.46;
        }
        worldRoutes.push(segment);
      }
    };
    const type=d.id===2?"cruise":d.id===6||d.id===4?"waterTaxi":"motorboat";
    move(river,{kind:"boat",...vehicle(type),offset:d.id*.23,speed:type==="cruise"?.018:.032,loop:true},9,520);
    if(d.id===2)move(river,{kind:"boat",...vehicle("motorboat"),offset:.79,speed:.034,loop:true},9,520);
    if(d.id===5){
      const [,x,y,k]=d.icons.find(([name])=>name===magicIsland), [u,v,w,h]=seokchonPonds[1];
      const [a,b]=unproject([X+x,Y+y]), lake=(width,depth,n)=>
        worldEllipse(width,depth,n).map(([i,j])=>iso(a+(u+i)*k,b+(v+j)*k));
      const basin=geom(lake(w,h,20)), track=lake(w*.51,h*.49,96);
      track.push(track[0]);
      worldRoutes.push({d,kind:"boat",...vehicle("swan"),z:.14,basin,track,a:0,b:1,loop:true,continuous:true,offset:.28,speed:.035});
    }
    const rnd=rng(455+d.id), cycle=cycleways[d.id];
    if(cycle)move(shifted(cycle,X,Y),{kind:"cycle",align:true,length:3.5,widthBody:1.38,height:2.9,
      width:2.675,offset:rnd(),speed:.07,seed:d.id},8,65);
    worldRoutes.push(...parkCrowds(d));
  }
  addCrossings();
  for(const [i,a] of arms.entries()){
    for(const vertical of [false,true]){
      for(const [j,lane] of [-5.6,5.6].entries()){
        if(!vertical&&a===-90&&j===0)continue;
        const t=roadTrack(a,lane,vertical), track=Boolean(j)===vertical?[...t].reverse():t;
        for(let k=0;k<2;k++){
          const seed=i*8+Number(vertical)*4+j*2+k;
          const type=k===0?"bus":i===0&&!vertical?"taxi":vertical?(i===0?(j?"delivery":"suv"):(j?"hatch":"truck")):"sedan";
          worldRoutes.push({kind:"road",track,...vehicle(type),road:{axis:a,vertical},
            livery:(i*2+j+Number(vertical))%4,seed,offset:k/2+i*.16+j*.11,speed:.10,a:.027,b:.973,loop:true});
        }
      }
    }
  }
  for(let i=0;i<3;i++)worldRoutes.push({kind:"rail",track:railTrack,length:19,widthBody:5,z:0,height:5,align:true,
    offset:.27-i*.04,speed:.038,a:.036,b:.964,loop:true});
  const bridge=bridges[banpoBridge], direction=unproject([bridge[1][0]-bridge[0][0],bridge[1][1]-bridge[0][1]]);
  const norm=Math.hypot(...direction);
  for(const sign of [-1,1]){
    const track=shifted(sign>0?bridge:[...bridge].reverse(),...iso(-direction[1]*sign*2/norm,direction[0]*sign*2/norm));
    const travel=sign>0?{offset:.2,speed:.14,a:.15,b:.85,loop:true}:{speed:.024,a:.51,b:.89,oneWay:true};
    worldRoutes.push({kind:"bridge",d:districts[7],track,...vehicle(sign>0?"taxi":"suv"),z:8,
      seed:sign>0?1:2,...travel,road:{axis:unproject(bridge[0])[0],vertical:true}});
  }
  worldRoutes.forEach((route,i)=>{route.id=4096+i;});
  compileMotion();
}
function compileMotion(){
  const states=worldRoutes.map(route=>({route,progress:route.offset??0,actor:null,returning:false}));
  const junctions=arms.flatMap(u=>arms.map(v=>geom(plot(...iso(u,v),24,24))));
  const onGrid=route=>route.kind==="road"||route.kind==="rail";
  worldFrames=[];
  for(let n=0;n<cuts.at(-1);n++){
    for(const state of states){
      const {route,actor}=state;
      if(route.d&&n<route.d.end)continue;
      if(route.kind==="cross"){
        const clock=crossingClock(n,route.cross);
        if(n<route.cross.ready)continue;
        if(clock===0&&(state.progress===0||state.progress===1))state.returning=state.progress===1;
        const advance=crossingOpen(n,route.cross)&&clock>=crossingStart+route.delay;
        const direction=state.returning?-1:1, target=state.returning?0:1;
        const t=advance?Math.min(1,Math.max(0,state.progress+direction/85)):state.progress;
        const body=poseOn(route.track,t,route);
        if(allowed(body,route)&&states.every(s=>s===state||!s.actor||!solidHit(body,s.actor.body))){
          state.actor={route,body,direction,moving:t!==state.progress&&state.progress!==target};
          state.progress=t;
        }else if(actor)state.actor={...actor,moving:false};
        continue;
      }
      const advanced=state.progress+(route.speed??0)/FPS;
      const progress=route.oneWay?Math.min(1,advanced):phase(advanced);
      if(route.loop&&!route.continuous&&!route.shuttle&&progress<state.progress&&state.progress<=1){
        state.actor=null;
        state.progress=progress;
        continue;
      }
      const direction=route.oneWay||route.loop||progress<.5?1:-1;
      const t=route.oneWay||route.loop?progress:(direction>0?progress:1-progress)*2;
      const body=route.fixed??(route.shuttle?boatShuttle(route,progress):poseOn(route.track,mix(route.a,route.b,t),route));
      if(direction<0&&route.align)body.angle+=PI;
      const junction=onGrid(route)&&junctions.find(j=>overlaps(body,j));
      const entering=junction&&(!actor||!overlaps(actor.body,junction));
      const yielding=route.kind==="road"&&crossings.some(cross=>crossingStopsRoad(n,cross)&&
        overlaps(body,cross.zone)&&(!actor||!overlaps(actor.body,cross.zone)));
      const clear=other=>other===state||!other.actor||
        (!solidHit(body,other.actor.body)&&(!entering||!onGrid(other.route)||!overlaps(other.actor.body,junction)));
      if(!yielding&&allowed(body,route)&&states.every(clear)){
        state.actor={route,body,direction,moving:!route.fixed&&(!route.oneWay||progress!==state.progress)&&
          (!route.shuttle||!actor||dist(body.p,actor.body.p)>1e-6)};
        state.progress=progress;
      }else if(actor){
        state.actor={...actor,moving:false};
      }else state.progress=progress;
    }
    worldFrames.push(states.flatMap(({actor})=>actor?[actor]:[]));
  }
}
function poses(n,shot){
  return shot===0?worldFrames[n].filter(({route:{d,kind}})=>d?d.id===visit[shot]:!["rail","cross"].includes(kind)):worldFrames[n];
}
function checkMotion(){
  const counts={}, expected=["boat","foot","road","cycle","rail","bridge","cross"];
  const moving=new Set();
  let shot=0;
  for(let n=0;n<cuts.at(-1);n++){
    while(n>=cuts[shot+1])shot++;
    const actors=poses(n,shot);
    for(const [i,{route,body,moving:advancing}] of actors.entries()){
      if(!allowed(body,route)||actors.slice(0,i).some(({body:b})=>solidHit(body,b))){
        throw new Error(`World collision at frame ${n} (${route.kind}, ${body.pos})`);
      }
      counts[route.kind]=(counts[route.kind]??0)+1;
      if(advancing)moving.add(route.kind);
    }
  }
  for(const kind of expected)if(!moving.has(kind))throw new Error(`No verified ${kind} movement`);
  const badBoat=bodyAt(districts[6].center,0,19,8.3,0,3);
  const badCar=bodyAt(districts[4].center,0,22,8,0,5);
  const district=districts[4], victim=district.blockers.at(-1), [x1,y1,x2,y2]=victim.box;
  const x=(x1+x2)/2,y=(y1+y2)/2, badWalker=bodyAt([x,y],0,1,1,0,12);
  if(allowed(badBoat,{d:districts[6],kind:"boat"})||allowed(badCar,{kind:"road"})||
    allowed(badWalker,{d:district,kind:"foot",track:[[x-5,y],[x+5,y]],width:2})){
    throw new Error("World check accepted a boat on land, a car off the road, or a walker inside a solid");
  }
  const buses=worldRoutes.filter(r=>r.type==="bus"&&r.road.axis===90&&!r.road.vertical);
  for(const route of buses){
    let previous, crossed=false;
    for(const actors of worldFrames){
      const actor=actors.find(a=>a.route===route);
      if(previous&&actor?.moving&&(previous.body.pos[0]+20)*(actor.body.pos[0]+20)<=0)crossed=true;
      previous=actor;
    }
    if(!crossed)throw new Error(`Bus ${route.id} never crossed the bridge gap`);
  }
  return {frames:cuts.at(-1),counts};
}
function checkVehicles(){
  const models=new Map(), heading=new Map(), roadLiveries=new Set();
  const types=Object.keys(vehicleMetres);
  let samples=0,minAlignment=1;
  for(const [n,actors] of worldFrames.entries()){
    const next=new Map();
    for(const {route,body,moving} of actors){
      if(!route.type)continue;
      const {type,road,id}=route;
      const [u,v]=unproject(body.p), c=Math.cos(body.angle), s=Math.sin(body.angle);
      if(road){
        const lane=road.vertical?u-road.axis:v-road.axis, forward=road.vertical?-s:c;
        if(lane*forward<=0)throw new Error(`Wrong-side ${type} at frame ${n}`);
      }
      const previous=heading.get(id);
      if(moving&&previous){
        const dx=u-previous[0],dy=v-previous[1],length=Math.hypot(dx,dy);
        if(length>1e-6){
          const alignment=(dx*c+dy*s)/length;
          if(alignment<.92)throw new Error(`Vehicle heading disagrees with ${type} travel at frame ${n}: ${alignment}`);
          minAlignment=Math.min(minAlignment,alignment);
          samples++;
        }
      }
      next.set(id,[u,v]);
      if(type==="bus")roadLiveries.add(route.livery);
      if(models.has(type))continue;
      const mesh=worldMesh(), modelAtOrigin=model(mesh,(x,y,z)=>[x,y,z],{id});
      if(route.kind==="boat")meshBoat(modelAtOrigin,route);
      else meshRoadVehicle(modelAtOrigin,route);
      const points=mesh.triangles.flatMap(t=>t.points).filter(p=>p[2]>=0);
      const ratios=[0,1,2].map(i=>(Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i])))/nominalStoreyHeight);
      if(ratios.some((value,i)=>Math.abs(value/(vehicleMetres[type][i]/3)-1)>.14))
        throw new Error(`Vehicle mesh outside storey scale: ${type} ${ratios}`);
      models.set(type,ratios.map(value=>+value.toFixed(3)));
    }
    heading.clear();
    for(const [id,pos] of next)heading.set(id,pos);
  }
  if(types.some(type=>!models.has(type))||roadLiveries.size!==4||!samples)
    throw new Error(`Vehicle coverage incomplete: ${[...models.keys()]}; ${roadLiveries.size} bus liveries`);
  const silhouettes=Object.fromEntries(["sedan","bus"].map(type=>{
    const route=worldRoutes.find(r=>r.type===type), mesh=worldMesh();
    meshRoadVehicle(model(mesh,(u,v,z)=>[u,v,z],{id:route.id}),route);
    const geometry=mesh.triangles.flatMap(t=>t.points), points=geometry.filter(p=>p[2]>=0);
    const extent=(ps,axis)=>Math.max(...ps.map(axis))-Math.min(...ps.map(axis));
    const profile=extent(points,p=>p[0])/extent(points,p=>p[2]);
    const rubber=mesh.triangles.filter((_,i)=>mesh.vertices[i*48+3]===0x25/255&&
      mesh.vertices[i*48+4]===0x28/255&&mesh.vertices[i*48+5]===0x2c/255).flatMap(t=>t.points);
    const tyre=extent(rubber,p=>p[2])/extent(points,p=>p[2]);
    const [profileLo,profileHi,tyreLo,tyreHi]=type==="sedan"?[2.75,3.35,.40,.49]:[3.15,3.75,.28,.37];
    if(!rubber.length||profile<profileLo||profile>profileHi||tyre<tyreLo||tyre>tyreHi)
      throw new Error(`Vehicle profile differs from reference for ${type}: ${profile}, ${tyre}`);
    const camera={x:W/2,y:H/2,zoom:tourFraming[3][0]}, frame=30;
    const cameraRatios=[0,PI/2].map(angle=>{
      const body={p:[0,0],angle,z:0,height:route.height};
      const movers=worldMovers([{route,body,moving:false}],frame);
      worldRenderer.draw([],movers,frame,camera,true);
      const pick=worldRenderer.read(), cx=canvas.width/2, cy=canvas.height/2;
      const pixels=[];
      for(let y=cy-120;y<cy+120;y++)for(let x=cx-120;x<cx+120;x++){
        if(pick(x,y)===route.id)pixels.push([x,y]);
      }
      const projected=geometry.map(([u,v,z])=>iso(u*Math.cos(angle)-v*Math.sin(angle),
        u*Math.sin(angle)+v*Math.cos(angle),z+.18));
      const scale=camera.zoom*canvas.width/W;
      const actual=[0,1].map(i=>extent(pixels,p=>p[i])+1);
      const expected=[0,1].map(i=>extent(projected,p=>p[i])*scale);
      if(!pixels.length||actual.some((span,i)=>Math.abs(span-expected[i])>3))
        throw new Error(`Camera distorted ${type}: ${actual} vs ${expected}`);
      return +(actual[0]/actual[1]).toFixed(3);
    });
    return [type,{profile:+profile.toFixed(3),tyreToHeight:+tyre.toFixed(3),cameraRatios}];
  }));
  return {models:Object.fromEntries(models),silhouettes,busLiveries:roadLiveries.size,headingSamples:samples,minAlignment:+minAlignment.toFixed(3)};
}
function checkCrowdSpread(){
  const spread=points=>points.length>=3&&points.some((a,i)=>points.some((b,j)=>
    j>i&&points.some((c,k)=>k>j&&Math.abs(turn(a,b,c))>4.2)));
  if(spread([[0,0],[3,0],[8,0],[15,0]]))throw new Error("Crowd check accepted single file");
  if(crossings.length!==2)throw new Error(`Expected two signalized crossings, found ${crossings.length}`);
  const crossed=crossings.map(cross=>{
    let clustered=0, both=0;
    for(let n=cross.ready;n<worldFrames.length;n++){
      const walkers=worldFrames[n].filter(a=>a.route.cross===cross&&a.moving&&overlaps(a.body,cross.zone));
      if(walkers.length&&!crossingOpen(n,cross))throw new Error(`Pedestrians moving on red at ${n}`);
      if(![-1,1].every(s=>walkers.some(a=>a.route.originSide*a.direction===s)))continue;
      both++;
      if([-1,1].every(s=>spread(walkers.filter(a=>a.route.originSide*a.direction===s).map(a=>a.body.p))))clustered++;
    }
    if(!both||clustered<both*.50)
      throw new Error(`Single-file crossing at ${cross.u},${cross.v}: ${clustered}/${both}`);
    return {at:[cross.u,cross.v],clustered,bidirectional:both};
  });
  const sidewalks=districts.map(d=>{
    let varied=0;
    for(let n=cuts.at(-2);n<worldFrames.length;n+=7){
      const walkers=worldFrames[n].filter(a=>a.route.d===d&&a.route.kind==="foot"&&a.moving);
      if(walkers.length>=6&&[-1,1].every(s=>walkers.some(a=>a.direction===s))&&
        spread(walkers.map(a=>a.body.p)))varied++;
    }
    if(varied<12)throw new Error(`Single-file or one-way sidewalk crowd: ${d.cap}`);
    return varied;
  });
  return {crossed,sidewalks};
}
function checkDistrictActivity(){
  const first=cuts.at(-2);
  const rows=districts.map(d=>{
    const baseline=crowdBaseline[d.id];
    const props=d.entries.filter(({type})=>type&&!["building","hanok","tree"].includes(type)).length;
    const people=[],activity=[];
    for(let n=first;n<cuts.at(-1);n++){
      const local=worldFrames[n].filter(({route})=>route.d===d);
      people.push(local.filter(({route})=>route.kind==="foot").length);
      const previous=worldFrames[n-1];
      activity.push(local.filter(a=>{
        const before=previous.find(b=>b.route===a.route);
        return before&&dist(before.body.p,a.body.p)>.0001;
      }).length);
    }
    const current=[Math.min(...people),props,Math.max(...activity)];
    return {district:d.cap,baseline,current};
  });
  if(rows.some(({baseline,current})=>current.some((n,i)=>n<baseline[i])))
    throw new Error(`District activity below baseline: ${JSON.stringify(rows)}`);
  return rows;
}
let worldMeshes;
function prepare(){
  for(const d of districts){
    d.entries=tileEntries(d);
    if(mountainIndex(d)>=0)groundMountainEntries(d,mountainIndex(d));
  }
  prepareMovement();
  worldMeshes=worldMapMeshes();
  worldMeshes.forEach(([i,m])=>worldRenderer.upload(i,m));
}
const tourFraming=[
  [3.07,.63],[3.05,.60],[3,.61],[3.05,.63],[2.08,.72],
  [2.59,.69],[2.87,.64],[3,.61],[3.02,.63]
];
function frameCamera(shot){
  const id=visit[shot], focus=districts[id];
  if(focus){
    const [x,y]=focus.center;
    const [zoom,cy]=tourFraming[id];
    return {x:W*.5-x*zoom,y:H*cy-y*zoom,zoom};
  }
  const final=shot===visit.length-1;
  return {x:W/2,y:H*(final?.53:.535),zoom:final?1.055:.96};
}
function drawWorld(n,shot,picking=false){
  const statics=shot===0?worldMeshes.filter(([i])=>i===0||i===visit[shot]+1):worldMeshes;
  const movers=worldMovers(poses(n,shot),n), camera=frameCamera(shot);
  worldRenderer.draw(statics,movers,n,camera,picking);
  return {statics,movers,camera};
}
function checkSquareVisibility(){
  const n=1495, shot=cuts.findIndex(c=>c>n)-1, camera=frameCamera(shot);
  const {plinth,shaft,pod,mast}=towerParts;
  const tower=new Set([plinth,shaft,pod,mast]), targets=new Set(Object.values(squareParts));
  const isolated=ids=>{
    const subset=worldMesh();
    for(const [,mesh] of worldMeshes)mesh.triangles.forEach((t,i)=>{
      if(ids.has(t.id))subset.vertices.push(...mesh.vertices.slice(i*48,(i+1)*48));
    });
    worldRenderer.draw([],subset,n,camera,true);
    return worldRenderer.read();
  };
  const squareMask=isolated(targets), towerMask=isolated(tower);
  drawWorld(n,shot,true);
  const visible=worldRenderer.read();
  const stats=Object.fromEntries([...targets].map(id=>[id,{pixels:0,overlap:0,visible:0}]));
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
    const id=squareMask(x,y), part=stats[id];
    if(!part)continue;
    part.pixels++;
    if(tower.has(towerMask(x,y)))part.overlap++;
    if(visible(x,y)===id)part.visible++;
  }
  return Object.fromEntries(Object.entries(squareParts).map(([name,id])=>{
    const {pixels,overlap,visible}=stats[id];
    if(!pixels||overlap/pixels>.02||visible/pixels<.6)
      throw new Error(`Wide frame ${n}: ${name} has ${overlap}/${pixels} tower overlap and ${visible}/${pixels} visible pixels`);
    return [name,{pixels,overlap,visible}];
  }));
}
function checkBoatContinuity(){
  const routes=worldRoutes.filter(r=>r.kind==="boat"), seen=new Set();
  if(!routes.some(r=>r.type==="cruise"))throw new Error("No cruise ferry route");
  let samples=0, pairs=0, last=new Map();
  for(let shot=0;shot<visit.length;shot++){
    last.clear();
    const camera=frameCamera(shot), scale=canvas.width/W, zoom=camera.zoom;
    for(let n=cuts[shot];n<cuts[shot+1];n++){
      const boats=poses(n,shot).filter(a=>a.route.kind==="boat");
      const ids=new Set(boats.map(a=>a.route.id));
      for(const route of routes)if((shot!==0||route.d.id===visit[shot])&&seen.has(route.id)&&!ids.has(route.id))
        throw new Error(`Boat ${route.type} ${route.id} despawned at frame ${n}`);
      const sample=boats.flatMap(({route,body})=>{
        seen.add(route.id);
        const [x,y]=body.p;
        const r=(route.length+route.widthBody+route.height+3)*zoom*scale;
        const cx=(camera.x+x*zoom)*scale, cy=(camera.y+y*zoom)*scale;
        const rect=[Math.floor(cx-r),Math.floor(cy-r),Math.ceil(cx+r),Math.ceil(cy+r)];
        return rect[2]>0&&rect[3]>0&&rect[0]<canvas.width&&rect[1]<canvas.height?[{route,rect}]:[];
      });
      if(!sample.length){last.clear();continue;}
      drawWorld(n,shot,true);
      const current=new Map();
      for(const {route,rect} of sample){
        const pixels=worldRenderer.countId(route.id,rect);
        const prev=last.get(route.id);
        const inside=rect[0]>=0&&rect[1]>=0&&rect[2]<=canvas.width&&rect[3]<=canvas.height;
        if(pixels)samples++;
        if(inside&&prev?.inside){
          if(prev.pixels>=8&&!pixels)throw new Error(`Boat ${route.type} ${route.id} lost ${prev.pixels} pixels at frame ${n}`);
          if(pixels&&prev.pixels)pairs++;
        }
        current.set(route.id,{pixels,inside});
      }
      last=current;
    }
  }
  if(!pairs)throw new Error("No boat pixel continuity coverage");
  return {routes:routes.length,frames:totalFrames,visibleSamples:samples,adjacentPairs:pairs};
}
function checkOcclusion(){
  let visible=0,hidden=0;
  const samples=[325,455,845,993,1105,1365,1495];
  for(const n of samples){
    const shot=cuts.findIndex(c=>c>n)-1;
    const {statics,movers,camera}=drawWorld(n,shot,true);
    const counts=checkWorldVisibility(camera,statics,movers,n,worldRenderer.read());
    visible+=counts.visible;hidden+=counts.hidden;
  }
  if(!visible||!hidden)throw new Error(`No visibility coverage: ${visible} visible, ${hidden} hidden`);
  return {frames:samples.length,visible,hidden};
}
function checkBanpoSuv(){
  const route=worldRoutes.find(r=>r.kind==="bridge"&&r.type==="suv");
  const shot=visit.indexOf(route.d.id), end=cuts[shot+1];
  for(let n=cuts[shot];n<end;n++){
    if(!poses(n,shot).some(a=>a.route===route))throw new Error(`Banpo SUV missing at frame ${n}`);
  }
  const pixels=[];
  for(let n=end-4;n<end;n++){
    drawWorld(n,shot,true);
    pixels.push(worldRenderer.countId(route.id,[0,0,canvas.width,canvas.height]));
  }
  if(pixels.some(count=>count<8))throw new Error(`Banpo SUV not visible before cut: ${pixels}`);
  return {frames:[end-4,end-1],pixels};
}
function checkFigureAppearance(){
  const zoom=tourFraming[8][0], frame=30, parts=new Map();
  const actors=Array.from({length:7},(_,seed)=>{
    const p=[seed*48,0], id=4096+3*seed, heading=seed%2?.50:-.50;
    const route={kind:"foot",track:[p,[p[0]+10,5]],heading,role:"couple",seed,id};
    parts.set(id,{head:id+1,shirt:id+2});
    return {route,body:bodyAt(p,0,pedestrian.length,pedestrian.widthBody,0,adultHeight),direction:1,moving:true};
  });
  const camera={x:164,y:370,zoom}, mesh=worldMovers(actors,frame,parts);
  worldRenderer.draw([],mesh,frame,camera);
  const paint=worldRenderer.readColor();
  worldRenderer.draw([],mesh,frame,camera,true);
  const pick=worldRenderer.read();
  const bounds=()=>[Infinity,Infinity,-Infinity,-Infinity];
  const add=(box,x,y)=>{
    box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);
    box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y);
  };
  const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
  const measurements=actors.map(({route})=>{
    const {id}=route, {head,shirt}=parts.get(id);
    const figure=bounds(), skull=bounds(), chroma=[], luma=[];
    const x0=Math.round((camera.x+route.seed*48*zoom)*canvas.width/W);
    const y0=Math.round(camera.y*canvas.height/H);
    for(let y=y0-90;y<=y0+15;y++)for(let x=x0-42;x<=x0+42;x++){
      const part=pick(x,y);
      if(part!==id&&part!==head&&part!==shirt)continue;
      add(figure,x,y);
      if(part===head)add(skull,x,y);
      if(part===shirt){
        const [r,g,b]=paint(x,y), hi=Math.max(r,g,b);
        chroma.push(hi?(hi-Math.min(r,g,b))/hi:0);
        luma.push(.2126*r+.7152*g+.0722*b);
      }
    }
    if(!Number.isFinite(skull[0])||!chroma.length)throw new Error(`Missing figure parts for outfit ${route.seed}`);
    const height=figure[3]-figure[1]+1, width=figure[2]-figure[0]+1;
    return {height,width,headHeight:skull[3]-skull[1]+1,headWidth:skull[2]-skull[0]+1,
      saturation:median(chroma),luma:median(luma)};
  });
  const storeyPixels=nominalStoreyHeight*zoom*canvas.height/H;
  const rows=measurements.map(({height,width,headHeight,headWidth,saturation,luma})=>({
    height,width,headHeight,headWidth,storeyRatio:+(height/storeyPixels).toFixed(3),
    headRatio:+(headHeight/height).toFixed(3),saturation:+saturation.toFixed(3),luma:Math.round(luma)
  }));
  if(rows.some(r=>r.height+1<storeyPixels*.50||r.height-1>storeyPixels*.72||r.width/r.height<.18||r.width/r.height>.60||
    r.headHeight+1<.28*r.height||r.headHeight-1>.47*r.height||
    r.saturation<.18||r.luma<82)||median(rows.map(r=>r.saturation))<.32||median(rows.map(r=>r.luma))<110)
    throw new Error(`Figure appearance outside storey-scale or Tokyo appearance bounds: ${JSON.stringify(rows)}`);
  return rows;
}
function frame(n,shot){
  drawWorld(n,shot);
}
const SCENES=visit.map((id,i)=>{
  const start=cuts[i], frames=cuts[i+1]-start;
  return {dur:frames/FPS,frames,cap:districts[id]?.cap??"서울",draw:t=>frame(start+Math.round(frames*t),i)};
});
const totalFrames=SCENES.reduce((sum,{frames})=>sum+frames,0);
function renderFrame(n,strict=false){
  let cursor=Math.min(totalFrames-1,Math.max(0,n));
  for(const [index,scene] of SCENES.entries()){
    const length=scene.frames;
    if(cursor>=length){cursor-=length;continue;}
    try {
      scene.draw(cursor/length);
    }catch(error){
      if(strict)throw new Error(`Scene ${index+1}, frame ${n}: ${error.message}`,{cause:error});
      throw error;
    }
    break;
  }
}
const exporting=new URLSearchParams(location.search).has("render");
window.atlas={
  fps:FPS,totalFrames,
  checkMotion,checkOcclusion,checkDistrictActivity,checkCrowdSpread,checkFigureAppearance,towerRatios,checkDdp,checkNature,
  checkSquareVisibility,checkMountainClearance,checkVehicles,checkBoatContinuity,checkBanpoSuv,
  ready:document.fonts.load("28px Gowun","서울 광화문 광장시장 남대문시장 약국 떡집 꽃집 분식 서점 지하철").then(fonts=>{
    if(fonts.length!==1)throw new Error("Gowun Dodum did not load");
    prepare();
    renderFrame(0,true);
  }),
  capture(start,count){
    return Array.from({length:count},(_,i)=>{
      renderFrame(start+i,true);
      return canvas.toDataURL("image/jpeg",.94).split(",")[1];
    });
  }
};
if(exporting){
  document.querySelector("#controls").hidden=true;
}else{
  const play=document.querySelector("#play"),seek=document.querySelector("#seek"),clock=document.querySelector("#clock");
  seek.max=totalFrames-1;
  let playing=true,last=0,start=null;
  const stamp=n=>`0:${String(Math.floor(n/FPS)).padStart(2,"0")}`;
  function display(n){
    last=n;seek.value=n;clock.value=`${stamp(n)} / ${stamp(totalFrames)}`;
    renderFrame(n);
  }
  function loop(ms){
    if(playing){
      if(start===null)start=ms-last*1000/FPS;
      const n=Math.floor((ms-start)*FPS/1000)%totalFrames;
      if(n!==last)display(n);
    }
    requestAnimationFrame(loop);
  }
  play.onclick=()=>{playing=!playing;start=null;play.textContent=playing?"Pause":"Play";};
  seek.oninput=()=>{start=null;display(Number(seek.value));};
  window.atlas.ready.then(()=>{display(0);requestAnimationFrame(loop);}).catch(error=>{clock.value=error.message;});
}
