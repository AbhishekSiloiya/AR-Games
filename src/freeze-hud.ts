import {freezeDuration,freezeGlow,freezeRemaining,freezeBonus,type FreezeRound,type FreezeEvent} from './freeze-rules.ts';
import {freezeSeatFeedback} from './freeze-feedback.ts';
import {toggleFullscreen} from './fullscreen.ts';
import {setAudioPaused} from './audio.ts';
import './freeze-hud.css';
export type FreezeDisplay={paused:boolean;recovering:boolean;restart:number;reason:string;sim:boolean;musicOn:boolean;audioRunning:boolean;levels:readonly number[];moving:readonly boolean[];wobbling:readonly boolean[];tracked:readonly boolean[];reasons:readonly string[];energy:readonly number[]};
export type FreezeBounds={left:number;top:number;width:number;height:number}|null;
const text=(el:Element,value:string)=>{if(el.textContent!==value)el.textContent=value;};
const data=(el:HTMLElement,key:string,value:string)=>{if(el.dataset[key]!==value)el.dataset[key]=value;};
const style=(el:HTMLElement,key:string,value:string)=>{if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value);};
export function freezeHud(stage:HTMLElement,n:number){
 stage.classList.add('freeze-party-stage');const root=document.createElement('div');root.className='freeze-play';root.dataset.players=String(n);
 root.innerHTML='<header class="freeze-play__top"><span class="freeze-play__brand">MOON <b>FREEZE</b></span><div class="freeze-play__phase"><strong role="status" aria-live="polite">GET READY</strong><span></span></div><div class="freeze-play__tools"><span class="freeze-play__clock"></span><button type="button" aria-label="Toggle fullscreen">⛶</button><button type="button" aria-label="Pause game">Ⅱ</button></div></header><div class="freeze-play__floor" aria-hidden="true"></div><div class="freeze-play__music"><div class="freeze-play__equalizer" aria-hidden="true"></div><span>MUSIC STARTS SOON</span><button type="button" hidden>Enable music</button></div><div class="freeze-play__glow"><span>POWER THE PARTY</span><div class="freeze-play__stars" role="progressbar" aria-label="Disco glow" aria-valuemin="0" aria-valuemax="5" aria-valuenow="0"></div><small></small></div><div class="freeze-play__recovery" role="status" hidden><strong></strong><small>Coins safe · returns when you are in view</small></div><div class="freeze-play__simulation" hidden>SIMULATOR</div><span class="freeze-play__announce" aria-live="polite"></span>';
 const phase=root.querySelector('.freeze-play__phase strong')!,hint=root.querySelector('.freeze-play__phase span')!,clock=root.querySelector('.freeze-play__clock')!,stars=root.querySelector('.freeze-play__stars')!,glowTitle=root.querySelector('.freeze-play__glow>span')!,glowHint=root.querySelector('.freeze-play__glow small')!,recovery=root.querySelector<HTMLElement>('.freeze-play__recovery')!,recoveryTitle=recovery.querySelector('strong')!,announcement=root.querySelector('.freeze-play__announce')!,simulation=root.querySelector<HTMLElement>('.freeze-play__simulation')!;
 const music=root.querySelector<HTMLElement>('.freeze-play__music')!,musicLabel=music.querySelector('span')!,unlock=music.querySelector('button')!,equalizer=root.querySelector('.freeze-play__equalizer')!;
 root.querySelector('[aria-label="Toggle fullscreen"]')!.addEventListener('click',e=>{e.stopPropagation();void toggleFullscreen();});unlock.addEventListener('click',e=>{e.stopPropagation();void setAudioPaused(false);});
 const bars=Array.from({length:64},()=>{const bar=document.createElement('i');equalizer.append(bar);return bar;});
 const gems=Array.from({length:5},()=>{const gem=document.createElement('i');gem.textContent='✦';gem.setAttribute('aria-hidden','true');stars.append(gem);return gem;});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const seats=Array.from({length:n},(_,p)=>{
  const panel=document.createElement('div');panel.className='freeze-play__seat';panel.dataset.player=String(p);
  panel.innerHTML=`<span class="freeze-play__name">${n===1?'COINS BANKED':p===0?'P1 · COINS BANKED':'P2 · COINS BANKED'}</span><strong class="freeze-play__balance"><i aria-hidden="true">✦</i><span>0</span></strong><div class="freeze-play__potential" hidden aria-label="Current freeze bonus"><small>FREEZE BONUS</small><strong>+2</strong><b aria-hidden="true">✦</b><b aria-hidden="true">✦</b></div><div class="freeze-play__progress" role="progressbar" aria-label="${n===1?'Your':`Player ${p+1}`} earning potential" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><span class="freeze-play__bonus">MOVE TO FILL · +1</span><span class="freeze-play__sticker" hidden>❄ ICE COLD</span>`;
  const earned=document.createElement('div');earned.className='freeze-play__earned';earned.dataset.player=String(p);earned.hidden=true;earned.innerHTML='<strong></strong><small></small>';const warning=document.createElement('div');warning.className='freeze-play__warning';warning.dataset.player=String(p);warning.textContent='HOLD STILL · BONUS MELTING';warning.hidden=true;root.append(panel,earned,warning);
  return {panel,earned,warning,earnedValue:earned.querySelector('strong')!,earnedLabel:earned.querySelector('small')!,potentialValue:panel.querySelector('.freeze-play__potential strong')!,potential:panel.querySelector<HTMLElement>('.freeze-play__potential')!,pips:Array.from(panel.querySelectorAll<HTMLElement>('.freeze-play__potential b')),progress:panel.querySelector<HTMLElement>('.freeze-play__progress')!,fill:panel.querySelector<HTMLElement>('.freeze-play__progress i')!,balance:panel.querySelector('.freeze-play__balance span')!,bonus:panel.querySelector('.freeze-play__bonus')!,sticker:panel.querySelector<HTMLElement>('.freeze-play__sticker')!,reward:'',until:0,earnedUntil:0,wobbleUntil:0,lastBonus:2,lastQuality:1,holdCycle:-1};
 });
 let lastUpdate=-Infinity,lastKey='',wasStopped=false;stage.append(root);
 const animate=(el:HTMLElement,frames:Keyframe[],duration:number)=>{
  el.getAnimations().forEach(a=>a.cancel());if(!reduced)el.animate(frames,{duration,easing:'ease-out'});
 };
 const cue=(p:number,value:string,label:string,kind:'gain'|'loss'|'unseen',time:number)=>{
  const ui=seats[p];ui.earnedUntil=time+1.65;data(ui.earned,'kind',kind);text(ui.earnedValue,value);text(ui.earnedLabel,label);
  animate(ui.earned,[{opacity:0,transform:'translate(-50%,12px) scale(.75)'},{opacity:1,transform:'translate(-50%,0) scale(1.08)',offset:.15},{opacity:1,transform:'translate(-50%,-8px) scale(1)',offset:.8},{opacity:0,transform:'translate(-50%,-24px) scale(.96)'}],1650);
  text(announcement,`${n===1?'You':`Player ${p+1}`}: ${value} ${label.toLowerCase()}`);
 };
 return {root,
  react(events:FreezeEvent[],time:number){
   for(const event of events){
    const ui=seats[event.seat];
    if(event.kind==='wobble'){ui.wobbleUntil=time+.35;lastUpdate=-Infinity;continue;}
    if(event.kind==='ice-cold'){text(announcement,`${n===1?'You':`Player ${event.seat+1}`}: Ice Cold badge earned`);continue;}
    ui.reward=event.kind==='dance-coin'?'+1 COIN BANKED · DANCE POWER':event.kind==='clean-freeze'?'+2 COINS BANKED · GREAT FREEZE':'+1 COIN BANKED · NICE SAVE';ui.until=time+1.65;
    if(event.amount){
     cue(event.seat,`+${event.amount}`,event.amount===1?'COIN BANKED':'COINS BANKED','gain',time);
     animate(ui.panel.querySelector<HTMLElement>('.freeze-play__balance')!,[{transform:'scale(1)'},{transform:'scale(1.2)',offset:.2},{transform:'scale(1)'}],650);
    }
   }lastUpdate=-Infinity;
  },
  update(state:FreezeRound,display:FreezeDisplay,bounds:FreezeBounds[]){
   // Only actual rule-quality loss can start/extend the warning. A delayed grace
   // sample, duplicate pose or post-hold movement cannot claim a penalty.
   display.wobbling.forEach((w,p)=>{if(w&&!display.paused&&!display.recovering&&state.seats[p].quality<seats[p].lastQuality-1e-6)seats[p].wobbleUntil=state.time+.35;});
   const key=`${state.phase}:${state.settled}:${display.paused}:${display.recovering}:${display.musicOn}`,now=performance.now();if(now-lastUpdate<50&&key===lastKey)return;lastUpdate=now;lastKey=key;
   const stopped=display.paused||display.recovering;
   if(stopped!==wasStopped){root.getAnimations({subtree:true}).forEach(a=>stopped?a.pause():a.play());wasStopped=stopped;}
   const holding=state.phase==='freeze'||state.phase==='transition'&&!state.settled;
   text(phase,display.paused?'PAUSED':display.recovering?'COME BACK IN':state.phase==='countdown'?String(Math.max(1,Math.ceil(freezeDuration(state)-state.elapsed))):state.phase==='dance'?'DANCE':holding?'FREEZE':state.phase==='finished'?'PARTY COMPLETE':'NICE FLOW');
   const prompts=['MAKE LIGHT WAVES','TURN UP THE GLOW','MOVE TOGETHER','PAINT THE CEILING','ONE LAST BIG GROOVE'];text(hint,stopped?'Your coins are safe':state.phase==='dance'?prompts[state.cycle%5]:holding?'KEEP YOUR COINS ON ICE':state.phase==='countdown'?'YOUR MOVES POWER THE PARTY':'COINS BANKED · KEEP GOING');
   text(clock,`${Math.ceil(freezeRemaining(state))}s`);data(root,'phase',holding?'freeze':state.phase);data(root,'paused',String(stopped));data(root,'cycle',String(state.cycle+1));
   const glow=freezeGlow(state),energy=display.energy.reduce((a,b)=>a+b,0)/n;data(root,'flow',String(energy>.7));text(glowTitle,energy>.7?'SUPER GLOW!':'POWER THE PARTY');gems.forEach((gem,i)=>style(gem,'--filled',`${Math.round(Math.max(0,Math.min(1,glow-i))*100)}%`));stars.setAttribute('aria-valuenow',glow.toFixed(2));text(glowHint,`${Math.min(5,state.cycle+1)} / 5 stops${n===2?' · TOGETHER':''}`);
   simulation.hidden=!display.sim;data(music,'on',String(display.musicOn));text(musicLabel,stopped?'MUSIC PAUSED':display.musicOn?'MUSIC ON · MOVE THE LIGHTS':state.phase==='dance'&&!display.audioRunning?'TAP TO ENABLE MUSIC':state.phase==='countdown'?'MUSIC STARTS SOON':'MUSIC STOPPED · KEEP YOUR GLOW');
   bars.forEach((bar,i)=>{const band=Math.abs((i+.5)/64*2-1)*15,index=Math.floor(band),fraction=band-index,level=(display.levels[index]??0)*(1-fraction)+(display.levels[Math.min(15,index+1)]??0)*fraction;style(bar,'transform',`scaleY(${display.musicOn?Math.max(.025,level).toFixed(2):'.015'})`);});unlock.hidden=state.phase!=='dance'||display.audioRunning||stopped;
   recovery.hidden=!display.recovering||display.paused;if(!recovery.hidden)text(recoveryTitle,display.reason);
   state.seats.forEach((seat,p)=>{
    const ui=seats[p];if(stopped)ui.wobbleUntil=0;
    const tracked=display.tracked[p],wobbling=tracked&&ui.wobbleUntil>state.time,f=freezeSeatFeedback(state,p,display.moving[p]??false,wobbling),reward=ui.until>state.time&&!stopped;text(ui.balance,String(seat.coins));data(ui.panel,'motion',stopped?'paused':f.status);data(ui.panel,'tracked',String(tracked));data(ui.panel,'reward',String(reward));
    text(ui.bonus,stopped?'COINS KEPT':!tracked?display.reasons[p]||'Step into view':holding?f.label:reward?ui.reward:f.label);style(ui.fill,'transform',`scaleX(${stopped?0:f.progress.toFixed(2)})`);ui.progress.setAttribute('aria-valuenow',String(Math.round(f.progress*100)));ui.sticker.hidden=!seat.iceCold;
    ui.potential.hidden=!holding||stopped;const bonus=freezeBonus(state,p,false);text(ui.potentialValue,`+${bonus}`);
    if(holding&&!stopped){
     if(ui.holdCycle===state.cycle&&bonus<ui.lastBonus){
      const movement=seat.quality<ui.lastQuality-1e-6;
      cue(p,`−${ui.lastBonus-bonus} BONUS`,movement?(bonus?'HOLD STILL · SAVE THE REST':'NEXT DANCE · FRESH CHANCE'):'STAY IN VIEW',movement?'loss':'unseen',state.time);
      if(movement)ui.pips.slice(bonus,ui.lastBonus).forEach(pip=>animate(pip,[{opacity:1,transform:'translateY(-2px) scale(1)',background:'#ffdb76'},{opacity:0,transform:'translateY(45px) rotate(35deg) scale(.45)',background:'#ffdb76'}],750));
     }
     ui.holdCycle=state.cycle;ui.lastBonus=bonus;ui.lastQuality=seat.quality;
    }else if(!holding){ui.holdCycle=-1;ui.wobbleUntil=0;}
    data(ui.potential,'melting',String(holding&&wobbling&&f.status==='melting'));
    ui.potential.setAttribute('aria-label',`${bonus} coins possible this freeze`);ui.pips.forEach((pip,i)=>{data(pip,'lit',String(i<bonus));style(pip,'--warmth',f.progress.toFixed(2));});
    if(holding&&wobbling&&f.status==='melting'&&ui.earned.dataset.kind==='gain'){ui.earnedUntil=0;ui.earned.getAnimations().forEach(a=>a.cancel());}
    const box=bounds[p],x=box?box.left+box.width/2:n===1?50:p===0?25:75,y=box?Math.max(30,Math.min(58,box.top+box.height*.4)):48;
    ui.earned.hidden=stopped||ui.earnedUntil<=state.time;if(!ui.earned.hidden){style(ui.earned,'left',`${x}%`);style(ui.earned,'top',`${y}%`);}
    ui.warning.hidden=stopped||!holding||!tracked||!wobbling||f.status!=='melting'||bonus===0||!ui.earned.hidden;
    if(!ui.warning.hidden){style(ui.warning,'left',`${x}%`);style(ui.warning,'top',`${y}%`);}
   });
  },
  dispose(){root.getAnimations({subtree:true}).forEach(a=>a.cancel());root.remove();stage.classList.remove('freeze-party-stage');},
 };
}
