import assert from 'node:assert/strict';
import {jackInput} from './jack-input.ts';
const rig=Array.from({length:33},()=>[0,0,1]);rig[11]=[-.5,0,1];rig[12]=[.5,0,1];rig[15]=[-.5,-.8,1];rig[16]=[.5,-.8,1];
const c=jackInput();let t=0;const sample=(rapid=false,fresh=true)=>c.sample(rig,t+=1/60,fresh,rapid);
sample();rig[15][1]=0;assert.equal(sample().length,1,'first observed raise fires immediately, no aim dwell');for(let i=0;i<60;i++)assert.equal(sample().length,0,'normal held hand cannot repeat');
for(let i=0;i<6;i++){rig[15][1]=-.8;sample();rig[15][1]=0;assert.equal(sample().length,1,'quick separate raises each fire once');}
rig[16][1]=0;assert.equal(sample().length,1,'hands fire independently');let powered=0;for(let i=0;i<60;i++)powered+=sample(true).length;assert.ok(powered>=12&&powered<=18,'earned rapid power repeats held observed hands at a bounded rate');for(let i=0;i<30;i++)assert.equal(sample(false).length,0,'expiration stops held-hand fire immediately');
sample(true,false);for(let i=0;i<20;i++)assert.equal(sample(true).length,0,'reacquired raised hands must lower, even while boosted');rig[15][1]=-.8;sample(true);rig[15][1]=0;assert.equal(sample(true).length,1);c.reset();assert.equal(sample(true).length,0,'pause discards the old raised-hand latch');
rig[15][1]=-.8;sample();rig[15][1]=0;rig[15][2]=0;assert.equal(sample().length,0);rig[15][2]=1;assert.equal(sample().length,0,'hidden hands require a new real raise');
for(const fps of [15,30,60,120]){const g=jackInput(),r=rig.map(j=>[...j]);r[15][1]=-.8;g.sample(r,0,true);r[15][1]=0;assert.equal(g.sample(r,1/fps,true).filter(s=>s.hand===0).length,1,`immediate at${fps}fps`);}
// Desk-comfortable chest dip + lateral sweep-fire + high-lock continuous fire
{const g=jackInput(),r=rig.map(j=>[...j]);let gt=0;r[15]=[-.5,-.16,1];g.sample(r,gt+=1/60,true);r[15]=[-.5,-.06,1];assert.equal(g.sample(r,gt+=1/60,true).length,1,'-0.16 dip to -0.06 raise fires reliably');for(let i=0;i<12;i++)g.sample(r,gt+=1/60,true);r[15]=[.1,-.06,1];assert.equal(g.sample(r,gt+=1/60,true).length,1,'lateral sweep while raised fires seamlessly');r[15]=[-.5,.32,1];let high=0;for(let i=0;i<60;i++)high+=g.sample(r,gt+=1/60,true).length;assert.ok(high>=2&&high<=4,'high-lock hold (y >= 0.28) fires steadily at bounded deliberate cadence');}
console.log('PASS immediate single shots per raise, sweep-fire, high-lock fire, rapid repeated gestures, pickup-only held fire, bounded cadence and stale/pause/visibility guards');
