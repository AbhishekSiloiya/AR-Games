import assert from 'node:assert/strict';
import {
  TABLE,
  classifyShot,
  newTableTennis,
  paddleFromHand,
  stepTableTennis,
  sweepContact,
  type PaddleState,
} from './table-tennis-rules.ts';

// 1. 3D swept contact catches fast swings and rejects wide misses.
assert.notEqual(sweepContact({ x: 0, y: 0, z: -3 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 }, 0.9), null);
assert.notEqual(sweepContact({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 }, { x: -3, y: 0, z: -1 }, { x: 3, y: 0, z: -1 }, 0.9), null);
assert.equal(sweepContact({ x: 0, y: 2.5, z: -3 }, { x: 0, y: 2.5, z: 1 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 }, 0.9), null);

const idlePaddle = (x = 0, y = -1.0, z = TABLE.strikeZ): PaddleState => ({
  x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, speed: 0, on: true,
});

// 2. Stationary paddle never auto-returns a ball (anti-cheese).
{
  const state = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: false });
  let missReason = '';
  for (let frame = 0; frame < 360; frame++) {
    const atBall = paddleFromHand(
      { x: Math.max(-1, Math.min(1, state.ball.x / 2.8)), y: 0, vx: 0, vy: 0 },
      'right',
      idlePaddle(state.ball.x, state.ball.y),
      1 / 60,
    );
    const ev = stepTableTennis(state, 1 / 60, frame / 60, true, { ...atBall, px: atBall.x, py: atBall.y, vx: 0, vy: 0, speed: 0 });
    if (ev?.kind === 'miss') { missReason = ev.reason; break; }
  }
  assert.equal(state.hits, 0, 'parked stationary paddle must not return ball');
  assert.equal(missReason, 'SWING TO HIT', 'miss near stationary paddle explains why');
}

// 3. Deliberate swing during post-bounce strike window returns ball cleanly and classifies forehand/backhand per handedness.
for (const hand of ['right', 'left'] as const) {
  const s = newTableTennis({ stage: 1, hand, pace: 1, practice: false });
  let hitEvent: ReturnType<typeof stepTableTennis> = null;
  for (let frame = 0; frame < 360; frame++) {
    const dt = 1 / 60;
    const isStrike = s.phase === 'toStrike';
    const x = s.ball.x;
    const y = s.ball.y;
    const p: PaddleState = isStrike
      ? { x, y, z: TABLE.strikeZ, px: x - (hand === 'right' ? -0.18 : 0.18), py: y, pz: TABLE.strikeZ, vx: hand === 'right' ? -8 : 8, vy: 1, speed: 8.1, on: true }
      : idlePaddle(0, -1.0);
    const ev = stepTableTennis(s, dt, frame * dt, true, p);
    if (ev?.kind === 'hit' || ev?.kind === 'smash') { hitEvent = ev; break; }
  }
  assert.ok(hitEvent, `${hand}-handed deliberate swing must hit stage 1 forehand feed`);
  assert.equal(hitEvent.wing, 'forehand', `${hand}-handed stage 1 onboarding feed must register as forehand`);
  assert.equal(s.hits, 1);
  assert.equal(s.score, 0, 'credit waits for a legal first far-side bounce');
  assert.ok(s.pendingPoints >= 1);
  assert.equal(s.phase, 'toOpponent', 'hit ball flies back over the net');
  assert.ok(s.ballVel.z < 0);

  // One hit per incoming ball: staying inside strike path after hitting cannot double-score.
  const scoreBefore = s.score;
  const dup = stepTableTennis(s, 1 / 60, 4, true, { ...idlePaddle(s.ball.x, s.ball.y), speed: 9, vx: -9 });
  assert.equal(dup, null);
  assert.equal(s.score, scoreBefore);
}

