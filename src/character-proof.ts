import { Color, Entity } from 'playcanvas';
import { app, begin, flat, mount, node, run, shapes, tint } from './engine.ts';
import { CHARACTER_SOCKETS, MOON_CAST, castOf, resolvePlayableModelUrl, type CharacterProfile } from './character-registry.ts';
import { createCastActor, type CastActor, type CastClipMode } from './character-actor.ts';

document.body.style.cssText = 'margin:0;background:#f5e9d8;font-family:system-ui,sans-serif;color:#203338;overflow:hidden;';
const frame = document.createElement('div');
frame.style.cssText = 'width:100vw;height:100vh;position:relative;';
document.body.append(frame);
mount(frame);

const overlay = document.createElement('aside');
overlay.style.cssText = 'position:fixed;top:16px;left:16px;z-index:10;background:rgba(255,250,240,.95);padding:14px 16px;border-radius:14px;box-shadow:0 8px 28px rgba(32,51,56,.14);max-width:340px;font-size:13px;';
overlay.innerHTML = `<b style="display:block;font-size:15px">MOON Cast Proof &amp; 3D Studio</b>
  <div id="cast-tabs" style="display:flex;gap:6px;margin:10px 0"></div>
  <div id="cast-meta" style="line-height:1.45"></div>
  <div id="clip-bar" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"></div>
  <div style="display:flex;align-items:center;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid #e2d8c5">
    <button id="confirm-cast" type="button" style="border:0;border-radius:8px;padding:7px 12px;background:#125d62;color:#fff;font-weight:700;cursor:pointer">Confirm character</button>
    <span id="confirm-status" style="font-size:11px;font-weight:700;color:#125d62"></span>
  </div>
  <div style="margin-top:6px;font-size:11px;opacity:.7">Drag the stage to spin · off-axis 3-point studio lighting</div>`;
document.body.append(overlay);

const conceptCard = document.createElement('div');
conceptCard.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none;z-index:2;';
conceptCard.innerHTML = `<div style="background:rgba(255,250,240,.96);border-radius:20px;padding:18px;box-shadow:0 16px 48px rgba(32,51,56,.16);max-width:440px;text-align:center;">
  <img id="concept-img" style="width:240px;height:300px;object-fit:contain;border-radius:12px;display:block;margin:0 auto 12px;" />
  <b id="concept-name" style="font-size:20px;display:block"></b>
  <p id="concept-note" style="margin:6px 0 0;font-size:13px;opacity:.85"></p>
</div>`;
document.body.append(conceptCard);

// Off-axis studio framing so character stands cleanly clear of the left inspector card.
const scene = begin({ position: [-0.95, 0.1, 10.2], fov: 42, near: 0.1, far: 80, lookAt: [-0.75, -0.35, 0] });
scene.sky('#f5e9d8');
scene.ambient('#fff4df', 0.55);

// 3-point studio lighting: warm key, cool fill, grazing rim for toy-like silhouette depth.
const key = scene.root.findByName('sun') as Entity | null;
key?.setEulerAngles(40, -32, 0);
if (key?.light) Object.assign(key.light, { color: new Color(1, 0.94, 0.84), intensity: 1.35 });
const fill = new Entity('studio-cool-fill');
fill.addComponent('light', { type: 'directional', color: new Color(0.68, 0.84, 1), intensity: 0.62 });
fill.setEulerAngles(22, 132, 0);
scene.root.addChild(fill);
const rim = new Entity('studio-rim');
rim.addComponent('light', { type: 'directional', color: new Color(1, 0.96, 0.9), intensity: 0.95 });
rim.setEulerAngles(-18, -165, 0);
scene.root.addChild(rim);

const stagePedestal = node(scene.root, shapes.cylinder(1.9, 0.12, 48), flat('#e8dcc6', { opacity: 0.9 }), [0, -2.47, 0]);
stagePedestal.name = 'studio-pedestal';

