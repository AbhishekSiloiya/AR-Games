import assert from 'node:assert/strict';
import { COURT, DOUBLES_MIN_SEP, awardTennisPoint, createMatchScore, createTennisController, newTennisState,
  racketContact, racketContactRadius, solveTennisFlight, type TennisState, type PlayerSwingInput } from './tennis-rules.ts';
import { assignCastSlot, ensureUniqueLineup } from './tennis-cast.ts';
import { stepBallistics, type BallisticState } from '../../sport-physics.ts';
import { TENNIS_SURFACES, type TennisSurfaceId } from './tennis-surfaces.ts';
import type { TennisPace, TennisTeamMode } from './tennis-settings.ts';

const make = (surface:TennisSurfaceId='grass',pace:TennisPace='club',teamMode:TennisTeamMode='singles',format:'quick'|'practice'='quick') => {
  const s = newTennisState({surface,pace,hand:'right',format,teamMode});
  return {s,c:createTennisController(s)};
};
const ball = (x:number,y:number,z:number,vx=0,vy=0,vz=0):BallisticState =>
  ({x,y,z,vx,vy,vz,spinX:0,spinY:0,bouncesNear:0,bouncesFar:0,netHit:false});
const swing = (patch:Partial<PlayerSwingInput>={}):PlayerSwingInput =>
  ({slot:0,x:0,hx:0,hy:0,vx:2.5,vy:0.2,speed:2.6,jumping:false,tossUp:false,aimBias:0,on:true,...patch});
