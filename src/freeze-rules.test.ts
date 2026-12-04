import assert from 'node:assert/strict';
import {freezeRound,stepFreeze,pauseFreeze,freezeGlow,type FreezeObservation,type FreezeRound} from './freeze-rules.ts';
const still:FreezeObservation={valid:true,moving:false,wobble:false},dance={...still,moving:true};
function advance(s:FreezeRound,seconds:number,observations:FreezeObservation[]){const events=[];for(let t=0;t<seconds-1e-8;t+=.01)events.push(...stepFreeze(s,Math.min(.01,seconds-t),observations));return events;}
function until(s:FreezeRound,done:()=>boolean,observations:()=>FreezeObservation[]){const events=[];for(let i=0;i<30000&&!done();i++)events.push(...stepFreeze(s,.01,observations()));assert.ok(done(),'round reaches expected phase');return events;}
const short={countdown:0,transition:.1,schedule:Array.from({length:5},()=>[1,1] as const)};
for(const fraction of [.49,.5]){
 const s=freezeRound(1,short);advance(s,fraction,[dance]);advance(s,1-fraction,[still]);assert.equal(s.seats[0].coins,fraction===.5?1:0,'dance award uses a 50% duration threshold');
}
const full=freezeRound(2,short);const fullEvents=until(full,()=>full.phase==='finished',()=>full.seats.map(()=>full.phase==='dance'?dance:still));
assert.deepEqual(full.seats.map(s=>s.coins),[15,15]);assert.equal(freezeGlow(full),5);
assert.deepEqual(full.seats.map(s=>s.cleanHolds),[5,5]);assert.equal(fullEvents.filter(e=>e.kind==='ice-cold').length,2);
assert.equal(new Set(fullEvents.map(e=>e.id)).size,fullEvents.length,'event ids are unique');
assert.deepEqual(advance(full,5,[dance,dance]),[],'finished rounds never reward twice');
const mixed=freezeRound(2,short);
until(mixed,()=>mixed.cycle===2&&mixed.phase==='freeze',()=>[mixed.phase==='dance'?dance:still,mixed.phase==='dance'?dance:still]);
assert.deepEqual(mixed.seats.map(s=>s.coins),[7,7]);
advance(mixed,.6,[still,{...still,wobble:true}]);assert.equal(mixed.seats[1].wobbled,false,'settling grace forgives movement');
const wobbleEvents=advance(mixed,.1,[still,{...still,wobble:true}]);assert.equal(wobbleEvents.filter(e=>e.kind==='wobble').length,1);
until(mixed,()=>mixed.phase==='transition',()=>[still,still]);assert.deepEqual(mixed.seats.map(s=>s.coins),[9,8]);
assert.equal(freezeGlow(mixed),17/6,'partial group glow conserves personal coins');
until(mixed,()=>mixed.phase==='freeze',()=>[dance,dance]);assert.equal(mixed.seats[1].wobbled,false,'new stop starts fresh');
advance(mixed,.7,[still,{...still,wobble:true}]);pauseFreeze(mixed,true);const before=mixed.time;
advance(mixed,3,[dance,dance]);assert.equal(mixed.time,before,'pause never advances round');pauseFreeze(mixed,false);
assert.equal(mixed.elapsed,0,'interrupted freeze restarts its hold');assert.equal(mixed.seats[1].wobbled,true,'pause does not erase a wobble');
const invalid=freezeRound(1,short);advance(invalid,2,[{...dance,valid:false}]);assert.ok(Math.abs(invalid.time-2)<1e-8,'uncertain input cannot block the clock');assert.equal(invalid.seats[0].coins,0);
const invalidTime=invalid.time;stepFreeze(invalid,NaN,[dance]);stepFreeze(invalid,10,[dance]);assert.equal(invalid.time,invalidTime,'bad/large deltas cannot catch up or award');
const cleanWithoutDance=freezeRound(1,short);until(cleanWithoutDance,()=>cleanWithoutDance.phase==='transition',()=>[still]);assert.equal(cleanWithoutDance.seats[0].coins,2,'clean hold is independent of dance participation');
const crossing=freezeRound(1,short);advance(crossing,1,[dance]);advance(crossing,.59,[still]);stepFreeze(crossing,.03,[{...still,wobble:true,observedAt:crossing.time+.03}]);assert.equal(crossing.seats[0].wobbled,true,'a fresh observation crossing the grace edge is judged by capture time');
const beforeGrace=freezeRound(1,short);advance(beforeGrace,1,[dance]);advance(beforeGrace,.63,[still]);stepFreeze(beforeGrace,.01,[{...still,wobble:true,observedAt:1.59}]);assert.equal(beforeGrace.seats[0].wobbled,false,'pre-grace motion received after grace is forgiven');
const delayed=freezeRound(1,short);advance(delayed,1,[dance]);advance(delayed,.80,[still]);advance(delayed,.19,[{...still,fresh:false}]);stepFreeze(delayed,.02,[{...still,observedAt:1.80,fresh:false}]);assert.equal(delayed.seats[0].coins,1,'bonus remains pending until input covers the freeze end');
stepFreeze(delayed,.01,[{...still,wobble:true,observedAt:1.999,sampleSeconds:.199}]);stepFreeze(delayed,.02,[{...still,observedAt:2.02}]);assert.equal(delayed.seats[0].coins,1,'late pre-end wobble is adjudicated before banking');
console.log('Freeze rules: five cycles, threshold, personal coins, independent wobble, grace, pause, caps and once-only stickers pass.');
