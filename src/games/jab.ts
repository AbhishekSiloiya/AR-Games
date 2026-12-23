// One focused sports round: coach, visible mitt and collision share one target.
import {jabCoach} from '../jab-coach.ts';
import {jabActor} from '../jab-actor.ts';
import {jabArena} from '../jab-arena.ts';
import {jabGloves} from '../jab-gloves.ts';
import {jabTargets,stepJabSeat,strikeJab,newJabSeat,jabReport} from '../jab-pattern.ts';
import {newPractice,stepPractice,hitPractice,applyPractice} from '../jab-practice.ts';
import {jabSettings,saveJabSettings,jabReachFactor,jabReachName} from '../jab-settings.ts';
import {jabSpace,jabStage,JAB_HOME} from '../jab-presentation.ts';
import {isLow,players,sim} from '../pose.ts';
import {effects,pace} from '../pace.ts';
import {flat,lit,node,shapes,show} from '../engine.ts';
import {bursts,hitStop,round,zoneX,swept,music,hitSound,sfx,type Game} from '../kit.ts';
import {applySportJuice,resolveJuiceCue} from '../sport-juice.ts';
export const view={position:[0,0,11] as [number,number,number],fov:44.5,near:.1,far:80};
export default async function jab({n,stage,cast,onEnd,hud,scene}:Game){
 scene.postFx?.(false);
 const settings=jabSettings(),reach=jabReachFactor(settings.reach);
 const ui=jabCoach(scene,n,stage),states=ui.states;
 const world=jabStage(stage),layout=jabSpace(n);
 const [arena,actors]=await Promise.all([jabArena(scene,stage),Promise.all(Array.from({length:n},(_,p)=>jabActor(scene,p,n,cast?.[p])))]);
 if(!arena||actors.some(actor=>!actor))return ()=>{};
 const gloves=jabGloves(scene,n),sparks=bursts(scene.root);
 const practiceSeats=Array.from({length:n},newPractice);let practicing=settings.practice,practiceTime=0;
 const finishPractice=()=>{
  if(!practicing)return;practicing=false;
  states.forEach(s=>Object.assign(s,newJabSeat(stage)));gloves.all.forEach(g=>{g.armed=false;g.was=false;});
  saveJabSettings({...settings,practice:false});
 };
 ui.onSkip(finishPractice);
 // A physical padded training rail, with sleeves and front-facing down marks.
 const barPad=lit('#31595c'),barCream=lit('#fff1d2'),barCoral=lit('#eb8567');
 const barBall=shapes.sphere(1,32),width=n===1?6.2:4.4;
 const bars=states.map((_,p)=>{
  const rail=node(scene.root);rail.name=`jab-duck-rail-${p}`;
  const tube=(x:number,radius:number,length:number,look:typeof barPad)=>{
   const part=node(rail,shapes.cylinder(radius,length,48),look,[x,0,0]);part.setLocalEulerAngles(0,0,90);return part;
  };
  tube(0,.155,width-.31,barPad);
  for(const sign of [-1,1]){
   const cap=node(rail,barBall,barCream,[sign*(width/2-.155),0,0]);cap.setLocalScale(.155,.155,.155);
   tube(sign*(width/2-.36),.166,.17,barCoral);
   tube(sign*(width/2-.5),.16,.035,barCream);
  }
  for(const x of [-.35,.35])for(const sign of [-1,1]){
   const chevron=node(rail,shapes.box(.19,.046,.025),barCream,[x+sign*.062,-.008,.156]);chevron.setLocalEulerAngles(0,0,sign*42);
  }
  rail.setLocalPosition(zoneX(n,p),2,.95);rail.enabled=false;return rail;
 });
 const impactMesh=shapes.ring(1.08,1.13,48),impactLook=flat('#fff5dc',{opacity:.8}),impacts=states.map(()=>node(scene.root,impactMesh,impactLook));impacts.forEach(e=>e.enabled=false);
 const tick=round(hud,60,()=>{music.stop();onEnd(states.map(s=>s.score),states.map(s=>{const r=jabReport(s);return [r.accuracy===null?'Pad accuracy — no resolved targets':`Pad accuracy ${r.accuracy}% · ${s.hits}/${r.resolved} targets`,r.responseMs===null?'Avg cue-to-hit —':`Avg cue-to-hit ${r.responseMs} ms`,`${s.completed} clean combos · best streak ${s.best}`,`${jabReachName(settings.reach)} reach${s.finaleWon?' · finish bonus +6':''}`];}));},1.1);
 music.start(world.theme,undefined,world.intensity);let time=-3;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const advance=(ms:number)=>{for(let i=0;i<Math.ceil(ms/(1000/60));i++)update(1/60);};
 const snapshot=()=>({time,stage,world:world.name,reach:settings.reach,practicing,practiceRemaining:practicing?Math.max(0,15-practiceTime):0,music:music.diagnostics,coordinates:'stage x right, y up; glove/mitt positions in world units',seats:states.map((s,p)=>({phase:s.phase,action:s.action,score:s.score,hits:s.hits,completed:s.completed,report:jabReport(s),finaleStreak:s.finaleStreak,finaleWon:s.finaleWon,mitts:actors[p]!.state().mitts,gloves:gloves.all.slice(p*2,p*2+2).map(g=>({x:g.state.x,y:g.state.y,on:g.state.on}))}))});
 const diagnostic={states,actors,gloves,arena,advance,snapshot,practiceSeats,settings,get practicing(){return practicing;},get time(){return time;},get pads(){return states.map((s,p)=>{const target=actors[p]!.state().mitts[s.action.hand];return {...target,zone:p,life:s.phase==='strike'?1:0};});}};
 if(import.meta.env.DEV||sim){Object.assign(window,{__jab:diagnostic,advanceTime:advance});scene.cleanup(()=>{delete(window as Window&{__jab?:unknown}).__jab;delete (window as Window&{advanceTime?:unknown}).advanceTime;});}
 const update=(rawDt:number)=>{
  const dt=Math.min(rawDt,.05);let t:number|null;
  if(practicing){
   if(players.slice(0,n).some(p=>p.present))practiceTime+=dt;
   practiceSeats.forEach((p,i)=>{const prevMode=p.mode;stepPractice(p,dt,players[i].present,isLow(players[i]));if(p.index===3&&prevMode==='cue'&&p.mode==='success'){const cue=resolveJuiceCue('pickup',{effectsOn:effects.on,reducedMotion:reduced,label:'NICE DUCK!',accentHex:'#7ef7df'});applySportJuice(cue,{hud,burst:sparks.burst,pos:{x:zoneX(n,i),y:1.4,z:.5},playSound:snd=>sfx(snd.family,{vol:.34,rate:snd.rate})});}});
   if(practiceTime>=15||practiceSeats.every(p=>p.done))finishPractice();
   if(practicing){practiceSeats.forEach((p,i)=>applyPractice(p,states[i]));t=-4;hud('clock','');hud('big','');}
   else t=tick(0);
  }else t=tick(rawDt);
  if(t===null)return;time=t;const hands=gloves.update(dt),juiceEffects=effects.on;
  states.forEach((s,p)=>{
   const prevPhase=s.phase,prevMisses=s.misses;
   if(!practicing&&t>=0&&t<60)stepJabSeat(s,dt,t,players[p].present,isLow(players[p]));
   if(!practicing&&prevPhase==='duck'&&s.phase==='reset'){
    if(s.ducked){
     const cue=resolveJuiceCue('pickup',{effectsOn:juiceEffects,reducedMotion:reduced,streak:s.streak,points:3,label:'NICE DUCK!',accentHex:'#7ef7df'});
     applySportJuice(cue,{hud,burst:sparks.burst,pos:{x:zoneX(n,p),y:1.4,z:.5},playSound:snd=>sfx(snd.family,{vol:.4,rate:snd.rate})});
    }else if(s.misses>prevMisses){
     const cue=resolveJuiceCue('miss',{effectsOn:juiceEffects,reducedMotion:reduced,label:'DUCK!'});
     applySportJuice(cue,{hud,pos:{x:zoneX(n,p),y:1.8,z:.5},playSound:snd=>sfx(snd.family,{vol:snd.vol,rate:snd.rate})});
    }
   }else if(!practicing&&prevPhase==='strike'&&s.phase==='reset'&&s.misses>prevMisses){
    const cue=resolveJuiceCue('miss',{effectsOn:juiceEffects,reducedMotion:reduced,label:'TOO SLOW!'});
    applySportJuice(cue,{hud,pos:{x:zoneX(n,p),y:1.4,z:.3},playSound:snd=>sfx(snd.family,{vol:snd.vol,rate:snd.rate})});
   }
   const k=n===1?1:.78,targets=jabTargets(s,zoneX(n,p),k,reach).map(target=>t>=60?{...target,active:false,x:zoneX(n,p)+(target.hand?1:-1)*JAB_HOME*k,y:1.35*k}:target),duck=t>=60?0:s.phase==='duck'?1:s.phase==='duckWarn'?Math.min(1,s.age/(practicing?.8:1.4))*.4:0;
   const mitts=actors[p]!.update(t,dt,targets,t>=60||s.phase==='combo'||t-s.finaleAt<.9?1:0,duck,effects.on&&!pace.lean&&!reduced),active=mitts[s.action.hand];
   if((practicing||t>=0&&t<60)&&s.phase==='strike'&&players[p].present){
    const index=p*2+s.action.hand,h=hands[index],glove=gloves.all[index];
    if(h.on&&glove.armed&&swept(h,active.x,active.y,layout.hitRadius,4)&&(practicing?hitPractice(practiceSeats[p],s.action.hand,h.speed):strikeJab(s,s.action.hand,h.speed))){
     glove.armed=false;actors[p]!.hit(s.action.hand,h.speed);
     const cross=s.action.cross,fast=h.speed>12,comboDone=!practicing&&s.index===4,finishWon=!practicing&&s.finaleWon&&s.finaleAt===s.roundAt;
     const pts=practicing?0:2+(fast?1:0)+(cross?1:0)+(comboDone?4:0)+(finishWon?6:0);
     const cueAction=finishWon||comboDone?'power':cross?'target':fast?'spin':'hit';
     const label=finishWon?'FINISH BONUS!':comboDone?'COMBO COMPLETE!':cross?fast?'POWER CROSS!':'CROSS!':practicing?'NICE HIT!':fast?'SOLID HIT!':'CLEAN HIT!';
     const accentHex=finishWon||comboDone||cross?'#ffd23f':s.action.hand===0?'#eb8567':'#4b9da0';
     const cue=resolveJuiceCue(cueAction,{effectsOn:juiceEffects,reducedMotion:reduced,streak:s.streak,points:pts,label,accentHex});
     applySportJuice(cue,{
      hud,burst:sparks.burst,hitStop,pos:{x:active.x,y:active.y,z:.55},
      playSound:snd=>{
       hitSound(fast?'impactPunch_heavy':'impactPunch_medium',s.streak,.58);
       sfx('impactSoft_heavy',{vol:.12,rate:1.08});
       if(comboDone)sfx('confirmation',{vol:.5});
       else if(cross||finishWon)sfx(snd.family,{vol:.34,rate:snd.rate});
      },
     });
     impacts[p].setLocalPosition(active.x,active.y,.62);show(impacts[p],effects.on);
    }
   }
   if(s.impact>0&&t<60){const k=1+(1-s.impact)*.5;impacts[p].setLocalScale(k,k,1);}else show(impacts[p],false);
   const isBar=s.phase==='duckWarn'||s.phase==='duck';show(bars[p],isBar&&t<60);if(isBar)bars[p].setLocalPosition(zoneX(n,p),s.phase==='duck'?1.4:2.7-s.age/(practicing?.8:1.4)*.9,.95);
  });
  sparks.update(dt);ui.update(states,t,players.slice(0,n).map(p=>p.present),practicing?{seats:practiceSeats,left:15-practiceTime}:undefined);music.intensity(practicing?.2:world.intensity+Math.min(.2,Math.max(...states.map(s=>s.streak))*.02)+(t>=50&&t<60?.22:0));
 };
 return update;
}
