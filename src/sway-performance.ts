import type {FreezeEvent, FreezeRound} from './freeze-rules.ts';
import type {V3} from './jab-kinematics.ts';

type Pose = {hip:V3; yaw:number; sway:number; head:number; glance:number; arms:[number,number]; elbows:[number,number]; feet:[V3,V3]; smile:number; hoop:number};
type Frame = {phase:FreezeRound['phase']; elapsed:number; danceTime:number; bpm:number; motion:boolean; earned:boolean; musicOn:boolean};
const smooth = (n:number) => { const t=Math.max(0,Math.min(1,n)); return t*t*(3-2*t); };
const mix = (a:number,b:number,t:number) => a+(b-a)*t;
const vMix = (a:V3,b:V3,t:number):V3 => [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const rest:Pose = {hip:[0,1.36,0],yaw:4,sway:2,head:-5,glance:-6,arms:[60,-57],elbows:[24,-26],feet:[[-.29,0,.05],[.29,0,-.045]],smile:0,hoop:0};

const hold:Pose = {hip:[-.24,1.35,0],yaw:-12,sway:9,head:-9,glance:-8,arms:[37,24],elbows:[-17,32],feet:[[-.29,0,.05],[.07,.45,.24]],smile:.18,hoop:3};

function blend(a:Pose,b:Pose,t:number):Pose {
  return {hip:vMix(a.hip,b.hip,t),yaw:mix(a.yaw,b.yaw,t),sway:mix(a.sway,b.sway,t),head:mix(a.head,b.head,t),glance:mix(a.glance,b.glance,t),arms:[mix(a.arms[0],b.arms[0],t),mix(a.arms[1],b.arms[1],t)],elbows:[mix(a.elbows[0],b.elbows[0],t),mix(a.elbows[1],b.elbows[1],t)],feet:[vMix(a.feet[0],b.feet[0],t),vMix(a.feet[1],b.feet[1],t)],smile:mix(a.smile,b.smile,t),hoop:mix(a.hoop,b.hoop,t)};
}

function groove(beat:number):Pose {
  const step=Math.floor(beat)%4, part=beat-Math.floor(beat);
  const outbound=step<2, left=step%2===0;
  // A foot travels only during the lift. The rest of each beat is a planted contact.
  const swing=smooth(part/.77);
  const lift=part<.77 ? Math.sin(Math.PI*swing)*.20 : 0;
  const a=outbound ? .29 : .59, b=outbound ? .59 : .29;
  const x=mix(a,b,swing);
  const weight=Math.sin((beat-.3)*Math.PI/2);
  const roll=Math.sin(beat*Math.PI);
  return {hip:[.19*weight,1.33+.035*Math.cos(beat*Math.PI*2),0],yaw:weight*16,sway:weight*-11,head:weight*6,glance:-weight*9,
    arms:[46+24*weight,-46+24*weight],elbows:[12-20*roll,-12-20*roll],
    feet:[left?[-x,lift,.05]:[-(outbound?.59:.29),0,.05],left?[(outbound?.29:.59),0,-.045]:[x,lift,-.045]],
    smile:.12+.08*roll,hoop:Math.sin((beat-.25)*Math.PI)*9};
}

export function swayPose(frame:Frame):Pose {
  if(!frame.motion) return rest;
  const {phase,elapsed,danceTime,bpm,earned}=frame;
  if(phase==='countdown'){
    if(elapsed<1.6) return blend(rest,groove(elapsed*2),smooth(elapsed/.38)*smooth((1.6-elapsed)/.30));
    const wink=Math.sin(Math.PI*smooth((elapsed-1.6)/1.4));
    return {...rest,head:rest.head-8*wink,glance:rest.glance-14*wink,arms:[63-14*wink,-57+52*wink],smile:.30*wink,hoop:Math.sin((elapsed-1.55)*10)*7*wink};
  }
  if(phase==='dance') return frame.musicOn ? groove(elapsed*bpm/60) : rest;
  if(phase==='freeze') return blend(groove(danceTime*bpm/60),hold,smooth(elapsed/.24));
  if(phase==='transition') {
    const window=smooth(elapsed/.24);
    const response=blend(hold,rest,window);
    const pulse=Math.sin(Math.PI*smooth(elapsed/.76));
    return {...response,head:response.head-(earned?9:14)*pulse,glance:response.glance+12*pulse,
      arms:[response.arms[0]-(earned?28:0)*pulse,response.arms[1]+20*pulse],smile:(earned?.6:.23)*pulse,hoop:10*pulse};
  }
  return rest;
}

export function afterbeatEarned(events:readonly FreezeEvent[],cast:readonly string[]) {
  return events.some(event=>event.kind==='clean-freeze'&&(event.amount??0)>0&&cast[event.seat]==='sway');
}

