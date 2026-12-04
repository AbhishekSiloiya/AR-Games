export type FreezeObservation = { valid: boolean; moving: boolean; wobble: boolean; observedAt?:number; fresh?:boolean; sampleSeconds?:number; danceValid?:boolean };
export type FreezeSeat = { coins: number; danceAwards: number; cleanHolds: number; iceCold: boolean; movingSeconds: number; wobbled: boolean; freezeCoins:number; quality:number; observed:number };
export type FreezeEvent = { id: string; kind: 'dance-coin' | 'clean-freeze' | 'flow-freeze' | 'wobble' | 'ice-cold'; seat: number; cycle: number; amount?: number };
export type FreezeRound = { phase: 'countdown'|'dance'|'freeze'|'transition'|'finished'; cycle: number; elapsed: number; time: number; paused: boolean; seats: FreezeSeat[]; schedule: readonly (readonly [number,number])[]; countdown: number; transition: number; holdStart:number;holdEnd:number;settled:boolean;coverage:number[] };
export const FREEZE_SCHEDULE = [[7,3.5],[9,4],[6,3],[8,4.5],[7,4]] as const;
export const FREEZE_GRACE = .6;
export function freezeRound(n: number, options: {countdown?:number;transition?:number;schedule?:readonly (readonly [number,number])[]} = {}): FreezeRound {
  const countdown=options.countdown??3;
  return {phase:countdown?'countdown':'dance',cycle:0,elapsed:0,time:0,paused:false,seats:Array.from({length:n},()=>({coins:0,danceAwards:0,cleanHolds:0,iceCold:false,movingSeconds:0,wobbled:false,freezeCoins:0,quality:1,observed:0})),schedule:options.schedule??FREEZE_SCHEDULE,countdown,transition:options.transition??.8,holdStart:0,holdEnd:0,settled:true,coverage:Array(n).fill(-Infinity)};
}
export function freezeDuration(state: FreezeRound) {
  return state.phase==='countdown'?state.countdown:state.phase==='dance'?state.schedule[state.cycle][0]:state.phase==='freeze'?state.schedule[state.cycle][1]:state.phase==='transition'?state.transition:0;
}
export function freezeRemaining(state: FreezeRound) {
  if(state.phase==='finished')return 0;
  let remaining=freezeDuration(state)-state.elapsed;
  if(state.phase==='countdown')remaining+=state.schedule.reduce((sum,[dance,hold])=>sum+dance+hold+state.transition,0);
  else {
    if(state.phase==='dance')remaining+=state.schedule[state.cycle][1]+state.transition;
    if(state.phase==='freeze')remaining+=state.transition;
    remaining+=state.schedule.slice(state.cycle+1).reduce((sum,[dance,hold])=>sum+dance+hold+state.transition,0);
  }
  return Math.max(0,remaining);
}
export function stepFreeze(state: FreezeRound, dt: number, observations: FreezeObservation[]): FreezeEvent[] {
  const events:FreezeEvent[]=[];
  if(state.paused||state.phase==='finished'||!Number.isFinite(dt)||dt<=0||dt>.25||observations.length!==state.seats.length)return events;
  const emit=(kind:FreezeEvent['kind'],seat:number,amount?:number)=>events.push({id:`${state.cycle}:${seat}:${kind}`,kind,seat,cycle:state.cycle,...(amount===undefined?{}:{amount})});
  const frameEnd=state.time+dt;
  observations.forEach((observation,p)=>{
    if(observation.fresh===false||!observation.valid)return;
    const captured=Math.min(frameEnd,observation.observedAt??frameEnd),previousCoverage=state.coverage[p];
    state.coverage[p]=Math.max(state.coverage[p],captured);
    if(!state.settled&&(state.phase==='freeze'||state.phase==='transition')){
      const span=Math.max(0,Math.min(.25,observation.sampleSeconds??dt));
      const overlap=Math.max(0,Math.min(state.holdEnd,captured)-Math.max(state.holdStart+FREEZE_GRACE,captured-span,previousCoverage));
      const seat=state.seats[p];seat.observed+=overlap;
      if(observation.wobble&&overlap>0){
        seat.quality=Math.max(0,seat.quality-overlap/Math.max(.01,state.holdEnd-state.holdStart-FREEZE_GRACE)*1.75);
        if(!seat.wobbled){seat.wobbled=true;emit('wobble',p);}
      }
    }
  });
  // A delayed final pose must be adjudicated before the +2 becomes irrevocable.
  const settle=()=>{
    if(state.phase!=='transition'||state.settled)return;
    if(state.coverage.some(t=>t<state.holdEnd-1e-8)&&state.time<state.holdEnd+.3-1e-8)return;
    state.seats.forEach((seat,p)=>{
      const bonus=freezeBonus(state,p);if(!bonus)return;
      seat.coins+=bonus;seat.freezeCoins+=bonus;emit(bonus===2?'clean-freeze':'flow-freeze',p,bonus);
      if(bonus===2){seat.cleanHolds++;if(seat.cleanHolds===3&&!seat.iceCold){seat.iceCold=true;emit('ice-cold',p);}}
    });
    state.settled=true;
  };
  settle();
  let left=dt;
  while(left>1e-8&&state.phase!=='finished'){
    const duration=freezeDuration(state),step=Math.min(left,Math.max(0,duration-state.elapsed));
    state.seats.forEach((seat,p)=>{
      if(state.phase==='dance'&&(observations[p].danceValid??observations[p].valid)&&observations[p].moving)seat.movingSeconds+=step;
    });
    state.elapsed+=step;state.time+=step;left-=step;
    if(state.elapsed<duration-1e-8)break;
    if(state.phase==='countdown')state.phase='dance';
    else if(state.phase==='dance'){
      state.seats.forEach((seat,p)=>{if(seat.movingSeconds+1e-8>=duration*.5){seat.coins++;seat.danceAwards++;emit('dance-coin',p,1);}});
      state.seats.forEach(seat=>{seat.observed=0;});state.phase='freeze';state.holdStart=state.time;state.holdEnd=state.time+state.schedule[state.cycle][1];state.settled=false;
    }else if(state.phase==='freeze'){
      state.phase='transition';settle();
    }else {
      if(!state.settled)break;
      if(state.cycle===state.schedule.length-1)state.phase='finished';
      else {state.cycle++;state.phase='dance';state.seats.forEach(seat=>{seat.wobbled=false;seat.movingSeconds=0;seat.quality=1;seat.observed=0;});}
    }
    state.elapsed=0;
  }
  return events;
}
export function pauseFreeze(state: FreezeRound, paused: boolean) {
  if(state.paused&&!paused&&(state.phase==='freeze'||state.phase==='transition'&&!state.settled)){state.phase='freeze';state.seats.forEach(seat=>seat.observed=0);state.elapsed=0;state.holdStart=state.time;state.holdEnd=state.time+state.schedule[state.cycle][1];}
  state.paused=paused;
}
export function freezeGlow(state: FreezeRound) { return Math.min(5,state.seats.reduce((sum,s)=>sum+s.coins,0)/(state.seats.length*3)); }

/** Current earning potential: uncertainty and confirmed movement affect only this stop. */
export function freezeQuality(state:FreezeRound,p:number,final=false){
 const seat=state.seats[p],judged=Math.max(.01,state.holdEnd-state.holdStart-FREEZE_GRACE);
 const remaining=final?0:Math.max(0,state.holdEnd-Math.max(state.time,state.holdStart+FREEZE_GRACE));
 return Math.max(0,Math.min(1,seat.quality*Math.min(1,(seat.observed+remaining)/judged)));
}
export function freezeBonus(state:FreezeRound,p:number,final=true){const q=freezeQuality(state,p,final);return q>=.8-1e-6?2:q>=.35-1e-6?1:0;}
