// Freeze Party: input -> rules -> earned feedback. Rendering never awards coins.
import {audio,blip,sfx,type Game,type PauseChange} from '../kit.ts';
import {setAudioPaused,musicMeter} from '../audio.ts';
import {players,poseSamples,sim} from '../pose.ts';
import {freezeRound,stepFreeze,pauseFreeze,freezeDuration,freezeQuality,freezeBonus,FREEZE_SCHEDULE} from '../freeze-rules.ts';
import {freezeMotion,type FreezeSample} from '../freeze-motion.ts';
import {freezeRecovery} from '../freeze-recovery.ts';
import {freezeResult} from '../freeze-session.ts';
import {startDanceTrack} from '../dance-music.ts';
import {freezeHud} from '../freeze-hud.ts';
import {freezeAR} from '../freeze-ar.ts';
import {effects} from '../pace.ts';
import {freezeSway} from '../freeze-sway.ts';
import {afterbeatEarned} from '../sway-performance.ts';

export default async function freeze({n,cast=[],onEnd,scene,cleanup}:Game){
  let disposed=false;
  cleanup(()=>{disposed=true;});
  const sway=cast.includes('sway')?await freezeSway(scene,n).catch(error=>{console.warn('Sway could not be loaded for Freeze',error);return null;}):null;
  if(disposed)return ()=>{};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let afterbeatAt=-Infinity;
  const shift=Math.floor(Math.random()*FREEZE_SCHEDULE.length),schedule=[...FREEZE_SCHEDULE.slice(shift),...FREEZE_SCHEDULE.slice(0,shift)];
  const state=freezeRound(n,{schedule}),motion=Array.from({length:n},freezeMotion),recovery=freezeRecovery();
  const stage=document.querySelector<HTMLElement>('.stage')!,hud=freezeHud(stage,n),world=freezeAR(scene,n),track=startDanceTrack(audio().currentTime+3);
  const meter=musicMeter();let levels:readonly number[]=[],lastMeter=-Infinity,musicOn=false;
  let lastAudio=audio().currentTime,lastWall=performance.now(),manual=false,done=false,simSequence=0,reason='Step into view';
  let layoutChanging=false,layoutRebase=false;
  let recoveryCause:Record<string,unknown>|null=null,lostSince:number|null=null;
  const layoutStart=()=>{layoutChanging=true;layoutRebase=true;track.gate(false);world.clear();sway?.clear();afterbeatAt=-Infinity;};
  const layoutEnd=()=>{layoutChanging=false;layoutRebase=true;};
  addEventListener('moon-fullscreen-changing',layoutStart);addEventListener('moon-fullscreen-changed',layoutEnd);addEventListener('fullscreenchange',layoutEnd);addEventListener('resize',layoutEnd);
  cleanup(()=>{removeEventListener('moon-fullscreen-changing',layoutStart);removeEventListener('moon-fullscreen-changed',layoutEnd);removeEventListener('fullscreenchange',layoutEnd);removeEventListener('resize',layoutEnd);});
  const readSamples=(now:number):FreezeSample[]=>players.slice(0,n).map((pl,p)=>{
    if(sim&&poseSamples[p].sequence===0){
      const aspect=16/9,centre=n===1?.5:p===0?.27:.73;
      pl.body=pl.rig.map(q=>[centre+q[0]*.16/aspect,.30-q[1]*.16,q[2]]);pl.frame={x:centre*aspect,y:.30,sw:.16*aspect,aspect};
      return {present:pl.present,body:pl.body,aspect,sequence:++simSequence,capturedAt:now,receivedAt:now};
    }
    return {present:pl.present,body:pl.body,aspect:pl.frame.aspect,...poseSamples[p]};
  });
  let samples=readSamples(lastWall),observations=motion.map((m,p)=>m.read(samples[p],lastWall,p,n));
  const draw=(dt=0)=>{
    const now=performance.now(),running=audio().state==='running';musicOn=state.phase==='dance'&&!manual&&!recovery.active&&!layoutChanging&&running;
    if(now-lastMeter>=50||!musicOn){levels=meter.read(musicOn);lastMeter=now;}
    const stopped=manual||recovery.active||layoutChanging;
    world.update(state,samples,observations,dt,manual||recovery.active,levels);hud.update(state,{paused:manual,recovering:recovery.active,restart:recovery.countdown,reason,sim,musicOn,audioRunning:running,levels,moving:observations.map(o=>o.present&&o.moving),wobbling:observations.map(o=>o.valid&&o.wobble),tracked:observations.map(o=>state.phase==='dance'?o.danceValid:o.valid),reasons:observations.map(o=>o.reason),energy:world.energy},world.bounds);
    if(sway&&!stopped){
      const rewardAge=state.time-afterbeatAt;
      const settling=state.phase==='transition'&&!state.settled;
      const [danceTime,holdTime]=state.schedule[state.cycle];
      sway.update({phase:settling?'freeze':state.phase,elapsed:settling?holdTime:state.elapsed,danceTime,bpm:track.diagnostics.bpm??126,
        motion:!reduced,earned:rewardAge<.8,musicOn},rewardAge,effects.on);
    }
  };
  const enterRecovery=(now:number)=>{if(recovery.active)return;recovery.start(now);pauseFreeze(state,true);world.clear();sway?.clear();afterbeatAt=-Infinity;track.gate(false);void setAudioPaused(true);};
  const debug={
    get state(){return state;},get phase(){return state.phase;},get cycle(){return state.cycle;},get time(){return state.time;},get dancing(){return state.phase==='dance'&&!manual&&!recovery.active;},get scores(){return state.seats.map(s=>s.coins);},get phaseEnd(){return state.time+freezeDuration(state)-state.elapsed;},get recovering(){return recovery.active;},get restart(){return recovery.countdown;},
    snapshot:()=>({phase:manual?'paused':recovery.active?'recovery':state.phase==='transition'&&!state.settled?'freeze':state.phase,cycle:state.cycle+1,remaining:+(freezeDuration(state)-state.elapsed).toFixed(2),coins:state.seats.map(s=>s.coins),wobbled:state.seats.map(s=>s.wobbled),cleanHolds:state.seats.map(s=>s.cleanHolds),quality:state.seats.map((_,p)=>freezeQuality(state,p)),bonus:state.seats.map((_,p)=>freezeBonus(state,p,false)),flow:world.energy.map(v=>+v.toFixed(2)),tracked:observations.map(o=>o.valid),iceCold:state.seats.map(s=>s.iceCold),recovering:recovery.active,restart:recovery.countdown,musicOn,music:track.diagnostics,audioState:audio().state,musicEnergy:+Math.max(0,...levels).toFixed(2),moving:observations.map(o=>o.valid&&o.moving),moveProgress:state.seats.map(s=>s.movingSeconds),cameraUploads:world.cameraUploads,recoveryCause,reason}),
    party:{get angle(){return world.ball.getLocalEulerAngles().y;},get dancing(){return state.phase==='dance'&&!manual&&!recovery.active;}},
    sway:()=>sway?.snapshot()??null,
  };
  Object.assign(window,{__freeze:debug});
  cleanup(()=>{disposed=true;track.stop();meter.stop();world.clear();hud.dispose();if((window as Window&{__freeze?:unknown}).__freeze===debug)delete(window as Window&{__freeze?:unknown}).__freeze;if(recovery.active)void setAudioPaused(false);});
  const tick=()=>{
    if(disposed||done)return;
    const now=performance.now(),audioTime=audio().currentTime,dt=audioTime-lastAudio,wall=now-lastWall;lastAudio=audioTime;lastWall=now;
    samples=readSamples(now);observations=motion.map((m,p)=>m.read(samples[p],now,p,n));
    if(layoutChanging||layoutRebase){
      // A fullscreen/window resize may stall rendering while the camera remains valid.
      // Discard that interval; never catch up scores or require reacquisition for a display change.
      if(!layoutChanging){layoutRebase=false;motion.forEach(m=>m.reset());pauseFreeze(state,true);pauseFreeze(state,manual||recovery.active);}
      track.gate(false);draw();return;
    }
    const present=observations.some(o=>o.present);
    if(!present){lostSince??=now;reason='Step into view · coins safe';}else lostSince=null;
    if(!manual&&!present&&lostSince!==null&&now-lostSince>=1200){if(!recovery.active)recoveryCause={kind:'all bodies absent',wall:+wall.toFixed(1),age:samples.map(s=>+(now-s.capturedAt).toFixed(1))};enterRecovery(now);}
    if(!manual&&!recovery.active&&(wall>350||dt>.25)){
      pauseFreeze(state,true);pauseFreeze(state,false);motion.forEach(m=>m.reset());track.gate(false);draw();return;
    }
    if(recovery.active&&!manual){
      if(present)reason='Good view · back to the party';
      if(recovery.update(present,present,now)){motion.forEach(m=>m.reset());pauseFreeze(state,false);void setAudioPaused(false);lastAudio=audio().currentTime;lostSince=null;}
      draw(Math.min(.05,wall/1000));return;
    }
    if(manual){draw();return;}
    const events=stepFreeze(state,dt,observations.map((o,p)=>({...o,observedAt:state.time+dt-Math.max(0,now-samples[p].capturedAt)/1000})));
    hud.react(events,state.time);world.react(events);
    if(sway&&afterbeatEarned(events,cast)){
      afterbeatAt=state.time;sway.afterbeat();
      blip(523.25,.075,'sine',audioTime,.07);blip(783.99,.11,'sine',audioTime+.065,.055);
    }
    for(const event of events){if(event.kind==='wobble')continue;else if(event.kind==='ice-cold')sfx('confirmation',{vol:.5,jitter:0});else sfx('select',{vol:.35,rate:event.kind==='clean-freeze'?1.3:1.05,jitter:0});}
    track.setRound(state.cycle);track.gate(state.phase==='dance');draw(Math.min(.05,Math.max(0,dt)));
    if(state.phase==='finished'){
      done=true;track.stop();const result=freezeResult(state);
      onEnd(result.players.map(p=>p.coins),result.players.map(p=>[`${p.danceAwards} dance coins`,`${p.v===2?p.freezeCoins:2*p.cleanHolds} freeze coins`,`${p.cleanHolds}/5 perfect freezes`]),{freeze:result});
    }
  };
  draw();track.gate(false);
  return Object.assign(tick,{onPauseChange(change:PauseChange){
    if(manual===change.paused)return;
    const was=manual;manual=change.paused;lastAudio=audio().currentTime;lastWall=performance.now();motion.forEach(m=>m.reset());track.gate(false);world.clear();sway?.clear();afterbeatAt=-Infinity;pauseFreeze(state,manual||recovery.active);
    if(manual&&recovery.active)recovery.start(lastWall);
    if(was&&!manual){reason='Hold steady to return';enterRecovery(lastWall);}
    draw();
  }});
}