// 4. Backhand detection flips cleanly for left vs right handedness.
{
  const rightState = newTableTennis({ stage: 2, hand: 'right', pace: 1, practice: false });
  rightState.phase = 'toStrike';
  rightState.ball = { x: -1.3, y: -0.9, z: TABLE.strikeZ };
  rightState.ballPrev = { x: -1.3, y: -0.95, z: TABLE.strikeZ - 0.15 };
  rightState.armed = true;
  rightState.ballTime = 0.22;
  rightState.ballDuration = 0.6;
  const evR = stepTableTennis(rightState, 1 / 60, 1, true, { x: -1.3, y: -0.9, z: TABLE.strikeZ, px: -1.45, py: -0.9, pz: TABLE.strikeZ, vx: 7, vy: 0.5, speed: 7.2, on: true });
  assert.ok(evR && (evR.kind === 'hit' || evR.kind === 'smash'));
  assert.equal(evR.wing, 'backhand');

  const leftState = newTableTennis({ stage: 2, hand: 'left', pace: 1, practice: false });
  leftState.phase = 'toStrike';
  leftState.ball = { x: 1.3, y: -0.9, z: TABLE.strikeZ };
  leftState.ballPrev = { x: 1.3, y: -0.95, z: TABLE.strikeZ - 0.15 };
  leftState.armed = true;
  leftState.ballTime = 0.22;
  leftState.ballDuration = 0.6;
  const evL = stepTableTennis(leftState, 1 / 60, 1, true, { x: 1.3, y: -0.9, z: TABLE.strikeZ, px: 1.45, py: -0.9, pz: TABLE.strikeZ, vx: -7, vy: 0.5, speed: 7.2, on: true });
  assert.ok(evL && (evL.kind === 'hit' || evL.kind === 'smash'));
  assert.equal(evL.wing, 'backhand');
}

// 5. Practice tracks practiceHits without awarding match score.
{
  const prac = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: true });
  prac.phase = 'toStrike';
  prac.ball = { x: 1.0, y: -0.9, z: TABLE.strikeZ };
  prac.ballPrev = { x: 1.0, y: -0.95, z: TABLE.strikeZ - 0.12 };
  prac.armed = true;
  prac.ballTime = 0.2;
  prac.ballDuration = 0.6;
  const ev = stepTableTennis(prac, 1 / 60, 1, true, { x: 1.0, y: -0.9, z: TABLE.strikeZ, px: 1.15, py: -0.9, pz: TABLE.strikeZ, vx: -7, vy: 0, speed: 7, on: true });
  assert.ok(ev && (ev.kind === 'hit' || ev.kind === 'smash'));
  assert.equal(prac.score, 0, 'practice hits never award real match score');
  assert.equal(prac.practiceHits, 0, 'warm-up counts legal landings, not just contact');
}

// 6. Early swing before bounce produces clear feedback without freezing rally flow.
{
  const early = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: false });
  early.phase = 'toBounce';
  early.ballFrom = { x: 0.4, y: -0.95, z: TABLE.farZ };
  early.ballTo = { x: 1.0, y: TABLE.topY + TABLE.ballRadius, z: -2.5 };
  early.ballDuration = 0.85;
  early.ballTime = 0.62;
  early.armed = true;
  const ev = stepTableTennis(early, 1 / 60, 1, true, { x: 1.0, y: -0.8, z: TABLE.strikeZ, px: 1.2, py: -0.8, pz: TABLE.strikeZ, vx: -12, vy: 0, speed: 12, on: true });
  assert.equal(ev?.kind, 'early-cue');
  assert.equal(early.phase, 'toBounce', 'early swing hint does not abort incoming ball');
}

