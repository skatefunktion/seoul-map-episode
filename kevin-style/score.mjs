const rate=48000, tau=2*Math.PI, beat=60/102;
const chords=[
  [48,55,60,64,67],[45,52,57,60,64],[41,48,53,57,60],[43,50,55,59,62],
  [40,47,55,59,64],[45,52,57,60,64],[41,48,53,57,60],[43,50,55,59,62]
];
const melody=[
  [79,76,74,72],[76,72,69,71],[72,69,65,67],[74,71,67,74],
  [76,79,83,79],[81,76,72,76],[77,76,72,69],[71,74,67,72]
];

export function score(duration){
  const samples=Math.round(rate*duration);
  const l=new Float32Array(samples), r=new Float32Array(samples);
  function voice(at,note,level,pan,type){
    const start=Math.round(at*rate), f=440*2**((note-69)/12);
    const tail=type==="bass"?1.8:type==="mallet"?1.4:2.0;
    const count=Math.min(samples-start,Math.floor(tail*rate));
    const left=Math.sqrt((1-pan)*.5),right=Math.sqrt((1+pan)*.5);
    for(let i=0;i<count;i++){
      const t=i/rate, x=t*f*tau;
      const attack=Math.min(1,t*(type==="bass"?45:140));
      const base=Math.sin(x)*Math.exp(-t*(type==="bass"?3.6:4.4));
      const detail=type==="mallet"
        ? .27*Math.sin(x*3.98)*Math.exp(-t*15)+.09*Math.sin(x*6.32)*Math.exp(-t*30)
        : .20*Math.sin(x*2.003)*Math.exp(-t*7)+.13*Math.sin(x*3.01)*Math.exp(-t*12);
      const a=level*attack*(base+detail);
      const k=start+i;
      l[k]+=left*a;r[k]+=right*a;
      if(k+1593<samples){l[k+1593]+=a*.10*right;r[k+1593]+=a*.10*left;}
      if(k+3835<samples){l[k+3835]+=a*.065*left;r[k+3835]+=a*.065*right;}
    }
  }
  function tick(at,level,seed){
    const start=Math.round(at*rate);
    for(let i=0;i<Math.min(rate*.11,samples-start);i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const t=i/rate,v=level*(seed/4294967296-.5)*Math.min(1,t*1500)*Math.exp(-t*52);
      l[start+i]+=v*.83;r[start+i]+=v;
    }
  }
  for(let bar=0;bar*4*beat<duration-1.5;bar++){
    const i=bar%chords.length, chord=chords[i], tune=melody[i], at=bar*beat*4+.12;
    voice(at,chord[0],.18,-.12,"bass");
    voice(at+2.15*beat,chord[1],.11,-.10,"bass");
    for(const [n,b] of [0,.75,1.50,2,2.75,3.50].entries()){
      voice(at+b*beat,chord[[2,4,3,2,4,3][n]],.09,n%2?.33:-.35,"keys");
    }
    for(const [n,b] of [.25,1.26,2.52,3.25].entries()){
      if((bar+n)%7)voice(at+b*beat,tune[n],n===0?.15:.11,.24,"mallet");
    }
    if(bar>1&&bar<21){
      tick(at+beat,.062,bar*23);tick(at+3*beat,.073,bar*53);
      tick(at+3.55*beat,.035,bar*43);
    }
  }
  for(const [i,note] of [48,60,64,67,72].entries())voice(duration-2.3+i*.095,note,i===0?.19:.105,(i-2)*.13,"keys");
  const wav=Buffer.alloc(44+samples*4);
  wav.write("RIFF",0);wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);wav.writeUInt16LE(4,32);
  wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(samples*4,40);
  for(let i=0;i<samples;i++){
    const fade=Math.min(1,i/(rate*.28),(samples-i)/(rate*.90));
    wav.writeInt16LE(Math.round(Math.tanh(1.62*l[i])*fade*32767),44+i*4);
    wav.writeInt16LE(Math.round(Math.tanh(1.62*r[i])*fade*32767),46+i*4);
  }
  return wav;
}
