import {spawn} from "node:child_process";
import {once} from "node:events";
import {open, mkdtemp, rename, rm, writeFile} from "node:fs/promises";
import {createServer} from "node:http";
import {tmpdir} from "node:os";
import {basename, dirname, join, resolve} from "node:path";
import {pipeline} from "node:stream/promises";
import {fileURLToPath} from "node:url";
import {score} from "./score.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const output = resolve(process.argv[2] ?? join(root,"seoul-in-miniature.mp4"));
const profile = await mkdtemp(join(tmpdir(),"seoul-render-"));
const assets = new Map([
  ["/index.html",["index.html","text/html; charset=utf-8"]],
  ["/map.js",["map.js","text/javascript; charset=utf-8"]],
  ["/world.js",["world.js","text/javascript; charset=utf-8"]],
  ["/GowunDodum-Regular.ttf",["GowunDodum-Regular.ttf","font/ttf"]]
]);
const server = createServer(async (request,response) => {
  const asset = assets.get(new URL(request.url,"http://localhost").pathname);
  if(!asset){response.writeHead(404).end();return;}
  try{
    const file = await open(join(root,asset[0]));
    response.writeHead(200,{"Content-Type":asset[1]});
    await pipeline(file.createReadStream(),response);
  }catch{response.destroy();}
});

function connect(chrome){
  const pending = new Map(), listeners = new Map();
  let seq = 0, buffer = "", closed;
  function disconnect(reason){
    closed=reason;
    for(const {reject} of pending.values())reject(reason);
    pending.clear();
  }
  chrome.once("error",disconnect);
  chrome.once("exit",(code,signal)=>disconnect(new Error(`Chrome exited (${code ?? signal})`)));
  chrome.stdio[3].on("error",disconnect);
  chrome.stdio[4].setEncoding("utf8").on("data",chunk=>{
    buffer+=chunk;
    let at;
    while((at=buffer.indexOf("\0"))!==-1){
      const message=JSON.parse(buffer.slice(0,at));
      buffer=buffer.slice(at+1);
      if(message.id){
        const call=pending.get(message.id);
        pending.delete(message.id);
        if(message.error)call?.reject(new Error(message.error.message));
        else call?.resolve(message.result);
      }else{
        const notify=listeners.get(message.method);
        listeners.delete(message.method);
        notify?.(message.params);
      }
    }
  });
  return {
    send(method,params={},sessionId){
      if(closed)return Promise.reject(closed);
      return new Promise((resolve,reject)=>{
        const id=++seq;
        pending.set(id,{resolve,reject});
        chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+"\0");
      });
    },
    event:method=>new Promise(resolve=>listeners.set(method,resolve))
  };
}

let chrome, encoder, outputTemp;
try{
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  chrome=spawn(process.env.CHROME ?? "google-chrome",[
    "--headless","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage","--mute-audio",
    "--no-first-run","--no-default-browser-check","--remote-debugging-pipe",
    `--user-data-dir=${profile}`,"about:blank"
  ],{stdio:["ignore","ignore","ignore","pipe","pipe"]});
  const cdp=connect(chrome);
  const {targetId}=await cdp.send("Target.createTarget",{url:"about:blank"});
  const {sessionId}=await cdp.send("Target.attachToTarget",{targetId,flatten:true});
  const cmd=(method,params)=>cdp.send(method,params,sessionId);
  async function evaluate(expression){
    const result=await cmd("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
    if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }

  await cmd("Page.enable");
  const loaded=cdp.event("Page.loadEventFired");
  const nav=await cmd("Page.navigate",{url:`http://127.0.0.1:${server.address().port}/index.html?render`});
  if(nav.errorText)throw new Error(nav.errorText);
  await loaded;
  const {fps,totalFrames}=await evaluate("atlas.ready.then(() => ({fps:atlas.fps,totalFrames:atlas.totalFrames}))");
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
  console.log(`Deterministic seek check passed; encoding ${totalFrames} frames at ${fps} fps.`);
  const soundtrack=join(profile,"score.wav");
  await writeFile(soundtrack,score(totalFrames/fps));
  outputTemp=await mkdtemp(join(dirname(output),".seoul-video-"));
  const stagedOutput=join(outputTemp,basename(output));
  encoder=spawn(process.env.FFMPEG ?? "ffmpeg",[
    "-hide_banner","-loglevel","error","-y","-f","image2pipe","-framerate",String(fps),
    "-vcodec","mjpeg","-i","pipe:0","-i",soundtrack,"-map","0:v:0","-map","1:a:0",
    "-c:v","libx264","-preset","fast","-crf","26","-pix_fmt","yuv420p",
    "-c:a","aac","-b:a","128k","-movflags","+faststart",stagedOutput
  ],{stdio:["pipe","ignore","inherit"]});
  let inputEnded=false;
  let encoderError, rejectCapture;
  const finished=once(encoder,"close").then(([status,signal])=>{
    if(status!==0||!inputEnded)
      throw new Error(`FFmpeg exited with ${signal??`status ${status}`}${inputEnded?"":" before receiving all frames"}`);
  });
  finished.catch(error=>{
    encoderError=error;
    rejectCapture?.(error);
  });
  encoder.stdin.on("error",()=>{});
  for(let i=0;i<totalFrames;i+=8){
    if(encoderError)throw encoderError;
    const frames=await new Promise((resolve,reject)=>{
      rejectCapture=reject;
      evaluate(`atlas.capture(${i},${Math.min(8,totalFrames-i)})`).then(resolve,reject);
    }).finally(()=>{rejectCapture=undefined;});
    for(const frame of frames){
      await new Promise((resolve,reject)=>{
        encoder.stdin.write(Buffer.from(frame,"base64"),error=>error?reject(error):resolve());
      });
    }
    if(i%240===0)console.log(`  frame ${i+frames.length}/${totalFrames}`);
  }
  inputEnded=true;
  encoder.stdin.end();
  await finished;
  await rename(stagedOutput,output);
  console.log(output);
}finally{
  if(encoder?.exitCode===null)encoder.kill();
  if(chrome?.exitCode===null&&!chrome.killed){
    const exited=once(chrome,"exit");
    chrome.kill();
    await exited;
  }
  server.close();
  await rm(profile,{recursive:true,force:true,maxRetries:3});
  if(outputTemp)await rm(outputTemp,{recursive:true,force:true,maxRetries:3});
}