// 7. Actual outgoing flight must land legally; only then can it win a point.
function outgoing(payload: Partial<NonNullable<ReturnType<typeof newTableTennis>['ballistic']>> = {}, bounced = false) {
  const s = newTableTennis({ stage: 1, hand: 'right', matchMode: 'set', targetPoints: 5 });
  s.phase = 'toOpponent';
  s.opponentX = -2.2;
  s.targetX = 2.1;
  s.opponentTargetX = -2.2;
  const b = { x: 2.1, y: TABLE.topY + TABLE.ballRadius + 0.05, z: TABLE.farZ + 0.65, vx: 0, vy: -4, vz: -5, spinX: 0, spinY: 0, bouncesNear: 0, bouncesFar: bounced ? 1 : 0, netHit: false, ...payload };
  s.ballistic = b;
  s.ball = { x: b.x, y: b.y, z: b.z };
  s.ballPrev = { ...s.ball };
  s.opponentBounced = bounced;
  s.ballDuration = 0.55;
  s.pendingPoints = bounced ? 0 : 2;
  return s;
}
function resolveOutgoing(s: ReturnType<typeof outgoing>, hz = 60) {
  const events = [];
  for (let i = 0; i < 240 && s.phase === 'toOpponent'; i++) {
    const event = stepTableTennis(s, 1 / hz, 5 + i / hz, true, idlePaddle());
    if (event) events.push(event);
  }
  return events;
}
for (const hz of [30, 60, 120]) {
  const winner = outgoing();
  const events = resolveOutgoing(winner, hz);
  assert.equal(events[0]?.kind, 'opponent-bounce', 'actual legal landing must precede winner');
  assert.equal(events.at(-1)?.kind, 'ace');
  assert.equal(winner.playerPoints, 1);
  assert.equal(winner.score, 5);
  assert.equal(winner.opponentPoints, 0);

  const out = outgoing({x: TABLE.halfW + 0.8, y: -0.5, z: TABLE.farZ + 0.05, vz: -9, vy: 0});
  const fault = resolveOutgoing(out, hz);
  assert.equal(fault.at(-1)?.kind, 'miss', 'outgoing ball past far line without legal bounce is a fault');
  assert.equal(out.aces, 0); assert.equal(out.score, 0);
  assert.equal(out.playerPoints, 0); assert.equal(out.opponentPoints, 1);
  assert.equal(out.pendingPoints, 0);
  stepTableTennis(out, 1 / hz, 8, true, idlePaddle());
  assert.equal(out.opponentPoints, 1, 'one fault cannot score twice');

  // Regression (PR #21 Codex P2): ball crossing far line airborne and bouncing inside the 0.18 edge allowance
  // must resolve identically as OUT at 30, 60 and 120 Hz.
  const edgeOut = outgoing({ x: 0.4, y: TABLE.topY + TABLE.ballRadius + 0.04, z: TABLE.farZ + 0.02, vy: -3.2, vz: -8 });
  const edgeEvents = resolveOutgoing(edgeOut, hz);
  assert.equal(edgeEvents.at(-1)?.kind, 'miss', `airborne far-line crossing before edge bounce must be OUT at ${hz}Hz`);
  assert.equal(edgeOut.score, 0);
  assert.equal(edgeOut.opponentPoints, 1);

  // Legal bounce just inside the far line (then crossing past it) stays legal at 30, 60 and 120 Hz.
  const edgeIn = outgoing({ x: 0.4, y: TABLE.topY + TABLE.ballRadius + 0.015, z: TABLE.farZ + 0.14, vy: -3.5, vz: -7 });
  const inEvents = resolveOutgoing(edgeIn, hz);
  assert.equal(inEvents[0]?.kind, 'opponent-bounce', `legal bounce before far line must credit bounce at ${hz}Hz`);
}
{
  const wrongSide=outgoing({x:0,y:TABLE.topY+TABLE.ballRadius+.02,z:TABLE.netZ+1,vz:-1,vy:-4});
  assert.equal(resolveOutgoing(wrongSide).at(-1)?.kind,'miss');
  assert.equal(wrongSide.score,0);
  const badServe=outgoing(); badServe.nearBounceX=0;badServe.nearBounceZ=-2;
  assert.equal(resolveOutgoing(badServe).at(-1)?.kind,'miss');assert.equal(badServe.score,0);
  const missing=outgoing(); missing.ballistic=null;
  assert.equal(resolveOutgoing(missing).at(-1)?.kind,'miss');
  const returned=outgoing({x:0,z:TABLE.farZ+.04,y:-1.0,vz:-5,vy:2},true);
  returned.opponentX=returned.opponentTargetX=0;
  const events=resolveOutgoing(returned);
  assert.equal(events.at(-1)?.kind,'serve');
  assert.deepEqual(returned.ball,returned.ballFrom,'rival return originates at actual contact');
  assert.ok(Math.abs(returned.ball.z-TABLE.farZ)<.1);
}
assert.ok(TABLE.hitRadius < .65,'collision envelope stays near visible blade plus ball');
assert.equal(sweepContact({x:0,y:.85,z:0},{x:0,y:.85,z:0},{x:-.3,y:0,z:0},{x:.3,y:0,z:0},TABLE.hitRadius),null,'old invisible radius no longer returns an obvious miss');
assert.notEqual(sweepContact({x:0,y:.45,z:0},{x:0,y:.45,z:0},{x:-.3,y:0,z:0},{x:.3,y:0,z:0},TABLE.hitRadius),null,'visible edge contact is accepted');
const relocked=paddleFromHand({x:.9,y:.2,vx:12,vy:5},'right',{...idlePaddle(-2),on:false},1/60);
assert.equal(relocked.speed,0);assert.equal(relocked.px,relocked.x);assert.equal(relocked.py,relocked.y);

