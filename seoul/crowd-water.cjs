const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {runInNewContext}=require("node:vm");

const read=name=>readFileSync(join(__dirname,name),"utf8");
const map=read("map.js").split("const exporting=")[0].replace("createWorld(canvas)","{}");
runInNewContext(read("../engine/world.js")+read("world.js")+map+`
  for(const d of districts){
    d.entries=tileEntries(d);
    d.surface=geom(shifted(ground,...d.center));
  }
  meshSign=()=>{};
  let count=0;
  for(const [i,mesh] of worldMapMeshes()){
    for(const {points,slabWater} of mesh.triangles){
      if(!slabWater)continue;
      const d=districts[i-1];
      if(!d||points.some(([x,y])=>Math.abs(x-d.u)>half+1e-8||Math.abs(y-d.v)>half+1e-8))
        throw new Error("Wet triangle outside a district slab");
      count++;
    }
  }
  if(count!==584)throw new Error("Unexpected wet triangle count: "+count);
  console.log("Water-in-box check passed: "+count+" wet surface triangles; all "+3*count+" vertices within their slabs.");
`,{document:{querySelector:()=>({})},console});