let cases=0;
for(const hz of [30,60,120]) {
  const dt=1/hz;
  const run=(s:TennisState,c:ReturnType<typeof createTennisController>,max=4) => {
    for(let i=0;i<hz*max;i++){const event=c.step(s,dt,[]); if(event?.kind==='point'||event?.kind==='fault') return event;}
    assert.fail('flight did not resolve');
  };
  // Airborne wide outgoing no longer becomes WINNER; opponent's out no longer becomes MISSED.
  for(const direction of [-1,1]) {
    const {s,c}=make(); s.phase=direction===-1?'toOpponent':'toBounce';
    s.ball=ball(5.5,2,direction*9.2,0,0,direction*18);
    const result=run(s,c);
    assert.equal(result.kind,'point');
    if(result.kind==='point') assert.equal(result.winner,direction===-1?'opponent':'player');
    assert.deepEqual(s.match.points,direction===-1?[0,1]:[1,0]); cases++;
    c.step(s,dt,[]);assert.deepEqual(s.match.points,direction===-1?[0,1]:[1,0]);
  }
  // Every pace and court checks singles sidelines, double bounce, plus service box.
  for(const surface of Object.keys(TENNIS_SURFACES) as TennisSurfaceId[]) for(const pace of ['chill','club','pro'] as const) {
    for(const [x,z] of [[1.55,-3],[-1.55,-7.28],[-4.7,-4]]) {
      const {s,c}=make(surface,pace); s.phase='toOpponent'; s.serveInFlight='player';s.flightWasServe=true;
      s.ball=ball(x,0.17,z,0,-2,0);
      let e=run(s,c); assert.equal(e.kind,'fault'); assert.equal(s.match.faults,1);assert.deepEqual(s.match.points,[0,0]);
      s.phase='toOpponent';s.serveInFlight='player';s.flightWasServe=true;s.ball=ball(x,0.17,z,0,-2,0);
      e=run(s,c);assert.equal(e.kind,'fault');assert.deepEqual(s.match.points,[0,1]);assert.equal(s.doubleFaults,1);cases++;
    }
    for(const side of ['deuce','ad'] as const) {
      const {s,c}=make(surface,pace); s.match.deuceSide=side;
      c.positionForServe(s);
      const evt=c.step(s,dt,[swing()]);assert.equal(evt?.kind,'hit');
      let landed=false;
      for(let i=0;i<4*hz;i++){
        const e=c.step(s,dt,[]);
        if(e?.kind==='bounce') {assert.equal(e.side,'opponent');assert.ok((side==='deuce'?e.x<0:e.x>0)&&Math.abs(e.z)<COURT.serviceBoxZ);landed=true;break;}
        assert.notEqual(e?.kind,'fault');
      }
      assert.ok(landed,'normal serve must land legally');cases++;
    }
    // Reverse-direction net. Both sides lose, even Chill.
    for(const direction of [-1,1]) {
      const {s,c}=make(surface,pace);s.phase=direction<0?'toOpponent':'toBounce';s.ball=ball(0,0.5,-direction*.1,0,0,direction*12);
      const e=run(s,c);
      assert.equal(e.kind,'point');if(e.kind==='point')assert.equal(e.winner,direction<0?'opponent':'player');cases++;
    }
    // A legal flight can land or be volleyed, but not be credited before landing if unreturned.
    for(const team of ['singles','solo-doubles'] as const) {
      const {s,c}=make(surface,pace,team);s.phase='toOpponent';
      s.ball=ball(4.8,0.165,-7,0,-2,-1); const e=c.step(s,dt,[]);
      assert.equal(e?.kind,team==='singles'?'point':'bounce');cases++;
    }
  }
  // Ghost contact: high, wide body proximity is no longer enough. Explicit measured head is authoritative.
  {
    const {s,c}=make(); s.phase='toStrike';s.legalLanding=true;s.ball=ball(3.8,4.5,9.8,0,0,1);
    assert.equal(c.step(s,dt,[swing({racket:{x:0,y:1.4,z:9.8}})]),null);assert.equal(s.rallyHits,0);cases++;
  }
  // Geometric volley before a normal bounce is legal; receiving a serve before its bounce is a fault-proof refusal.
  for(const service of [false,true]){
    const {s,c}=make();s.phase='toBounce';s.serveInFlight=service?'opponent':null;s.ball=ball(0,1.4,8.8,0,0,2);
    const e=c.step(s,dt,[swing({racket:{x:0,y:1.4,z:8.85}})]);
    assert.equal(e?.kind,service?undefined:'hit');cases++;
  }
  // P2 alone cannot take P1's serve or move P1. P2 serves only on own turn.
  {
    const {s,c}=make('grass','club','coop-doubles');
    const p1=s.nearPlayers[0].x;const p2=swing({slot:1,x:3.5,hand:'left'});
    assert.equal(c.step(s,dt,[p2]),null);assert.equal(s.nearPlayers[0].x,p1);
    s.match.serverSlot=1;c.positionForServe(s);
    assert.equal(c.step(s,dt,[p2])?.kind,'hit');cases++;
  }
  // No ball/spawn teleport on opponent return: intersecting actual racket head, not generic baseline.
  {
    const {s,c}=make();s.phase='toOpponent';s.legalLanding=true;s.ball=ball(2.2,1.05,-9.13,0,0,-3);
    const head={x:2.2,y:1.05,z:-9.17};
    const before={...s.ball};const e=c.step(s,dt,[],{far:[{current:head,previous:head}]});
    assert.equal(e?.kind,'hit');if(e?.kind==='hit')assert.equal(e.side,'opponent');
    assert.ok(Math.hypot(s.ball.x-before.x,s.ball.y-before.y,s.ball.z-before.z)<.2);cases++;
  }
  // Same arc solver and physical collision on both sides, across all surfaces.
  for(const surface of Object.keys(TENNIS_SURFACES) as TennisSurfaceId[]) for(const sign of [-1,1]){
    const b=solveTennisFlight({x:1.1,y:1.4,z:sign*8},-1.4,-sign*7,1.3,1.2,.15,surface,'singles');
    let landed=false;
    for(let n=0;n<hz*4;n++){
      const e=stepBallistics(b,dt,TENNIS_SURFACES[surface].physics,{surfaceY:0,halfW:4.1,nearZ:10.6,farZ:-10.6,netZ:0,netTopY:.96,checkNet:true,fullCourtGround:true});
      assert.equal(e.hitNet,false);if(e.landing){assert.ok(Math.abs(e.landing.x+1.4)<.12);assert.ok(Math.abs(e.landing.z+sign*7)<.28);landed=true;break;}
    }assert.ok(landed);cases++;
  }
}
assert.equal(racketContact({x:0,y:1,z:0},{x:0,y:1,z:0},{x:-0.5,y:1,z:0},{x:.5,y:1,z:0},'pro'),true);
assert.equal(racketContact({x:0,y:1,z:0},{x:0,y:1,z:0},{x:-3,y:1,z:0},{x:3,y:1,z:0},'pro'),false,'rebase cannot sweep across room');
assert.equal(racketContact({x:0,y:4,z:0},{x:0,y:4,z:0},{x:0,y:1,z:0},{x:.5,y:1,z:0},'chill'),false);
for (const [pace, expected] of [['chill', 0.915], ['club', 0.755], ['pro', 0.555]] as const) {
  assert.ok(Math.abs(racketContactRadius(pace) - expected) < 1e-6, `${pace} contact radius`);
  assert.equal(racketContact({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, { x: expected - 0.01, y: 1, z: 0 }, { x: expected - 0.01, y: 1, z: 0 }, pace), true);
  assert.equal(racketContact({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, { x: expected + 0.01, y: 1, z: 0 }, { x: expected + 0.01, y: 1, z: 0 }, pace), false);
}
const quick=createMatchScore('rally');
for(let i=0;i<6;i++){awardTennisPoint(quick,'player');awardTennisPoint(quick,'opponent');}
assert.equal(awardTennisPoint(quick,'player').matchWon,false);
assert.equal(awardTennisPoint(quick,'player').matchWon,true);
assert.deepEqual(quick.points,[8,6]);

// Doubles cast uniqueness & clean slot swapping (no duplicate Leo vs Leo or player on both teams).
{
  const repaired = ensureUniqueLineup({ hero: 'leo', partner: 'leo', rival: 'leo', rival2: 'kai' });
  assert.equal(new Set(Object.values(repaired)).size, 4, 'repair guarantees 4 unique players');
  const swapped = assignCastSlot({ hero: 'leo', partner: 'maya', rival: 'kai', rival2: 'zoe' }, 'partner', 'kai');
  assert.deepEqual(swapped, { hero: 'leo', partner: 'kai', rival: 'maya', rival2: 'zoe' });
  assert.equal(new Set(Object.values(swapped)).size, 4);
}

// Singles center-line hysteresis: tiny sway around ball X must NOT snap stanceX or flip forehand/backhand.
{
  const { s, c } = make('grass', 'club', 'singles');
  s.phase = 'toBounce';
  s.targetX = 0;
  s.targetZ = 6;
  s.ball = ball(0, 2, -2, 0, 1, 8);
  c.step(s, 1 / 60, [swing({ slot: 0, x: -0.02, speed: 0 })]);
  const firstWing = s.receiveWing;
  c.step(s, 1 / 60, [swing({ slot: 0, x: 0.03, speed: 0 })]);
  assert.equal(s.receiveWing, firstWing, 'small center sway must not flip receiveWing');
}

// Coop doubles: P1 (left) and P2 (right) own distinct lanes and never collapse onto the same spot.
{
  const { s, c } = make('grass', 'chill', 'coop-doubles');
  s.phase = 'toBounce';
  s.targetX = -1.8;
  s.targetZ = 6.2;
  s.ball = ball(-1.5, 2.0, -2, -0.4, 1, 8);
  for (let i = 0; i < 90; i++) {
    c.step(s, 1 / 60, [
      swing({ slot: 0, x: 0, speed: 0 }),
      swing({ slot: 1, x: 0, hand: 'right', speed: 0 }),
    ]);
    assert.ok(
      Math.abs(s.nearPlayers[1].x - s.nearPlayers[0].x) >= DOUBLES_MIN_SEP - 0.02,
      `coop teammates overlapped: ${s.nearPlayers[0].x.toFixed(2)} vs ${s.nearPlayers[1].x.toFixed(2)}`,
    );
  }
  assert.equal(s.activeReceiverSlot, 0, 'ball on left half belongs to P1');
  assert.ok(s.nearPlayers[0].x < 0 && s.nearPlayers[1].x > 0.3, 'coop teammates stay on left/right halves');
}

// Solo doubles: AI partner stays at the net opposite the human (never retreats to baseline spot), and rivals stay separated.
{
  const { s, c } = make('clay', 'club', 'solo-doubles');
  s.phase = 'toBounce';
  s.targetX = 1.6;
  s.targetZ = 8.4;
  s.ball = ball(1.0, 2.0, -2, 0.5, 1, 9);
  for (let i = 0; i < 90; i++) {
    c.step(s, 1 / 60, [swing({ slot: 0, x: 1.5, speed: 0 })]);
    assert.ok(s.nearPlayers[1].z <= 5.0, `AI partner retreated into baseline: z=${s.nearPlayers[1].z.toFixed(2)}`);
    assert.ok(
      Math.abs(s.nearPlayers[1].x - s.nearPlayers[0].x) >= DOUBLES_MIN_SEP - 0.02,
      `solo doubles pair overlapped: ${s.nearPlayers[0].x.toFixed(2)} vs ${s.nearPlayers[1].x.toFixed(2)}`,
    );
  }
  s.phase = 'toOpponent';
  s.targetX = 2.2;
  s.targetZ = -7.0;
  s.ball = ball(1.4, 2.0, 2, 0.8, 1, -10);
  for (let i = 0; i < 90; i++) {
    c.step(s, 1 / 60, []);
    assert.ok(
      Math.abs(s.farPlayers[1].x - s.farPlayers[0].x) >= DOUBLES_MIN_SEP - 0.02,
      `far rival pair overlapped: ${s.farPlayers[0].x.toFixed(2)} vs ${s.farPlayers[1].x.toFixed(2)}`,
    );
  }
  assert.equal(s.activeRivalSlot, 1, 'outgoing ball to right belongs to rival 2');
}

console.log(`PASS ${cases} fair-play scenarios at 30/60/120Hz across surfaces/skill/modes, geometry, legal serves, fault/out, co-op slot, doubles separation and exact launch continuity.`);