const bootStart = performance.now();
let firstIdleMs: number | null = null;
let yawDeg = 0;
let yawVel = 0;
let dragging = false;
let lastPointerX = 0;

frame.style.cursor = 'grab';
frame.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastPointerX = e.clientX;
  yawVel = 0;
  frame.style.cursor = 'grabbing';
  frame.setPointerCapture(e.pointerId);
});
frame.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPointerX;
  lastPointerX = e.clientX;
  yawDeg += dx * 0.55;
  yawVel = dx * 0.55;
});
const endDrag = () => {
  dragging = false;
  frame.style.cursor = 'grab';
};
frame.addEventListener('pointerup', endDrag);
frame.addEventListener('pointercancel', endDrag);

const loadedActors = new Map<string, CastActor>();
const socketCountById = new Map<string, number>();

async function ensureActor(id: string): Promise<CastActor | null> {
  if (loadedActors.has(id)) return loadedActors.get(id)!;
  if (!resolvePlayableModelUrl(id)) return null;
  const actor = await createCastActor(scene, id, { x: 0, y: -2.4, z: 0, scale: 1.25 });
  if (!actor) return null;
  const ch = castOf(id);
  let pins = 0;
  for (const socket of CHARACTER_SOCKETS) {
    const spec = ch.sockets[socket];
    if (!spec) continue;
    const bone = actor.model.findByName(spec.bone);
    if (!bone) continue;
    const pin = node(bone, shapes.sphere(0.055, 14), flat('#ffd23f'), spec.offset);
    pin.name = `socket-pin-${id}-${socket}`;
    tint(pin, socket.startsWith('hand') ? '#e97b65' : socket === 'head' ? '#ffd23f' : '#219f9b');
    pins++;
  }
  loadedActors.set(id, actor);
  socketCountById.set(id, pins);
  return actor;
}

let selectedId: string = new URLSearchParams(location.search).get('character') ?? 'rizzquake';
let confirmedId: string = selectedId;
let active: CharacterProfile = castOf(selectedId);
let activeActor: CastActor | null = null;
let mode: CastClipMode = 'idle';
let trackHands = false;
let time = 0;

const confirmBtn = document.getElementById('confirm-cast') as HTMLButtonElement;
const confirmStatus = document.getElementById('confirm-status')!;
const syncConfirmUi = () => {
  const isConfirmed = selectedId === confirmedId;
  confirmBtn.textContent = isConfirmed ? `Equipped: ${active.name}` : `Confirm ${active.name}`;
  confirmBtn.style.background = isConfirmed ? '#203338' : '#125d62';
  confirmStatus.textContent = isConfirmed ? 'SAVED' : 'PREVIEWING';
  confirmStatus.style.color = isConfirmed ? '#125d42' : '#9a5b00';
};
confirmBtn.onclick = () => {
  confirmedId = selectedId;
  activeActor?.setMode('confirm');
  mode = 'confirm';
  syncConfirmUi();
};

async function selectCharacter(id: string) {
  selectedId = castOf(id).id;
  active = castOf(selectedId);
  loadedActors.forEach((a) => {
    a.holder.enabled = false;
  });

  const actor = await ensureActor(active.id);
  activeActor = actor;
  const has3d = !!actor;
  if (actor) {
    actor.holder.enabled = true;
    actor.holder.setLocalEulerAngles(0, yawDeg, 0);
    actor.setMode(mode);
    if (firstIdleMs === null) firstIdleMs = Math.round(performance.now() - bootStart);
  }
  conceptCard.style.display = has3d ? 'none' : 'flex';
  if (!has3d) {
    (document.getElementById('concept-img') as HTMLImageElement).src = active.art;
    document.getElementById('concept-name')!.textContent = `${active.name} (${active.tagline})`;
    document.getElementById('concept-note')!.textContent = active.readiness.note;
  }
  const mb = (active.assetMetrics.glbBytes / 1_048_576).toFixed(2);
  const triK = (active.assetMetrics.triangles / 1000).toFixed(1);
  document.getElementById('cast-meta')!.innerHTML = `
    <div><b>${active.name}</b> · <span>${active.tagline}</span></div>
    <div style="margin-top:4px">${active.skills.join(' · ')}</div>
    <div style="margin-top:4px">Power: <b>${active.power.name}</b></div>
    <div style="margin-top:4px;font-size:12px;opacity:.8">${mb} MB · ${triK}k tris · ${active.verifiedClips.length} clips · ${socketCountById.get(active.id) ?? 0} sockets</div>`;
  tabsEl.querySelectorAll('button').forEach((b) => {
    const on = b.getAttribute('data-id') === active.id;
    b.style.background = on ? '#203338' : '#efe7d8';
    b.style.color = on ? '#fff' : '#203338';
  });
  syncConfirmUi();
}

