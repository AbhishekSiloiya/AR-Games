// One clear pose, the live player, and a genuinely earned match before a short reset.
import {players,sim,trackingSeen} from '../pose.ts';
import {shapeTrackedBody,shapeRank} from '../shapeup-rules.ts';
import {newShapeQuest,stepShapeQuest,resetShapeHold,shapeGuidance,SHAPE_STAND} from '../shape-quest.ts';
import {shapeArena} from '../shape-arena.ts';
import {shapeCoach} from '../shape-coach.ts';
import {shapeupOverlay} from '../shapeup-overlay.ts';
import {shapeUpFromVariant,shapeUpSettings} from '../shapeup-settings.ts';
import {audio,blip,bursts,music,hitSound,sfx,type Game} from '../kit.ts';
import {applySportJuice,resolveJuiceCue} from '../sport-juice.ts';
import {castOf,resolveActiveCastId} from '../character-registry.ts';
import {effects,pace} from '../pace.ts';
export default async function shapeUp({n,stage,mode,cast,onEnd,hud,scene}:Game){
 const settings=mode?shapeUpFromVariant(mode):shapeUpSettings();
 const castId=resolveActiveCastId(cast?.[0]),coachTitle=castOf(castId).name.toUpperCase();
 let disposed=false;scene.cleanup(()=>{disposed=true;});const [world,actor]=await Promise.all([shapeArena(scene,n),shapeCoach(scene,castId)]);if(disposed||!world||!actor)return()=>{};
 const quest=newShapeQuest(stage,n,settings),coach=shapeupOverlay(n,stage,coachTitle),sparks=bursts(scene.root),prevGroups=Array.from({length:n},()=>[false,false,false]),speedLabels=Array(n).fill(''),speedEarned=Array(n).fill(0),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,start=audio().currentTime+3;music.start('pose',undefined,.38);
 let forced=0,last=-3,lastWall=performance.now(),guard=0,ended=false,lastIndex=-1;
 const reset=()=>{resetShapeHold(quest);guard=performance.now()+150;lastWall=performance.now();};window.addEventListener('keydown',reset,true);window.addEventListener('click',reset,true);
 scene.cleanup(()=>{coach.dispose();music.stop();window.removeEventListener('keydown',reset,true);window.removeEventListener('click',reset,true);delete(window as Window&{__shapeup?:unknown}).__shapeup;delete(window as Window&{advanceTime?:unknown}).advanceTime;});
 const snapshot=()=>({time:quest.time,stage,stageName:quest.stageName,difficulty:quest.difficulty,order:quest.poses.map(p=>p[0]),phase:quest.phase,index:quest.index,pose:quest.poses[quest.index][0],target:quest.poses[quest.index][1],remaining:quest.remaining,matchSeconds:quest.matchSeconds,duelFirstSeat:quest.duelFirstSeat,duelBonus:[...quest.duelBonus],camera:{...world.state},character:actor.state(),held:[...quest.held],quality:[...quest.quality],seats:quest.seats.map((s,p)=>({...s,speedBonus:speedEarned[p],duelBonus:quest.duelBonus[p],path:[...s.path]}))});
 const advance=(ms:number)=>{for(let f=0;f<Math.ceil(ms/(1000/60));f++){forced+=1/60;update();}};
 Object.assign(window,{__shapeup:{quest,actor,snapshot,advance,order:quest.poses,get seats(){return quest.seats;},get index(){return quest.index;},get phase(){return quest.phase;},get remaining(){return quest.remaining;}},advanceTime:advance});
 const update=()=>{
  if(disposed||ended)return;const now=performance.now(),t=audio().currentTime-start+forced,dt=Math.max(0,t-last);last=t;if(now-lastWall>180)reset();lastWall=now;
  if(quest.index!==lastIndex){lastIndex=quest.index;speedLabels.fill('');}
  const target=quest.poses[quest.index][1],valid=players.slice(0,n).map((p,i)=>p.present&&(sim||now-trackingSeen[i]<=180&&trackingSeen[i]>0&&shapeTrackedBody(p.body))&&now>=guard);
  const guidance=players.slice(0,n).map(p=>shapeGuidance(p.angles??(sim&&p.hands[1].y>.5?target:SHAPE_STAND),target,quest.armTolDeg,quest.legTolDeg));const before=quest.seats.map(s=>s.score),beforeJudged=quest.seats.map(s=>s.judged),beforeDuel=quest.duelFirstSeat,matchRemainingBefore=quest.remaining;
  guidance.forEach((g,p)=>{
   if(quest.phase==='match'&&valid[p]&&!quest.seats[p].locked){
    g.groups.forEach((on,k)=>{if(on&&!prevGroups[p][k]){if(effects.on&&!reduced)sparks.burst(world.state.x+(k===0?-1.5:k===1?1.5:0),world.state.y+(k<2?.4:-1.3),.3,'#5bf4ba',12,4.4);blip(740+k*150,.07,'triangle',undefined,.08);}});
    prevGroups[p]=[...g.groups];
   }else prevGroups[p]=[false,false,false];
  });
  stepShapeQuest(quest,dt,t,guidance.map((s,p)=>({...s,valid:valid[p]})));
  if(beforeDuel<0&&quest.duelFirstSeat>=0){
   const win=quest.duelFirstSeat;
   const cue=resolveJuiceCue('smash',{effectsOn:effects.on,reducedMotion:reduced,points:25,label:`P${win+1} FIRST!`,accentHex:'#ffd166'});
   applySportJuice({...cue,hitStopMs:0,shake:.24},{hud,burst:sparks.burst,pos:{x:win===0?-3.5:1.1,y:1.1,z:.4},playSound:snd=>{hitSound('powerUp',4,.55);sfx(snd.family,{vol:.34,rate:snd.rate});}});
  }
  quest.seats.forEach((s,p)=>{
   const pts=s.score-before[p],popPos={x:world.state.x+(n===2?(p===0?-3.2:1.1):-1),y:world.state.y+.5,z:.35};
   if(pts>0){
    const elapsedInPose=Math.max(0,quest.matchSeconds-matchRemainingBefore);
    const speedPts=s.locked?(elapsedInPose<2?25:elapsedInPose<3.5?15:0):0;
    speedEarned[p]+=speedPts;
    speedLabels[p]=speedPts>=25?'⚡ LIGHTNING +25':speedPts>0?'🔥 QUICK +15':'';
    const action=s.milestone>0?'power':s.verdict==='perfect'?'smash':s.locked?'target':'hit';
    const label=s.milestone>0?s.combo===8?'PERFECT CHAIN!':`STREAK ×${s.combo}!`:speedPts>=25?'LIGHTNING LOCK!':s.verdict==='perfect'?'PERFECT!':s.locked?'LOCKED!':'GOOD!';
    const cue=resolveJuiceCue(action,{effectsOn:effects.on,reducedMotion:reduced,streak:s.combo,points:pts+speedPts,label,accentHex:s.verdict==='perfect'||s.milestone>0?'#ffd166':'#5bf4ba'});
    applySportJuice({...cue,hitStopMs:0,shake:cue.shake*.75},{hud,burst:(x,y,z,hex,count,spd)=>{sparks.burst(x,y,z,hex,count,spd);if(effects.on&&!reduced)sparks.burst(5.55,-1.4,.4,hex,Math.max(8,Math.floor(count*.7)),spd);},pos:popPos,playSound:snd=>{hitSound(s.verdict==='perfect'||speedPts>=25?'powerUp':'confirmation',s.combo*2,.55);sfx(snd.family,{vol:.34,rate:snd.rate});}});
   }else if(!beforeJudged[p]&&s.judged&&s.score===before[p]){
    const cue=resolveJuiceCue('miss',{effectsOn:effects.on,reducedMotion:reduced,label:s.verdict==='absent'?'STEP IN!':'TIME!'});
    applySportJuice(cue,{hud,pos:popPos,playSound:()=>sfx('impactWood_heavy',{vol:.16})});
   }
   hud.p('s',p,String(s.score+(quest.duelBonus[p]??0)));hud.p('h',p,'');
  });
  sparks.update(Math.min(.05,dt));
  if(quest.done){ended=true;music.stop();onEnd(quest.seats.map((s,p)=>s.score+(quest.duelBonus[p]??0)),quest.seats.map((s,p)=>[`Stage ${stage} · ${quest.stageName}`,`${shapeRank(s.stars).medal} · ${shapeRank(s.stars).rank}`,`${s.stars}/24 pose stars`,`${s.path.filter(v=>v>=2).length}/8 poses matched`,`Best chain ×${s.bestCombo}`,...(quest.duelBonus[p]>0?[`⚡ Speed Duel +${quest.duelBonus[p]}`]:[]),...(speedEarned[p]>0?[`⚡ Speed flair +${speedEarned[p]}`]:[])]));return;}
  const motion=effects.on&&!pace.lean&&!reduced;music.intensity(quest.phase==='match'?.42:.18);actor.update(quest.phase==='countdown'?SHAPE_STAND:quest.poses[Math.min(quest.poses.length-1,quest.index+(quest.phase==='rest'?1:0))][1],Math.min(.05,dt),t,quest.serial,motion);world.update(guidance.map(s=>s.groups),valid,quest.seats.map(s=>s.locked),target,quest.showGuides&&quest.phase!=='countdown',motion?Math.max(0,t):0);coach.update(quest,quest.poses[quest.index][0],guidance,valid,motion,speedLabels,target);hud('clock',String(Math.ceil(quest.remaining)));
 };
 return update;
}
