// Freeze-only musical pacing. Gameplay and other games keep their own clocks.
const BUILD=[128,134,140,146,152] as const;
export function danceBuild(cycle:number){
 const round=Number.isFinite(cycle)?Math.max(0,Math.min(4,Math.floor(cycle))):0;
 return {bpm:BUILD[round],intensity:[.64,.73,.82,.91,1][round]};
}
export function danceClock(start:number,initialBpm:number){
 let nextAt=start,step=0,bpm=initialBpm;
 return {
  get bpm(){return bpm;},get nextAt(){return nextAt;},get step(){return step;},
  tempo(value:number){if(Number.isFinite(value))bpm=Math.max(60,Math.min(200,value));},
  reset(at:number){nextAt=at;step=0;},
  take(now:number){
   if(!Number.isFinite(now))return [];
   const length=60/bpm/4;
   if(nextAt<now){const skipped=Math.ceil((now-nextAt)/length);nextAt+=skipped*length;step+=skipped;}
   const notes:{at:number;step:number;length:number}[]=[];
   while(nextAt<now+.12){notes.push({at:nextAt,step,length});nextAt+=length;step++;}
   return notes;
  },
 };
}
