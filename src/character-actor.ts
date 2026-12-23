import {
  ADDRESS_REPEAT,
  Color,
  Quat,
  Texture,
  Vec2,
  Vec3,
  type AnimTrack,
  type Asset,
  type ContainerResource,
  type Entity,
  type MeshInstance,
  type StandardMaterial,
} from 'playcanvas';
import { app, flat, instantiate, node, own, shapes, type Scene } from './engine.ts';
import { castOf, resolveActiveCastId, resolvePlayableModelUrl, type CharacterProfile, type MoonCharacterId } from './character-registry.ts';
import { solveArm, type V3 } from './jab-kinematics.ts';

export type CastClipMode = 'idle' | 'selected_intro' | 'confirm' | 'run' | 'jump' | 'celebrate' | 'recover';

export type HandTarget = { x: number; y: number; z: number; active?: boolean };

export type CastActor = {
  profile: CharacterProfile;
  holder: Entity;
  model: Entity;
  clipNames: string[];
  setMode: (mode: CastClipMode) => void;
  update: (t: number, dt: number, targets?: HandTarget[], celebrate?: number, secondary?: boolean) => void;
  state: () => {
    id: string;
    mode: CastClipMode;
    head: string;
    leftArm: string;
    rightArm: string;
    feet: V3[];
    hasEarring: boolean;
  };
};

let woolAsset: Promise<Texture> | undefined;
const woolTexture = () =>
  (woolAsset ??= new Promise<Texture>((resolve, reject) =>
    app.assets.loadFromUrl('/assets/moon/jab/wool.webp', 'texture', (err, asset) =>
      err || !asset ? reject(err) : resolve(asset.resource as Texture),
    ),
  ));

const CLIP_ALIAS: Record<CastClipMode, string[]> = {
  idle: ['Idle', 'Ready'],
  selected_intro: ['SelectedIntro', 'PresentLeft', 'Celebrate'],
  confirm: ['Confirm', 'Celebrate', 'Ready'],
  run: ['Run', 'Ready'],
  jump: ['Jump', 'Celebrate'],
  celebrate: ['Celebrate'],
  recover: ['Recover', 'Ready'],
};

