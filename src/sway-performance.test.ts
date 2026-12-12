import assert from 'node:assert/strict';
import {swayPose, afterbeatEarned} from './sway-performance.ts';
import type {FreezeEvent} from './freeze-rules.ts';

const frame = (phase:'countdown'|'dance'|'freeze'|'transition', elapsed:number, motion=true, earned=false) =>
  swayPose({phase,elapsed,danceTime:7,bpm:126,motion,earned,musicOn:true});
assert.notDeepEqual(frame('countdown',.2),frame('countdown',1.2));
for (let t=0;t<6;t+=.025) {
  const pose=frame('dance',t);
  assert.ok(pose.feet.every(foot=>foot[1]>=0));
  assert.ok(pose.feet.some(foot=>foot[1]===0),'each step keeps one supporting foot on the floor');
}
assert.deepEqual(frame('freeze',0),frame('dance',7),'first freeze frame continues the dance');
const held=frame('freeze',.3);
assert.deepEqual(held,frame('freeze',3),'hold does not wobble');
assert.equal(held.feet[0][1],0);
assert.ok(held.feet[1][1]>.2,'the visible freeze is on one foot');
assert.deepEqual(frame('dance',0,false),frame('dance',1,false),'reduced motion holds a steady pose');
assert.notDeepEqual(frame('transition',.23,true,true),frame('transition',.23));
const clean:FreezeEvent={id:'0:1:clean-freeze',kind:'clean-freeze',seat:1,cycle:0,amount:2};
assert.equal(afterbeatEarned([clean],['sway','kip']),false);
assert.equal(afterbeatEarned([clean],['kip','sway']),true);
assert.equal(afterbeatEarned([{...clean,kind:'dance-coin',amount:1}],['kip','sway']),false);
assert.equal(afterbeatEarned([{...clean,amount:0}],['kip','sway']),false);
console.log('PASS Sway grounded dance, continuous freeze, reduced motion and earned seat-specific Afterbeat');