// 8. Smooth slew-rate z extension push + topspin vs slice shot classification and flight shaping.
{
  const restPaddle = paddleFromHand({ x: 0.2, y: 0, vx: 0, vy: 0, extension: 0 }, 'right', idlePaddle(0.2 * 3.45, -0.52), 1 / 60);
  const startPush = paddleFromHand({ x: 0.2, y: 0, vx: 0.8, vy: 1.8, extension: 0.9 }, 'right', restPaddle, 1 / 60);
  assert.ok(Math.abs(startPush.z - restPaddle.z) <= 0.12, `slew limit prevents single-frame z snap (${startPush.z - restPaddle.z})`);
  let settled = startPush;
  for (let i = 0; i < 20; i++) {
    settled = paddleFromHand({ x: 0.2, y: 0, vx: 0.8, vy: 1.8, extension: 0.9 }, 'right', settled, 1 / 60);
  }
  assert.ok(settled.z < restPaddle.z - 0.35, `settled arm extension pushes paddle forward cleanly (rest=${restPaddle.z}, settled=${settled.z})`);

  assert.equal(classifyShot({ ...settled, x: 0.8, vx: -1, vy: 2.5, speed: 4 }, 'right', false, 0.5), 'topspin');
  assert.equal(classifyShot({ ...settled, x: 0.8, vx: -1, vy: -2.4, speed: 4 }, 'right', false, 0.5), 'slice');

  const topState = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: false });
  topState.phase = 'toStrike';
  topState.ball = { x: 1.0, y: -0.9, z: TABLE.strikeZ };
  topState.ballPrev = { x: 1.0, y: -0.95, z: TABLE.strikeZ - 0.15 };
  topState.armed = true;
  topState.ballTime = 0.22;
  topState.ballDuration = 0.6;
  const topEv = stepTableTennis(topState, 1 / 60, 1, true, { x: 1.0, y: -0.9, z: TABLE.strikeZ, px: 1.15, py: -1.0, pz: TABLE.strikeZ, vx: -4.2, vy: 3.1, speed: 5.2, on: true });
  assert.ok(topEv && topEv.kind === 'hit' && topEv.shot === 'topspin' && topEv.points >= 2);

  const sliceState = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: false });
  sliceState.phase = 'toStrike';
  sliceState.ball = { x: 1.0, y: -0.9, z: TABLE.strikeZ };
  sliceState.ballPrev = { x: 1.0, y: -0.95, z: TABLE.strikeZ - 0.15 };
  sliceState.armed = true;
  sliceState.ballTime = 0.22;
  sliceState.ballDuration = 0.6;
  const sliceEv = stepTableTennis(sliceState, 1 / 60, 1, true, { x: 1.0, y: -0.9, z: TABLE.strikeZ, px: 1.15, py: -0.8, pz: TABLE.strikeZ, vx: -4.2, vy: -3.0, speed: 5.1, on: true });
  assert.ok(sliceEv && sliceEv.kind === 'hit' && sliceEv.shot === 'slice' && sliceEv.points >= 2);
  assert.ok(sliceState.ballDuration > topState.ballDuration && sliceState.ballApex < topState.ballApex, 'slice floats slower & lower than topspin');
}

