import assert from 'node:assert/strict';
import { liveWristTarget,liveRacketAxis,solveLimb,moveAthlete,type Point3 } from './tennis-kinematics.ts';
import {createTennisController,newTennisState,type PlayerSwingInput} from './tennis-rules.ts';
const dist=(a:Point3,b:Point3)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
let count=0;
// Both hands can truly cross the torso, and arm segments retain their lengths.
for(const sign of [-1,1]) for(const hx of [-1.25,-.6,0,.6,1.25]) for(const hy of [-1,.1,1]) {
 const origin={x:.28*sign,y:1.58,z:9.8};
 const target=liveWristTarget({x:0,y:0,z:9.8},hx,hy,-1);
 const s=solveLimb(origin,target,.39,.38,{x:sign*.3,y:-1,z:.2});
 assert.ok(Math.abs(dist(origin,s.elbow)-.39)<.001);
 assert.ok(Math.abs(dist(s.elbow,s.end)-.38)<.001);
 assert.ok(Number.isFinite(s.end.x+s.end.y+s.end.z));
 if(Math.abs(hx)>1){assert.equal(Math.sign(s.end.x),Math.sign(hx),'fore/backhand crosses centre for either handedness');}
 const shaft=liveRacketAxis(hx,hy,-1);assert.ok(Math.abs(Math.hypot(shaft.x,shaft.y,shaft.z)-1)<1e-6);
 if(hx)assert.equal(Math.sign(shaft.x),Math.sign(hx));count++;
}
// No flip/pop at x=0; hand/shaft moves monotonically across centre.
for(let x=-1.2;x<1.2;x+=.05){assert.ok(dist(liveRacketAxis(x,.2,-1),liveRacketAxis(x+.05,.2,-1))<.16);count++;}
for(const hz of [30,60,120]){
 let state={x:0,z:0,vx:0,vz:0};let prev=state;
 for(let i=0;i<hz;i++){
   state=moveAthlete(state,3,2,1/hz,6,26);
   assert.ok(Math.hypot(state.vx,state.vz)<=6.01);
   assert.ok(Math.hypot(state.vx-prev.vx,state.vz-prev.vz)<=26/hz+.05);
   assert.ok(Math.hypot(state.x-prev.x,state.z-prev.z)<=6.01/hz);
   prev=state;
 }
 assert.ok(Math.hypot(state.x-3,state.z-2)<.2);
 // Same body position, opposite racket hands; no whole-body movement attached to wrist.
 const create=()=>{
   const s=newTennisState({surface:'grass',pace:'club',hand:'right',format:'quick',teamMode:'singles'});
   const c=createTennisController(s);
   s.phase='toBounce';s.serveInFlight='opponent';s.ball={x:1,y:2,z:-3,vx:.2,vy:1,vz:10,spinX:0,spinY:0,bouncesNear:0,bouncesFar:0,netHit:false};
   s.targetX=2;s.targetZ=5;return {s,c};
 };
 const a=create(),b=create();
 const input=(hx:number):PlayerSwingInput=>({slot:0,hand:'right',x:0,hx,hy:.1,vx:0,vy:0,speed:0,jumping:false,tossUp:false,aimBias:0,on:true});
 for(let i=0;i<Math.floor(hz*.4);i++){a.c.step(a.s,1/hz,[input(-1)]);b.c.step(b.s,1/hz,[input(1)]);}
 assert.equal(a.s.nearPlayers[0].x,b.s.nearPlayers[0].x);assert.equal(a.s.nearPlayers[0].z,b.s.nearPlayers[0].z);
 assert.deepEqual(a.s.receiveMark,b.s.receiveMark);count+=2;
}
console.log(`PASS ${count} kinematic/footwork cases: both hands, continuous shaft, preserved limb length, bounded acceleration, stable receiving mark independent of swing.`);

// Opponent ace must not be celebrated by player; point side is explicit.
const ace=newTennisState({surface:'grass',pace:'club',hand:'right',format:'quick',teamMode:'singles'});
const aceCtrl=createTennisController(ace);ace.phase='toStrike';ace.legalLanding=true;ace.flightWasServe=true;
ace.ball={x:0,y:.165,z:8,vx:0,vy:-2,vz:1,spinX:0,spinY:0,bouncesNear:1,bouncesFar:0,netHit:false};
const aceEvent=aceCtrl.step(ace,1/60,[]);
assert.equal(aceEvent?.kind,'point');assert.equal(ace.lastPointWinner,'opponent');

// Body-led mode lets a deliberate body move outweigh interception assist.
const assisted=newTennisState({surface:'grass',pace:'club',hand:'right',format:'quick',teamMode:'singles'});
const bodyLed=newTennisState({surface:'grass',pace:'club',hand:'right',format:'quick',teamMode:'singles',footwork:'body-led'});
const ac=createTennisController(assisted),bc=createTennisController(bodyLed);
for(const s of [assisted,bodyLed]){s.phase='toBounce';s.ball={x:2,y:2,z:-5,vx:.1,vy:1,vz:8,spinX:0,spinY:0,bouncesNear:0,bouncesFar:0,netHit:false};s.targetX=2;s.targetZ=5;}
const steer:PlayerSwingInput={slot:0,hand:'right',x:-3,hx:.3,hy:0,vx:0,vy:0,speed:0,jumping:false,tossUp:false,aimBias:0,on:true};
for(let i=0;i<30;i++){ac.step(assisted,1/60,[steer]);bc.step(bodyLed,1/60,[steer]);}
assert.ok(bodyLed.nearPlayers[0].x<assisted.nearPlayers[0].x-1,'body-led respects body direction more strongly');
