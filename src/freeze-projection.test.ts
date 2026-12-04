import assert from 'node:assert/strict';
import {freezePoint,freezeGlove} from './freeze-projection.ts';
for(const aspect of [4/3,16/9,9/16]){
 const left=freezePoint([.25,.5,1],aspect),right=freezePoint([.75,.5,1],aspect);assert.ok(left&&right);assert.ok(left.x<0&&right.x>0,'already mirrored coordinates are not flipped again');assert.equal(left.y,0);
 const top=freezePoint([.5,0,1],aspect);assert.ok(top&&top.y>0&&top.y<=4.5);assert.equal(freezePoint([.2,.2,0],aspect),null);
 const b=Array.from({length:33},()=>[.5,.5,1]);b[11]=[.4,.3,1];b[12]=[.6,.3,1];b[13]=[.3,.4,1];b[15]=[.2,.5,1];const glove=freezeGlove(b,aspect,0);assert.ok(glove&&glove.x<0&&glove.scale>0&&Number.isFinite(glove.angle));b[15][2]=0;assert.equal(freezeGlove(b,aspect,0),null);
}
console.log('Freeze projection: contain-fit, mirrored hands, aspect ratios, finite scale and lost-joint hiding pass.');
const {freezeHat}=await import('./freeze-projection.ts');
assert.ok(freezeHat,'a hat must use camera head coordinates, not a fixed screen overlay');
const head=Array.from({length:33},()=>[.5,.5,1]);head[0]=[.5,.2,1];head[11]=[.4,.35,1];head[12]=[.6,.35,1];
const hat=freezeHat(head,16/9);assert.ok(hat&&hat.y>freezePoint(head[0],16/9)!.y&&hat.scale>0);
head[0][2]=0;assert.equal(freezeHat(head,16/9),null,'an uncertain head cannot retain a floating hat');
