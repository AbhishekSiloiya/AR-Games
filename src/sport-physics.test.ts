import assert from 'node:assert/strict';
import {
  SPORT_PHYSICS,
  solveCourtLaunch,
  stepBallistics,
  stepGolfPutt,
  type BallisticState,
  type CourtBounds,
} from './sport-physics.ts';

const TT_COURT: CourtBounds = {
  surfaceY: -1.6,
  halfW: 2.85,
  nearZ: -0.85,
  farZ: -10.45,
  netZ: -5.65,
  netTopY: -1.06,
  checkNet: true,
};

// 1. Topspin dips faster than floating backspin slice from identical launch vector.
{
  const mk = (spinY: number): BallisticState => ({
    x: 0,
    y: -0.7,
    z: -0.8,
    vx: 0,
    vy: 2.6,
    vz: -12,
    spinY,
    spinX: 0,
    bouncesNear: 0,
    bouncesFar: 0,
    netHit: false,
  });
  const top = mk(3.4);
  const slice = mk(-3.0);
  for (let i = 0; i < 24; i++) {
    stepBallistics(top, 1 / 60, SPORT_PHYSICS.tabletennis, TT_COURT);
    stepBallistics(slice, 1 / 60, SPORT_PHYSICS.tabletennis, TT_COURT);
  }
  assert.ok(top.y < slice.y - 0.15, `expected topspin (${top.y.toFixed(3)}) to dip below slice (${slice.y.toFixed(3)})`);
}

// 2. Net intersection stops a flat low ball crossing netZ below netTopY.
{
  const lowShot: BallisticState = {
    x: 0.2,
    y: -1.3,
    z: -3.5,
    vx: 0,
    vy: 0.2,
    vz: -14,
    spinY: 0,
    spinX: 0,
    bouncesNear: 0,
    bouncesFar: 0,
    netHit: false,
  };
  let sawNetHit = false;
  for (let i = 0; i < 30; i++) {
    const res = stepBallistics(lowShot, 1 / 60, SPORT_PHYSICS.tabletennis, TT_COURT);
    if (res.hitNet) sawNetHit = true;
  }
  assert.ok(sawNetHit && lowShot.netHit, 'flat low ball below netTopY must catch the net');
  assert.ok(lowShot.z >= TT_COURT.netZ, 'ball caught in net stays on near side');
}

// 3. Badminton shuttlecock decelerates sharply compared to Tennis over identical launch.
{
  const launch = (z = -0.5): BallisticState => ({
    x: 0,
    y: 0,
    z,
    vx: 0,
    vy: 4.5,
    vz: -14,
    spinY: 0,
    spinX: 0,
    bouncesNear: 0,
    bouncesFar: 0,
    netHit: false,
  });
  const shuttle = launch();
  const tennis = launch();
  const openCourt: CourtBounds = { ...TT_COURT, checkNet: false, surfaceY: -5 };
  for (let i = 0; i < 35; i++) {
    stepBallistics(shuttle, 1 / 60, SPORT_PHYSICS.badminton, openCourt);
    stepBallistics(tennis, 1 / 60, SPORT_PHYSICS.tennis, openCourt);
  }
  assert.ok(
    Math.abs(shuttle.vz) < Math.abs(tennis.vz) * 0.5,
    `shuttle drag should slow vz sharply (shuttle=${shuttle.vz.toFixed(2)}, tennis=${tennis.vz.toFixed(2)})`,
  );
  assert.ok(shuttle.z > tennis.z + 1.5, 'shuttle drops noticeably shorter than tennis ball');
}

// 4. Golf putt decelerates with friction, rebounds cleanly off angled bumper walls, and captures in cup.
{
  const walls = [{ x1: -1, z1: -3, x2: 1, z2: -3 }];
  const cup = { x: 0, z: -1.8, radius: 0.2, maxCaptureSpeed: 2.8 };
  const bankBall = { x: 0, z: -1, vx: 0, vz: -4.2, stopped: false, inCup: false };
  let reversed = false;
  for (let i = 0; i < 180; i++) {
    stepGolfPutt(bankBall, 1 / 60, walls, cup);
    if (bankBall.vz > 0.5) reversed = true;
  }
  assert.ok(reversed, 'golf ball bounces cleanly off bumper wall');
  assert.ok(bankBall.stopped, 'golf ball rolls to a stop under turf friction');

  const slowPutt = { x: 0, z: -0.9, vx: 0, vz: -2.0, stopped: false, inCup: false };
  for (let i = 0; i < 120; i++) {
    stepGolfPutt(slowPutt, 1 / 60, [], cup);
  }
  assert.ok(slowPutt.inCup && slowPutt.x === cup.x && slowPutt.z === cup.z, 'well-paced putt captures in cup');
}

// 5. solveCourtLaunch clears net on normal returns/serves and catches downward chop fault when strict.
{
  const okReturn = solveCourtLaunch({
    from: { x: 0.4, y: -0.95, z: -0.75 },
    targetX: -0.8,
    targetZ: -8.6,
    farZ: -10.45,
    duration: 0.62,
    spinY: 3.0,
    spinX: 0.4,
    nearBounce: false,
    profile: SPORT_PHYSICS.tabletennis,
    court: TT_COURT,
    forgiveNet: false,
    paddleVy: 0.6,
  });
  let farBounced = false;
  let passed = false;
  for (let i = 0; i < 60; i++) {
    const step = stepBallistics(okReturn, 1 / 60, SPORT_PHYSICS.tabletennis, TT_COURT);
    if (step.bouncedFar) farBounced = true;
    if (step.passedFarLine) {
      passed = true;
      break;
    }
  }
  assert.ok(!okReturn.netHit && passed && farBounced, 'topspin return clears net, bounces on opponent side, and crosses baseline');

  const faultChop = solveCourtLaunch({
    from: { x: 0.2, y: -1.32, z: -0.75 },
    targetX: 0,
    targetZ: -8.2,
    farZ: -10.45,
    duration: 0.58,
    spinY: 0,
    spinX: 0,
    nearBounce: false,
    profile: SPORT_PHYSICS.tabletennis,
    court: TT_COURT,
    forgiveNet: false,
    paddleVy: -1.4,
  });
  let hitNet = false;
  for (let i = 0; i < 50; i++) {
    if (stepBallistics(faultChop, 1 / 60, SPORT_PHYSICS.tabletennis, TT_COURT).hitNet) {
      hitNet = true;
      break;
    }
  }
  assert.ok(hitNet, 'low downward chop without slice on strict stage triggers net fault');
}

console.log('PASS sport-physics: topspin dip, slice float, net collision, badminton drag, golf roll/wall/cup & solveCourtLaunch.');