// 9. Two-handed live ball toss serve: right-handed holds/tosses with left hand, left-handed with right hand.
for (const hand of ['right', 'left'] as const) {
  const s = newTableTennis({ stage: 1, hand, pace: 1, practice: false, serve: 'toss' });
  const holdToss = { seen: true, worldX: hand === 'right' ? -0.9 : 0.9, worldY: -0.5, worldZ: -0.82, vy: 0, tossing: false };
  const evReady = stepTableTennis(s, 1 / 60, 0.1, true, idlePaddle(), holdToss);
  assert.equal(evReady?.kind, 'serve-ready');
  assert.equal(s.phase, 'tossHold');

  // Hold calmly for 0.3s, then lift off-hand briskly to toss ball into air.
  for (let i = 0; i < 20; i++) stepTableTennis(s, 1 / 60, 0.2 + i / 60, true, idlePaddle(), holdToss);
  assert.equal(s.phase, 'tossHold', 'ball waits calmly on off-hand until tossed');
  const throwEv = stepTableTennis(s, 1 / 60, 0.6, true, idlePaddle(), { ...holdToss, vy: 2.2, tossing: true });
  assert.equal(throwEv?.kind, 'toss');
  assert.equal(throwEv.auto, false);
  assert.equal(s.phase, 'tossFlight');

  // Stationary paddle does not auto-serve a tossed ball; missing returns gently to tossHold with zero misses.
  let missEvent = false;
  for (let i = 0; i < 100; i++) {
    const ev = stepTableTennis(s, 1 / 60, 0.7 + i / 60, true, idlePaddle(s.ball.x, s.ball.y), holdToss);
    if (ev?.kind === 'toss-miss') { missEvent = true; break; }
  }
  assert.equal(missEvent, true, 'letting tossed ball drop returns cleanly to tossHold without penalty');
  assert.equal(s.misses, 0);
  assert.equal(s.phase, 'tossHold');

  // Re-toss and strike with dominant paddle -> bounces once on near court, then crosses net to opponent court.
  for (let i = 0; i < 16; i++) stepTableTennis(s, 1 / 60, 2.5 + i / 60, true, idlePaddle(), holdToss);
  stepTableTennis(s, 1 / 60, 2.9, true, idlePaddle(), { ...holdToss, vy: 2.4, tossing: true });
  let serveHit = false;
  let nearBounceSeen = false;
  let oppBounceSeen = false;
  for (let i = 0; i < 120; i++) {
    const p: PaddleState = s.phase === 'tossFlight' && s.ballTime > 0.2
      ? { x: s.ball.x, y: s.ball.y, z: s.ball.z, px: s.ball.x + (hand === 'right' ? 0.16 : -0.16), py: s.ball.y, pz: s.ball.z, vx: hand === 'right' ? -7 : 7, vy: 1.4, speed: 7.2, on: true }
      : idlePaddle();
    const ev = stepTableTennis(s, 1 / 60, 3 + i / 60, true, p, holdToss);
    if (ev?.kind === 'serve-hit') serveHit = true;
    if (ev?.kind === 'bounce') nearBounceSeen = true;
    if (ev?.kind === 'opponent-bounce') { oppBounceSeen = true; break; }
  }
  assert.equal(serveHit, true, `${hand}-handed paddle strikes off-hand tossed serve`);
  assert.equal(nearBounceSeen, true, 'serve bounces on player half before clearing net');
  assert.equal(oppBounceSeen, true, 'serve crosses net onto opponent court');
  assert.ok(s.serves >= 1 && s.score >= 2);
}

// 10. Off-hand absent fallback auto-launches toss so single-hand players or clipped cameras never stall.
{
  const s = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: false, serve: 'toss' });
  const noOffHand = { seen: false, worldX: -0.9, worldY: -0.68, worldZ: -0.82, vy: 0, tossing: false };
  stepTableTennis(s, 1 / 60, 0.1, true, idlePaddle(), noOffHand);
  let autoTossed = false;
  for (let i = 0; i < 200; i++) {
    const ev = stepTableTennis(s, 1 / 60, 0.2 + i / 60, true, idlePaddle(), noOffHand);
    if (ev?.kind === 'toss' && ev.auto) { autoTossed = true; break; }
  }
  assert.equal(autoTossed, true, 'unseen off-hand safely triggers quick auto-toss after timeout');
}

