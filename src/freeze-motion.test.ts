import assert from 'node:assert/strict';
import {freezeMotion,type FreezeSample} from './freeze-motion.ts';
const pose=()=>{const b=Array.from({length:33},()=>[.5,.5,1]);for(const[j,x,y]of [[0,.5,.12],[11,.4,.3],[12,.6,.3],[13,.34,.4],[14,.66,.4],[15,.3,.5],[16,.7,.5],[23,.44,.55],[24,.56,.55],[25,.44,.72],[26,.56,.72],[27,.44,.9],[28,.56,.9]])b[j]=[x,y,1];return b;};
const sample=(at:number,b=pose(),seq=at):FreezeSample=>({present:true,body:b,aspect:16/9,capturedAt:at,receivedAt:at,sequence:seq});
const m=freezeMotion();assert.equal(m.read(sample(1000),1000).valid,true,'a fresh framed pose is valid');
assert.equal(m.read(sample(1000),1100).fresh,false,'duplicate samples are not reprocessed');
assert.equal(m.read({...sample(1000),receivedAt:1400},1400).valid,false,'fresh receipt cannot conceal old capture');
assert.equal(m.read({...sample(1500),present:false},1500).valid,false);
let b=pose();b[27][2]=0;assert.equal(m.read(sample(1600,b),1600).valid,false,'missing feet means recovery, not stillness');
m.read(sample(2000),2000);b=pose();b[15][0]+=.15;assert.equal(m.read(sample(2050,b),2050).wobble,true,'trustworthy deliberate large hand motion is noticed');
assert.equal(m.read(sample(2050,b),2051).wobble,false,'a repeated sample does not generate another movement observation');
m.reset();assert.equal(m.read(sample(2100,b),2100).wobble,false,'reacquisition establishes baseline');
const translation=freezeMotion();translation.read(sample(3000),3000);b=pose().map(q=>[q[0]+.09,q[1],q[2]]);assert.equal(translation.read(sample(3050,b),3050).wobble,true,'whole body translation cannot hide in relative rig');
for(const hz of [15,30]){
 const jitter=freezeMotion();let flagged=false;
 for(let i=0;i<hz;i++){const at=4000+i*1000/hz,p=pose();p[15][0]+=(i%2)*.0006;const r=jitter.read(sample(at,p,i+1),at);flagged||=r.wobble;}
 assert.equal(flagged,false,`${hz}hz small tracking jitter is forgiven`);
 const motion=freezeMotion();let moved=false;
 for(let i=0;i<hz;i++){const at=5000+i*1000/hz,p=pose();p[15][0]+=.06*Math.sin(i/hz*8);moved||=motion.read(sample(at,p,i+1),at).moving;}
 assert.equal(moved,true,`${hz}hz meaningful dance motion is recognized`);
}
const gap=freezeMotion();gap.read(sample(6000),6000);assert.equal(gap.read(sample(6500),6500).wobble,false,'long gaps rebase rather than report a giant move');
const seated=sample(7000,pose().map(q=>[q[0]+.25,q[1],q[2]]));assert.equal(freezeMotion().read(seated,7000,0,2).valid,false,'crossed seat identity is not rewarded');
console.log('Freeze motion: fresh capture, duplicate observations, framing, gap rebase, jitter, translation and tracker-rate variation pass.');
const upper=freezeMotion();const noFeet=pose();noFeet[27][2]=noFeet[28][2]=0;
const framed=upper.read(sample(8000,noFeet),8000);assert.equal(framed.present,true,'visible torso is not full camera loss');assert.equal(framed.danceValid,true,'visible hands may dance while a foot is briefly out of frame');assert.equal(framed.valid,false,'unseen feet cannot count as a full clean freeze');
noFeet[15][0]+=.1;assert.ok(upper.read(sample(8050,noFeet),8050).speed>0,'visible movement still powers lights during partial tracking');
const malformed=freezeMotion();malformed.read(sample(9000),9000);const nan=pose();nan[15][0]=NaN;
assert.ok(Number.isFinite(malformed.read(sample(9050,nan),9050).speed),'an invalid limb cannot poison party energy');
assert.ok(Number.isFinite(malformed.read(sample(9100),9100).speed),'fresh observations recover after a malformed limb');
