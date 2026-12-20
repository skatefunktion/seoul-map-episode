import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {render} from "../engine/render.mjs";
import {score} from "../seoul/score.mjs";

const root=fileURLToPath(new URL("..",import.meta.url));
const output=resolve(process.argv[2]??join(root,"busan/busan-in-miniature.mp4"));
const types={
  html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",
  json:"application/json",ttf:"font/ttf"
};
const entry="/busan/index.html";
const assets=new Map([
  entry,"/busan/geography.json","/busan/landmarks.js","/busan/world.js","/busan/actors.js",
  "/busan/perimeter.js","/busan/map.js","/engine/world.js","/engine/GowunDodum-Regular.ttf"
].map(path=>[path,[join(root,path),types[path.split(".").at(-1)]]]));

async function check(evaluate){
  const first=await evaluate("atlas.capture(0,1)[0]");
  const assembly=await evaluate("atlas.capture(148,4)");
  await evaluate("atlas.capture(1559,1)");
  if(first!==await evaluate("atlas.capture(0,1)[0]"))throw new Error("Frame 0 changed after seeking");
  for(const n of [151,148,150,149])
    if(assembly[n-148]!==await evaluate(`atlas.capture(${n},1)[0]`))
      throw new Error(`Assembly frame ${n} changed after seeking`);
  console.log("Busan assembly seek check passed (frames 148–151).");
  for(const [name,fn] of [["Terrain, water and foundations","geometry"],["Actor scale and world motion","motion"],
    ["Landmark visibility and depth occlusion","visibility"],["Visible boat continuity","boatPixels"],
    ["Gwangan Bridge traffic reveal","bridgeReveal"],["Exact pavement coverage and height","pavement"]]){
    console.log(`${name} check passed: ${JSON.stringify(await evaluate(`atlas.checks.${fn}()`))}`);
  }
  if(process.env.BUSAN_REVIEW_DIR){
    const dir=resolve(process.env.BUSAN_REVIEW_DIR);
    await mkdir(dir,{recursive:true});
    const wide=await evaluate("atlas.review.wide()");
    await writeFile(join(dir,"labeled-wide.png"),Buffer.from(wide,"base64"));
    const framing={};
    for(const key of ["A","B","C","D","E","F","G","H","I",null]){
      const {png,...meta}=await evaluate(`atlas.review.frame(${JSON.stringify(key)})`);
      await writeFile(join(dir,(key??"wide")+".png"),Buffer.from(png,"base64"));
      framing[key??"wide"]=meta;
    }
    await writeFile(join(dir,"framing.json"),JSON.stringify(framing,null,2)+"\n");
  }
}

await render({entry,assets,output,score,check});
