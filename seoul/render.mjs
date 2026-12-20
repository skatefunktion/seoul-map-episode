import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {render} from "../engine/render.mjs";
import {score} from "./score.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = resolve(process.argv[2] ?? join(root,"seoul/seoul-in-miniature.mp4"));
const assets = new Map([
  ["/seoul/index.html",[join(root,"seoul/index.html"),"text/html; charset=utf-8"]],
  ["/seoul/map.js",[join(root,"seoul/map.js"),"text/javascript; charset=utf-8"]],
  ["/seoul/world.js",[join(root,"seoul/world.js"),"text/javascript; charset=utf-8"]],
  ["/engine/world.js",[join(root,"engine/world.js"),"text/javascript; charset=utf-8"]],
  ["/engine/GowunDodum-Regular.ttf",[join(root,"engine/GowunDodum-Regular.ttf"),"font/ttf"]]
]);

async function check(evaluate){
  const first=await evaluate("atlas.capture(0,1)[0]");
  await evaluate("atlas.capture(atlas.totalFrames-1,1)");
  if(first!==await evaluate("atlas.capture(0,1)[0]"))throw new Error("Frame 0 changed after seeking");
  const assembly=await evaluate("atlas.capture(151,12)");
  for(const n of [162,151,157,153]){
    if(assembly[n-151]!==await evaluate(`atlas.capture(${n},1)[0]`)){
      throw new Error(`Assembly frame ${n} changed after seeking`);
    }
  }
  console.log("Assembly seek check passed (frames 151, 153, 157, 162).");
  console.log(`Tower ratio check passed: ${JSON.stringify(await evaluate("atlas.towerRatios()"))}`);
  console.log(`DDP massing check passed: ${JSON.stringify(await evaluate("atlas.checkDdp()"))}`);
  console.log(`Nature check passed: ${JSON.stringify(await evaluate("atlas.checkNature()"))}`);
  console.log(`Mountain clearance check passed: ${JSON.stringify(await evaluate("atlas.checkMountainClearance()"))}`);
  console.log(`Figure appearance check passed: ${JSON.stringify(await evaluate("atlas.checkFigureAppearance()"))}`);
  const physics=await evaluate("atlas.checkMotion()");
  console.log(`World check passed: ${physics.frames} frames; ${JSON.stringify(physics.counts)}`);
  console.log(`Vehicle scale and heading check passed: ${JSON.stringify(await evaluate("atlas.checkVehicles()"))}`);
  console.log(`Banpo SUV continuity check passed: ${JSON.stringify(await evaluate("atlas.checkBanpoSuv()"))}`);
  console.log(`Boat continuity check passed: ${JSON.stringify(await evaluate("atlas.checkBoatContinuity()"))}`);
  console.log(`District activity check passed: ${JSON.stringify(await evaluate("atlas.checkDistrictActivity()"))}`);
  console.log(`Crowd spread check passed: ${JSON.stringify(await evaluate("atlas.checkCrowdSpread()"))}`);
  console.log(`Occlusion check passed: ${JSON.stringify(await evaluate("atlas.checkOcclusion()"))}`);
  console.log(`Wide square visibility check passed: ${JSON.stringify(await evaluate("atlas.checkSquareVisibility()"))}`);
}

await render({entry:"/seoul/index.html",assets,output,score,check});
