import { app, begin, flat, mount, node, run, shapes, tint } from './engine.ts';
import { CHARACTER_SOCKETS, MOON_CAST, castOf, resolvePlayableModelUrl, type CharacterProfile } from './character-registry.ts';
import { jabActor } from './jab-actor.ts';

document.body.style.cssText = 'margin:0;background:#f5e9d8;font-family:system-ui,sans-serif;color:#203338;overflow:hidden;';
const frame = document.createElement('div');
frame.style.cssText = 'width:100vw;height:100vh;position:relative;';
document.body.append(frame);
mount(frame);

const overlay = document.createElement('aside');
overlay.style.cssText = 'position:fixed;top:16px;left:16px;z-index:10;background:rgba(255,250,240,.94);padding:14px 16px;border-radius:14px;box-shadow:0 8px 28px rgba(32,51,56,.12);max-width:340px;font-size:13px;';
overlay.innerHTML = `<b style="display:block;font-size:15px">MOON Cast Proof & Rig Inspector</b>
  <div id="cast-tabs" style="display:flex;gap:6px;margin:10px 0"></div>
  <div id="cast-meta" style="line-height:1.45"></div>
  <div id="clip-bar" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"></div>`;
document.body.append(overlay);

const conceptCard = document.createElement('div');
conceptCard.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none;z-index:2;';
conceptCard.innerHTML = `<div style="background:rgba(255,250,240,.96);border-radius:20px;padding:18px;box-shadow:0 16px 48px rgba(32,51,56,.16);max-width:440px;text-align:center;">
  <img id="concept-img" style="width:240px;height:300px;object-fit:contain;border-radius:12px;display:block;margin:0 auto 12px;" />
  <b id="concept-name" style="font-size:20px;display:block"></b>
  <p id="concept-note" style="margin:6px 0 0;font-size:13px;opacity:.85"></p>
</div>`;
document.body.append(conceptCard);

const scene = begin({ position: [0, 0, 10.5], fov: 44, near: 0.1, far: 80 });
scene.sky('#f5e9d8');
scene.ambient('#fff4df', 0.9);
const actor = await jabActor(scene, 0, 1);
if (!actor) throw new Error('Missing Rizzquake actor');
actor.mitts.forEach((m) => (m.root.enabled = false));

// Attach debug socket pin markers onto Rizzquake's verified GLB bone sockets.
const socketDots = new Map<string, ReturnType<typeof node>>();
const rizz = castOf('rizzquake');
for (const socket of CHARACTER_SOCKETS) {
  const spec = rizz.sockets[socket];
  if (!spec) continue;
  const bone = actor.model.findByName(spec.bone);
  if (!bone) continue;
  const pin = node(bone, shapes.sphere(0.065, 16), flat('#ffd23f'), spec.offset);
  pin.name = `socket-pin-${socket}`;
  tint(pin, socket.startsWith('hand') ? '#e97b65' : socket === 'head' ? '#ffd23f' : '#219f9b');
  socketDots.set(socket, pin);
}

let active: CharacterProfile = rizz;
let mode: 'idle' | 'selected_intro' | 'confirm' | 'celebrate' = 'idle';
let time = 0;

function selectCharacter(id: string) {
  active = castOf(id);
  const modelUrl = resolvePlayableModelUrl(active.id);
  const has3d = !!modelUrl;
  actor!.holder.enabled = has3d;
  conceptCard.style.display = has3d ? 'none' : 'flex';
  if (!has3d) {
    (document.getElementById('concept-img') as HTMLImageElement).src = active.art;
    document.getElementById('concept-name')!.textContent = `${active.name} (${active.tagline})`;
    document.getElementById('concept-note')!.textContent = active.readiness.note;
  }
  document.getElementById('cast-meta')!.innerHTML = `
    <div><b>${active.name}</b> · <span>${active.tagline}</span></div>
    <div style="margin-top:4px">${active.skills.join(' · ')}</div>
    <div style="margin-top:4px">Power: <b>${active.power.name}</b></div>
    <div style="margin-top:4px;font-size:12px;opacity:.8">${active.readiness.modelReady ? `3D GLB ready (${active.verifiedClips.length} clips, ${socketDots.size} sockets)` : active.readiness.note}</div>`;
  tabsEl.querySelectorAll('button').forEach((b) => {
    const on = b.getAttribute('data-id') === active.id;
    b.style.background = on ? '#203338' : '#efe7d8';
    b.style.color = on ? '#fff' : '#203338';
  });
}

const tabsEl = document.getElementById('cast-tabs')!;
MOON_CAST.forEach((c) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('data-id', c.id);
  b.textContent = c.name;
  b.style.cssText = 'border:0;border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;';
  b.onclick = () => selectCharacter(c.id);
  tabsEl.append(b);
});

const clipBar = document.getElementById('clip-bar')!;
(['idle', 'selected_intro', 'confirm', 'celebrate'] as const).forEach((m) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = m;
  b.style.cssText = 'border:1px solid #c9c1b0;background:#fff;border-radius:6px;padding:4px 8px;font-size:12px;cursor:pointer;';
  b.onclick = () => {
    mode = m;
  };
  clipBar.append(b);
});

selectCharacter(new URLSearchParams(location.search).get('character') ?? 'rizzquake');

run((dt) => {
  time += dt;
  const targets = [0, 1].map((hand) => ({
    x: (hand ? 1 : -1) * (mode === 'selected_intro' && hand === 1 ? 2.6 : 1.7),
    y: mode === 'selected_intro' && hand === 1 ? 1.85 : mode === 'confirm' ? 0.9 : 0.35,
    z: 0.25,
    hand: hand as 0 | 1,
    active: mode === 'selected_intro',
  }));
  actor.update(time, dt, targets, mode === 'celebrate' ? 1 : mode === 'confirm' ? 0.5 : 0, 0);
  actor.mitts.forEach((m) => (m.root.enabled = false));
});

Object.assign(window, {
  __characterProof: {
    selectCharacter,
    setMode: (m: typeof mode) => {
      mode = m;
    },
    state: () => ({
      active: active.id,
      modelReady: active.readiness.modelReady,
      sockets: [...socketDots.keys()],
      actor: actor.state(),
    }),
  },
  __app: app,
});
