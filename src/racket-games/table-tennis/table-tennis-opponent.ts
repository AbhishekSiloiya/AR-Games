import { Quat } from 'playcanvas';
import { flat, lit, node, shapes, tint, type Scene } from '../../engine.ts';
import { TABLE, type TableTennisState } from './table-tennis-rules.ts';
import { tableTennisStage } from './table-tennis-stages.ts';

/** Floating championship opponent racket on the far court with readable wind-up tells, swing snap & Ace spin reaction. */
export async function tableTennisOpponent(scene: Scene, stage = 1) {
  const spec = tableTennisStage(stage);
  const root = node(scene.root);
  root.name = 'table-tennis-opponent';
  const zBase = TABLE.farZ - 0.55;
  root.setLocalPosition(0, TABLE.topY + 0.78, zBase);

  const racketPivot = node(root);
  racketPivot.name = 'table-tennis-opponent-paddle';

  const blade = node(racketPivot, shapes.cylinder(0.46, 0.056, 28), lit('#e6bd88', { fog: false }));
  blade.setLocalEulerAngles(90, 0, 0);
  const edge = node(racketPivot, shapes.cylinder(0.468, 0.038, 28), flat('#ffffff', { fog: false }));
  edge.setLocalEulerAngles(90, 0, 0);
  const frontMat = lit(spec.rivalColor, { fog: false });
  const backMat = lit(spec.rivalBack, { fog: false });
  const front = node(racketPivot, shapes.cylinder(0.435, 0.018, 28), frontMat, [0, 0, 0.03]);
  front.setLocalEulerAngles(90, 0, 0);
  const back = node(racketPivot, shapes.cylinder(0.435, 0.018, 28), backMat, [0, 0, -0.03]);
  back.setLocalEulerAngles(90, 0, 0);
  const handle = node(racketPivot, shapes.box(0.12, 0.46, 0.08), lit('#b87c4b', { fog: false }), [0, -0.52, 0]);
  node(handle, shapes.box(0.13, 0.14, 0.088), lit('#191243', { fog: false }), [0, -0.08, 0]);

  // Glowing table-level hover ring + ground contact shadow so depth position on far court reads cleanly.
  const baseHalo = node(scene.root, shapes.ring(0.28, 0.37, 32), flat(spec.rivalColor, { opacity: 0.75, fog: false }));
  baseHalo.setLocalEulerAngles(-90, 0, 0);
  baseHalo.setLocalPosition(0, TABLE.topY + 0.014, TABLE.farZ - 0.15);

  const floorShadow = node(scene.root, shapes.circle(0.62, 24), flat('#0b1630', { opacity: 0.25, fog: false }), [0, -3.344, zBase]);
  floorShadow.setLocalEulerAngles(-90, 0, 0);

  const qCur = new Quat();
  const qTarget = new Quat();
  qCur.setFromEulerAngles(10, 0, 0);
  let wasInit = false;
  let lastHaloHex = '';

  return {
    root,
    update(s: TableTennisState, t: number, motion: boolean, dt = 1 / 60) {
      const swing = s.opponentSwing;
      const wind = s.phase === 'windup' ? Math.min(1, s.age / 0.4) : 0;
      const stunned = s.phase === 'pointWon';
      const celebrate = s.phase === 'missed';

      const hoverY = motion ? Math.sin(t * 3.2) * 0.06 : 0;
      const pushZ = swing * 0.46 - wind * 0.36;
      const jumpY = celebrate ? Math.abs(Math.sin(s.age * 9)) * 0.35 : stunned ? -0.18 : 0;

      root.setLocalPosition(s.opponentX, TABLE.topY + 0.8 + hoverY + jumpY, zBase + pushZ);
      baseHalo.setLocalPosition(s.opponentX, TABLE.topY + 0.014, TABLE.farZ - 0.15);
      floorShadow.setLocalPosition(s.opponentX, -3.344, zBase + pushZ * 0.5);

      // Gold telegraph aura on high lobs so kids anticipate smash openings!
      const haloHex = s.lob && s.phase === 'windup' ? '#ffd23f' : spec.rivalColor;
      if (haloHex !== lastHaloHex) {
        lastHaloHex = haloHex;
        tint(baseHalo, haloHex);
      }

      // Clean quaternion orientation: lean forward on strike, cock sideways on windup, spin backwards when aced.
      const leanX = stunned ? -55 : 10 + swing * 28 - wind * 22;
      const yawY = stunned ? s.age * 360 : (s.ball.x - s.opponentX) * 14 - wind * 26 + swing * 18;
      const rollZ = stunned ? 30 : Math.max(-28, Math.min(28, -s.opponentX * 8 - wind * 18 + swing * 12));

      qTarget.setFromEulerAngles(leanX, yawY, rollZ);
      qCur.slerp(qCur, qTarget, wasInit ? 1 - Math.exp(-Math.max(0, dt) / 0.068) : 1);
      wasInit = true;
      racketPivot.setLocalRotation(qCur);
      const scale = stunned ? 0.88 : 1 + swing * 0.08;
      racketPivot.setLocalScale(scale, scale, scale);
    },
  };
}
