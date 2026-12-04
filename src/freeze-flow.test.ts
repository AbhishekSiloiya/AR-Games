import assert from 'node:assert/strict';
import {freezeRound,stepFreeze,pauseFreeze,type FreezeObservation,type FreezeRound} from './freeze-rules.ts';
const still:FreezeObservation={valid:true,moving:false,wobble:false},dance={...still,moving:true};
const advance=(s:FreezeRound,seconds:number,input:(s:FreezeRound)=>FreezeObservation[])=>{const events=[];for(let t=0;t<seconds-1e-8;t+=.01)events.push(...stepFreeze(s,Math.min(.01,seconds-t),input(s)));return events;};
const options={countdown:0,transition:.5,schedule:[[1,2]] as const};
for(const [wobbleSeconds,bonus]of [[0,2],[.30,1],[1,0]]){
 const s=freezeRound(1,options);advance(s,1,()=>[dance]);advance(s,.6,()=>[still]);advance(s,wobbleSeconds,()=>[{...still,wobble:true}]);advance(s,2-wobbleSeconds,()=>[still]);
 assert.equal(s.seats[0].coins,1+bonus,`${wobbleSeconds}s movement should earn a ${bonus}-coin freeze bonus`);
 assert.equal(s.seats[0].freezeCoins,bonus);assert.equal(s.seats[0].cleanHolds,bonus===2?1:0);
}
const pair=freezeRound(2,options);advance(pair,1,()=>[dance,{...dance,valid:false}]);
assert.equal(pair.phase,'freeze','one uncertain seat cannot stop the partner or the music clock');assert.deepEqual(pair.seats.map(s=>s.coins),[1,0]);
advance(pair,2.8,()=>[still,{...still,valid:false}]);assert.equal(pair.phase,'finished','absent samples cannot stall settlement forever');assert.deepEqual(pair.seats.map(s=>s.coins),[3,0]);
const interrupted=freezeRound(1,options);advance(interrupted,1,()=>[dance]);advance(interrupted,.9,()=>[{...still,wobble:true}]);const q=interrupted.seats[0].quality;
pauseFreeze(interrupted,true);advance(interrupted,3,()=>[dance]);pauseFreeze(interrupted,false);assert.equal(interrupted.seats[0].quality,q,'pause cannot restore a drained bonus');
assert.equal(interrupted.seats[0].coins,1,'restarting a hold cannot bank coins');
const upper=freezeRound(1,options);advance(upper,1,()=>[{...dance,valid:false,danceValid:true}]);assert.equal(upper.seats[0].coins,1,'visible dance can qualify without forcing feet back into frame');
console.log('PASS gradual2/1/0 bonuses, independent confidence loss, bounded settlement, pause fairness and upper-body dance.');
