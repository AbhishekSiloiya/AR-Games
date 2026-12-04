import assert from 'node:assert/strict';
import {freezeRecovery} from './freeze-recovery.ts';
const r=freezeRecovery();r.start(1000);assert.equal(r.active,true);assert.equal(r.update(false,false,1200),false);
assert.equal(r.update(true,false,1500),false);assert.equal(r.countdown,0,'camera return has no mandatory countdown');
assert.equal(r.update(true,false,1860),true,'valid moving body can return without a stillness ritual');assert.equal(r.active,false);
r.start(2000);r.update(true,true,2100);r.update(false,false,2350);assert.equal(r.update(true,true,2450),false);assert.equal(r.update(true,false,2810),true,'missing framing resets the short reacquisition gate');
console.log('PASS compact body-loss recovery, valid moving return and framing-loss cancellation.');