let fabricAsset: Texture | undefined;
function feltNormalTexture(): Texture {
  if (fabricAsset) return fabricAsset;
  const weave = document.createElement('canvas');
  weave.width = weave.height = 128;
  const ctx = weave.getContext('2d')!;
  const pixels = ctx.createImageData(128, 128);
  const hFn = (x: number, y: number) =>
    Math.sin((x * Math.PI) / 4 + Math.sin((y * Math.PI) / 8) * 1.7) * Math.cos((y * Math.PI) / 8) +
    Math.sin(((x + y) * Math.PI) / 2) * 0.22;
  for (let py = 0; py < 128; py++) {
    for (let px = 0; px < 128; px++) {
      const idx = (py * 128 + px) * 4;
      pixels.data[idx] = 128 + (hFn(px - 1, py) - hFn(px + 1, py)) * 28;
      pixels.data[idx + 1] = 128 + (hFn(px, py - 1) - hFn(px, py + 1)) * 28;
      pixels.data[idx + 2] = 245;
      pixels.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  // This texture is shared by every round on the same graphics device.
  const texture = new Texture(app.graphicsDevice, {
    name: 'moon-cast-felt-normal',
    mipmaps: true,
    addressU: ADDRESS_REPEAT,
    addressV: ADDRESS_REPEAT,
  });
  texture.setSource(weave);
  app.once('destroy', () => {
    texture.destroy();
    fabricAsset = undefined;
  });
  fabricAsset = texture;
  return texture;
}

export function styleCastMaterials(model: Entity, wool: Texture, castShadows = true) {
  const fabric = feltNormalTexture();
  for (const rc of model.findComponents('render') as unknown as {
    meshInstances: MeshInstance[];
    castShadows: boolean;
    receiveShadows: boolean;
  }[]) {
    rc.castShadows = castShadows;
    rc.receiveShadows = castShadows;
    for (const mi of rc.meshInstances) {
      const orig = mi.material as StandardMaterial;
      const m = own(orig.clone());
      const shiny = /eye|iris|pupil|catchlight/i.test(orig.name);
      const metallic = orig.metalness > 0.4 || /gold|clasp|hoop|metal/i.test(orig.name);
      m.useSkybox = false;
      if (metallic) {
        m.useMetalness = true;
        m.metalness = 0.78;
        m.gloss = 0.72;
      } else {
        m.useMetalness = false;
        m.useSheen = false;
        m.specular = new Color(shiny ? 0.25 : 0.025, shiny ? 0.25 : 0.025, shiny ? 0.25 : 0.025);
        m.gloss = shiny ? 0.65 : 0.08;
        if (!shiny) {
          wool.addressU = wool.addressV = ADDRESS_REPEAT;
          if (!m.diffuseMap) {
            m.diffuseMap = wool;
            m.diffuseMapTiling = new Vec2(2, 2);
          }
          m.normalMap = fabric;
          m.normalMapTiling = new Vec2(8, 8);
          m.bumpiness = 0.11;
        }
      }
      m.update();
      mi.material = m;
    }
  }
}

export async function loadCastMesh(
  id?: string,
  castShadows = true,
): Promise<{ id: MoonCharacterId; profile: CharacterProfile; model: Entity; asset: Asset }> {
  const resolvedId = resolveActiveCastId(id);
  const profile = castOf(resolvedId);
  const modelUrl = resolvePlayableModelUrl(resolvedId) ?? '/assets/moon/jab/rizzquake.glb';
  const [loaded, wool] = await Promise.all([instantiate(modelUrl), woolTexture()]);
  styleCastMaterials(loaded.entity, wool, castShadows);
  return { id: resolvedId, profile, model: loaded.entity, asset: loaded.asset };
}

export async function createCastActor(
  scene: Scene,
  id: string,
  opts: { x?: number; y?: number; z?: number; scale?: number } = {},
): Promise<CastActor | null> {
  const profile = castOf(id);
  const modelUrl = resolvePlayableModelUrl(profile.id);
  if (!modelUrl || !profile.boneMap) return null;

  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  const { model, asset } = await loadCastMesh(profile.id, true);
  if (disposed) {
    model.destroy();
    return null;
  }

  const holder = node(scene.root);
  holder.name = `cast-${profile.id}`;
  const cx = opts.x ?? 0;
  const cy = opts.y ?? -2.4;
  const cz = opts.z ?? 0;
  const scale = opts.scale ?? 1.25;
  holder.setLocalPosition(cx, cy, cz);
  holder.setLocalScale(scale, scale, scale);
  // Normalize soles precisely onto the floor contact shadow (y = 0 within ±0.01m).
  if (profile.groundOffsetY !== 0) model.setLocalPosition(0, profile.groundOffsetY, 0);
  holder.addChild(model);

  const bm = profile.boneMap;
  const spine = model.findByName(bm.spine) as Entity;
  const head = model.findByName(bm.head) as Entity;
  const pelvis = model.findByName(bm.pelvis) as Entity;
  const footL = model.findByName(bm.footL) as Entity;
  const footR = model.findByName(bm.footR) as Entity;
  const arms = [
    [bm.upperArmL, bm.lowerArmL, bm.handL],
    [bm.upperArmR, bm.lowerArmR, bm.handR],
  ].map((names) => names.map((n) => model.findByName(n) as Entity));
  const eyes = [bm.eyeL, bm.eyeR].map((n) => (n ? (model.findByName(n) as Entity | null) : null));
  const earring = bm.earringL ? (model.findByName(bm.earringL) as Entity | null) : null;

  const animations = (
    (asset.resource as ContainerResource & { animations?: Asset[] }).animations ?? []
  ).map((a) => a.resource as AnimTrack);
  const clipByName = new Map(animations.map((track) => [track.name, track]));
  const clipNames = animations.map((track) => track.name);

  if (animations.length) {
    model.addComponent('anim', { activate: true, speed: 1 });
    model.anim?.assignAnimation('Base', animations[0], undefined, 1, true);
  }

  // Contact shadow grounded under feet
  const shadow = node(scene.root, shapes.circle(1, 36), flat('#142d30', { opacity: 0.12 }), [cx, cy + 0.02, cz + 0.1]);
  shadow.setLocalEulerAngles(-90, 0, 0);
  shadow.setLocalScale(0.95 * scale, 0.45 * scale, 1);

  let mode: CastClipMode = 'idle';
  const scratchA = new Vec3();
  const scratchB = new Vec3();
  const quat = new Quat();

  const armUpperLen = Math.max(0.4, Math.abs(arms[0][1].getLocalPosition().x)) * scale;
  const armLowerLen = Math.max(0.4, Math.abs(arms[0][2].getLocalPosition().x)) * scale;

  const setMode = (next: CastClipMode) => {
    mode = next;
    if (!model.anim) return;
    const candidate = CLIP_ALIAS[next].find((c) => clipByName.has(c));
    const track = candidate ? clipByName.get(candidate) : undefined;
    if (track) {
      const loop = next === 'idle' || next === 'run' || next === 'celebrate';
      model.anim.assignAnimation('Base', track, undefined, 1, loop);
    }
  };

  return {
    profile,
    holder,
    model,
    clipNames,
    setMode,
    update(t, _dt, targets, celebrate = 0, secondary = true) {
      if (targets && targets.length === 2) {
        // Tracked arm mode disables clip overwrite and drives real IK on upper/lower arm bones.
        targets.forEach((target, side) => {
          const [upper, lower, hand] = arms[side];
          const sign = side === 0 ? -1 : 1;
          const sh = upper.getPosition();
          const solved = solveArm([sh.x, sh.y, sh.z], [target.x, target.y, target.z], armUpperLen, armLowerLen, sign);
          scratchA.set(sign, 0, 0);
          scratchB.set(solved.elbow[0] - sh.x, solved.elbow[1] - sh.y, solved.elbow[2] - sh.z).normalize();
          upper.setRotation(quat.setFromDirections(scratchA, scratchB));
          scratchB.set(solved.hand[0] - solved.elbow[0], solved.hand[1] - solved.elbow[1], solved.hand[2] - solved.elbow[2]).normalize();
          lower.setRotation(quat.setFromDirections(scratchA, scratchB));
          hand.setRotation(Quat.IDENTITY);
        });
      }

      if (secondary) {
        const blinkAt = (t + 7) % 4;
        const blink = blinkAt < 0.2 ? Math.sin((blinkAt / 0.2) * Math.PI) : 0;
        eyes.forEach((e) => e?.setLocalScale(1, 1 - blink * 0.94, 1));
        if (earring && (!targets || targets.length === 0)) {
          // Subtle extra lag sway on Sway's single left-ear star hoop when no clip forces it
          earring.setLocalEulerAngles(0, 0, Math.sin(t * 3.1 - 0.6) * (6 + celebrate * 10));
        }
      }
      if (spine && pelvis && targets && targets.length === 2) {
        spine.setLocalEulerAngles(secondary ? Math.sin(t * 2.4) * 1.2 : 0, 0, 0);
      }
    },
    state() {
      return {
        id: profile.id,
        mode,
        head: head.getLocalEulerAngles().toString(),
        leftArm: arms[0][0].getLocalRotation().toString(),
        rightArm: arms[1][0].getLocalRotation().toString(),
        feet: [footL, footR].map((f) => {
          const p = f.getPosition();
          return [p.x, p.y, p.z] as V3;
        }),
        hasEarring: !!earring,
      };
    },
  };
}