// 11. 3-hit Power Charge + First-to-5 Set scoring and clean winner lock.
{
  const s = newTableTennis({ stage: 1, hand: 'right', pace: 1, practice: false, serve: 'feed', matchMode: 'set', targetPoints: 5 });
  assert.equal(s.powerCharge, 0);
  assert.equal(s.powerReady, false);

  let poweredSeen = false;
  for (let i = 0; i < 4; i++) {
    s.phase = 'toStrike';
    s.ball = { x: 1.0, y: -0.9, z: TABLE.strikeZ };
    s.ballPrev = { x: 1.0, y: -0.95, z: TABLE.strikeZ - 0.15 };
    s.armed = true;
    s.ballTime = 0.25;
    s.ballDuration = 0.6;
    const ev = stepTableTennis(s, 1 / 60, 1 + i, true, { x: 1.0, y: -0.9, z: TABLE.strikeZ, px: 1.25, py: -0.9, pz: TABLE.strikeZ, vx: -8, vy: 0.4, speed: 8.2, on: true });
    if (ev && 'powered' in ev && ev.powered) poweredSeen = true;
  }
  assert.equal(poweredSeen, true, '4th consecutive return unleashes Golden Power Shot after 3 hits');
  assert.equal(s.powerCharge, 0, 'power charge consumes cleanly on trigger');

  // Win 5 points using real legal landing trajectories.
  for (let p = 0; p < 5; p++) {
    const shot=outgoing();
    Object.assign(s, shot, { playerPoints:p, score:s.score, matchWinner:null, targetPoints:5 });
    resolveOutgoing(s);
    if (s.matchWinner) break;
  }
  assert.equal(s.playerPoints, 5);
  assert.equal(s.matchWinner, 'player', '5 points wins First-to-5 Set cleanly');
  // Once matchWinner is decided, further steps stop advancing state.
  const frozenScore = s.score;
  stepTableTennis(s, 1 / 60, 20, true, idlePaddle());
  assert.equal(s.score, frozenScore);
}

// 12. Stage 2+ downward low chop catches the net (net event + shudder), while Stage 1 stays forgiving.
{
  const lowBallSetup = (stage: number) => {
    const s = newTableTennis({ stage, hand: 'right', pace: 1, practice: false, serve: 'feed', matchMode: 'set', targetPoints: 5 });
    s.phase = 'toStrike';
    s.ballFrom = { x: 0.4, y: TABLE.topY + 0.14, z: -2.2 };
    s.ballTo = { x: 0.4, y: TABLE.topY + 0.28, z: TABLE.strikeZ };
    s.ballApex = 0;
    s.ball = { ...s.ballTo };
    s.ballPrev = { x: 0.4, y: TABLE.topY + 0.24, z: TABLE.strikeZ - 0.1 };
    s.armed = true;
    s.ballTime = 0.58;
    s.ballDuration = 0.6;
    const chopPaddle: PaddleState = {
      x: 0.4,
      y: TABLE.topY + 0.28,
      z: TABLE.strikeZ,
      px: 0.4,
      py: TABLE.topY + 0.36,
      pz: TABLE.strikeZ,
      vx: -6.2,
      vy: -1.35,
      speed: 6.4,
      on: true,
    };
    const hitEv = stepTableTennis(s, 1 / 60, 1, true, chopPaddle);
    assert.ok(hitEv?.kind === 'hit', 'chop connects at strike plane');
    let netEv: ReturnType<typeof stepTableTennis> = null;
    for (let i = 0; i < 60; i++) {
      const ev = stepTableTennis(s, 1 / 60, 1 + i / 60, true, idlePaddle());
      if (ev?.kind === 'net' || ev?.kind === 'miss') {
        netEv = ev;
        break;
      }
      if (ev?.kind === 'serve' || ev?.kind === 'ace') break;
    }
    return { s, netEv };
  };

  const strict = lowBallSetup(2);
  assert.ok(strict.netEv?.kind === 'net' || strict.netEv?.kind === 'miss', 'Stage 2 low chop must be a fault if it bounces on own side or hits net');
  assert.equal(strict.s.opponentPoints, 1);
  assert.equal(strict.s.score, 0);

  const forgiving = lowBallSetup(1);
  assert.equal(forgiving.netEv, null, 'Stage 1 keeps low returns forgiving over the net');
}

console.log('PASS table tennis rules: swept contact, anti-cheese stationary guard, handedness forehand/backhand, topspin/slice, smooth z reach, two-hand toss serve, fallback, 3-hit power shot, First-to-5 set, net fault, early hint, practice and Aces.');