const tabsEl = document.getElementById('cast-tabs')!;
MOON_CAST.forEach((c) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('data-id', c.id);
  b.textContent = c.name;
  b.style.cssText = 'border:0;border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;';
  b.onclick = () => void selectCharacter(c.id);
  tabsEl.append(b);
});

const clipBar = document.getElementById('clip-bar')!;
(['idle', 'selected_intro', 'confirm', 'run', 'jump', 'celebrate'] as const).forEach((m) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = m;
  b.style.cssText = 'border:1px solid #c9c1b0;background:#fff;border-radius:6px;padding:4px 8px;font-size:12px;cursor:pointer;';
  b.onclick = () => {
    mode = m;
    trackHands = false;
    activeActor?.setMode(m);
  };
  clipBar.append(b);
});

const ikBtn = document.createElement('button');
ikBtn.type = 'button';
ikBtn.textContent = 'track_arms';
ikBtn.style.cssText = 'border:1px solid #203338;background:#e6f4ef;border-radius:6px;padding:4px 8px;font-size:12px;font-weight:700;cursor:pointer;';
ikBtn.onclick = () => {
  trackHands = !trackHands;
};
clipBar.append(ikBtn);

await selectCharacter(new URLSearchParams(location.search).get('character') ?? 'rizzquake');

run((dt) => {
  time += dt;
  if (!activeActor) return;
  if (!dragging && Math.abs(yawVel) > 0.01) {
    yawDeg += yawVel;
    yawVel *= Math.pow(0.06, dt);
  }
  // Drag rotation yields naturally from the character's current angle without snapping back.
  activeActor.holder.setLocalEulerAngles(0, yawDeg, 0);
  const targets = trackHands
    ? [
        { x: -1.9, y: 0.7 + Math.sin(time * 3) * 0.5, z: 0.35 },
        { x: 1.9, y: 1.1 + Math.cos(time * 3) * 0.6, z: 0.45 },
      ]
    : undefined;
  activeActor.update(time, dt, targets, mode === 'celebrate' ? 1 : mode === 'confirm' ? 0.5 : 0, true);
});

Object.assign(window, {
  __characterProof: {
    selectCharacter,
    confirmCharacter: () => {
      confirmedId = selectedId;
      syncConfirmUi();
    },
    setYaw: (deg: number) => {
      yawDeg = deg;
      yawVel = 0;
    },
    setMode: (m: CastClipMode) => {
      mode = m;
      trackHands = false;
      activeActor?.setMode(m);
    },
    setTrackHands: (on: boolean) => {
      trackHands = on;
    },
    state: () => ({
      active: active.id,
      selectedId,
      confirmedId,
      yawDeg: +yawDeg.toFixed(1),
      firstIdleMs,
      modelReady: active.readiness.modelReady,
      clips: activeActor?.clipNames ?? [],
      sockets: CHARACTER_SOCKETS.slice(0, socketCountById.get(active.id) ?? 0),
      actor: activeActor?.state() ?? null,
    }),
  },
  __app: app,
});
