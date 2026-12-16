import { Color, Entity } from 'playcanvas';
import { app, flat, instanced, node, shapes, type Scene } from './engine.ts';

const STAR_COLORS = ['#ffffff', '#38f9ff', '#a3ff12', '#ff2e93', '#fde047'];

export async function jackArena(scene: Scene) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  // Deep pitch-black arcade space void (Galaga / Galaxia cabinet feel) with subtle synth horizon rim.
  scene.sky('#03040e');
  scene.ambient('#a9c7ff', 0.72);

  // Subtle synthwave glow horizon band right beneath the fighters
  const horizon = node(scene.root, shapes.quad(26, 2.8), flat('#1e1b4b', { opacity: 0.42 }), [0, -4.1, -16]);
  horizon.name = 'jack-synth-horizon';
  const gridAccent = node(scene.root, shapes.box(26, 0.035, 0.01), flat('#38bdf8', { opacity: 0.36 }), [0, -2.75, -15.8]);
  gridAccent.name = 'jack-horizon-line';

  // Parallax twinkling multi-color arcade pixel starfield
  const STARS = 84;
  const stars = instanced(scene.root, shapes.box(1, 1, 1), STARS, 0.999);
  const starData = Array.from({ length: STARS }, (_, i) => {
    const layer = i % 3;
    const x = (Math.random() - 0.5) * 20;
    const y = (Math.random() - 0.5) * 11;
    const speed = layer === 0 ? 0.55 : layer === 1 ? 1.25 : 2.35;
    const size = layer === 0 ? 0.045 : layer === 1 ? 0.068 : 0.09;
    const phase = Math.random() * 6.28;
    const hex = STAR_COLORS[i % STAR_COLORS.length];
    stars.paint(i, hex);
    return { x, y, speed, size, phase, z: -15 - layer * 0.8 };
  });

  const key = scene.root.findByName('sun') as Entity | null;
  key?.setEulerAngles(36, -24, 0);
  if (key?.light) Object.assign(key.light, { color: new Color(1, 0.96, 0.9), intensity: 1.25 });
  const fill = new Entity('jack-orbit-fill');
  fill.addComponent('light', { type: 'directional', color: new Color(0.45, 0.82, 1), intensity: 0.55 });
  fill.setEulerAngles(18, -145, 0);
  scene.root.addChild(fill);

  const resize = () => {
    const c = app.graphicsDevice.canvas;
    const aspect = Math.max(0.5, c.clientWidth / Math.max(1, c.clientHeight));
    scene.camera.camera!.orthoHeight = Math.max(4.5, 8 / aspect);
  };
  resize();
  window.addEventListener('resize', resize);
  scene.cleanup(() => window.removeEventListener('resize', resize));

  if (disposed) return null;

  return {
    art: '/assets/moon/jacks/orbit-v1.png',
    name: 'Galaxia Neon Void',
    update(dt: number, t: number, warpBoost = 1, motion = true) {
      if (!motion) {
        starData.forEach((s, i) => {
          stars.place(i, s.x, s.y, s.z, s.size);
          stars.fade(i, 0.82);
        });
        stars.commit();
        return;
      }
      starData.forEach((s, i) => {
        s.y -= s.speed * warpBoost * dt;
        if (s.y < -5.6) {
          s.y = 5.6;
          s.x = (Math.random() - 0.5) * 20;
        }
        const streak = warpBoost > 1.3 ? 1 + (warpBoost - 1) * 0.6 : 1;
        const pulse = 0.5 + 0.5 * Math.sin(t * (2.5 + s.speed) + s.phase);
        stars.place(i, s.x, s.y, s.z, s.size * (0.7 + 0.4 * pulse) * (streak > 1 ? 1.15 : 1));
        stars.fade(i, 0.45 + 0.55 * pulse);
      });
      stars.commit();
    },
  };
}
