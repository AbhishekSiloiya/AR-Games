import {freezeQuality,freezeBonus,freezeDuration,FREEZE_GRACE,type FreezeRound} from './freeze-rules.ts';
export function freezeSeatFeedback(state:FreezeRound,p:number,moving:boolean,wobbling=false){
  const seat=state.seats[p],clamp=(v:number)=>Math.max(0,Math.min(1,v));
  if(state.phase==='dance'){
    const progress=clamp(seat.movingSeconds/(freezeDuration(state)*.5));
    return {progress,label:progress>=1?'+1 READY · KEEP GROOVING':moving?'MOVING · FILL FOR +1':'MOVE TO FILL · +1',status:progress>=1?'ready':moving?'moving':'idle'};
  }
  if(state.phase==='freeze'||state.phase==='transition'&&!state.settled){
    const progress=freezeQuality(state,p),bonus=freezeBonus(state,p,false);
    const melting=wobbling&&(state.phase!=='freeze'||state.elapsed>=FREEZE_GRACE)&&bonus>0;
    return {progress:bonus===0?0:progress,label:bonus===0?'0 BONUS · NEXT DANCE, FRESH CHANCE':melting?'HOLD STILL · BONUS MELTING':bonus===1?'1 BONUS COIN LEFT · HOLD STILL':'2 BONUS COINS · HOLD STILL',status:bonus===0?'flow':melting||bonus===1?'melting':'holding'};
  }
  return {progress:state.phase==='transition'?freezeQuality(state,p,true):0,label:state.phase==='transition'?'NEXT DANCE…':'READY TO SPARKLE',status:'idle'};
}
