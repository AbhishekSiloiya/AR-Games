export type FreezeSample={present:boolean;body:number[][];aspect:number;sequence:number;capturedAt:number;receivedAt:number};
export type FreezeMotionResult={valid:boolean;moving:boolean;wobble:boolean;fresh:boolean;speed:number;reason:string;present:boolean;danceValid:boolean;sampleSeconds:number};
const usable=(q:number[]|undefined)=>!!q&&q.length>=3&&q.slice(0,3).every(Number.isFinite)&&q[2]>=.35&&q[0]>=-.025&&q[0]<=1.025&&q[1]>=-.025&&q[1]<=1.025;
const JOINTS=[11,12,15,16,23,24,25,26,27,28];
// Provisional budgets/tolerances: tune from actual tablet/child recordings, not render FPS.
export function freezeSampleStatus(sample:FreezeSample,now:number,seat=0,count=1) {
  if(!sample.present||!Number.isFinite(sample.capturedAt+sample.receivedAt+sample.aspect)||sample.capturedAt<=0||sample.receivedAt<=0||now-sample.capturedAt>250||now-sample.receivedAt>300||sample.capturedAt-now>50)return 'Step into view';
  const missing=JOINTS.filter(j=>{const q=sample.body[j];return !q||q.length<3||!q.slice(0,3).every(Number.isFinite)||q[2]<.35||q[0]<-.025||q[0]>1.025||q[1]<-.025||q[1]>1.025;});
  if(missing.length)return missing.some(j=>j>=27)?'Step back so your feet are visible':'Keep hands and body in view';
  const mid=(sample.body[11][0]+sample.body[12][0])/2;
  if(count===2&&(seat===0?mid>.525:mid<.475))return 'Return to your side';
  return '';
}
export function freezeBodyPresent(sample:FreezeSample,now:number){
 if(!sample.present||!Number.isFinite(sample.capturedAt+sample.receivedAt+sample.aspect)||sample.aspect<=0||sample.capturedAt-now>50||now-sample.capturedAt>250||now-sample.receivedAt>300||sample.capturedAt<=0)return false;
 return [11,12,23,24].every(j=>{const q=sample.body[j];return q&&q.slice(0,3).every(Number.isFinite)&&q[2]>=.35&&q[0]>=-.025&&q[0]<=1.025&&q[1]>=-.025&&q[1]<=1.025;});
}
export function freezeMotion(){
  let previous:FreezeSample|null=null,hot=0,moving=false,speed=0;
  const reset=()=>{previous=null;hot=0;moving=false;speed=0;};
  return {reset,read(sample:FreezeSample,now:number,seat=0,count=1):FreezeMotionResult{
    const reason=freezeSampleStatus(sample,now,seat,count),mid=(sample.body[11]?.[0]+sample.body[12]?.[0])/2,present=freezeBodyPresent(sample,now)&&(count!==2||(seat===0?mid<=.525:mid>=.475));
    const danceValid=present;
    if(!present){reset();return {valid:false,moving:false,wobble:false,fresh:false,speed:0,reason,present:false,danceValid:false,sampleSeconds:0};}
    if(previous&&sample.sequence===previous.sequence)return {valid:!reason,moving,wobble:false,fresh:false,speed,reason,present,danceValid,sampleSeconds:0};
    const result:FreezeMotionResult={valid:!reason,moving:false,wobble:false,fresh:true,speed:0,reason,present,danceValid,sampleSeconds:0};
    const old=previous;
    previous={...sample,body:sample.body.map(q=>[...q])};
    if(!old||sample.capturedAt-old.capturedAt>250||sample.capturedAt<=old.capturedAt){hot=0;moving=false;speed=0;return result;}
    const dt=(sample.capturedAt-old.capturedAt)/1000;
    const width=(b:number[][])=>Math.hypot((b[11][0]-b[12][0])*sample.aspect,b[11][1]-b[12][1]);
    const unit=Math.max(.04,width(sample.body),width(old.body));
    const distances=JOINTS.filter(j=>usable(sample.body[j])&&usable(old.body[j])).map(j=>Math.hypot((sample.body[j][0]-old.body[j][0])*sample.aspect,sample.body[j][1]-old.body[j][1])/unit);
    const displacement=Math.max(...distances);
    if(displacement>3.5){reset();return {...result,valid:false,fresh:false,reason:'Hold briefly to find you again'};}
    speed=Math.max(displacement*.7,distances.reduce((a,b)=>a+b,0)/distances.length*1.4)/dt;
    moving=speed>(moving?.45:.65);
    hot=speed>1.4?hot+dt:0;
    return {...result,moving,speed,sampleSeconds:dt,wobble:displacement>=.32||hot>=.12};
  }};
}
