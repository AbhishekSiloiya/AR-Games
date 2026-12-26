import { audio, music, musicOut, say, sfx } from '../../audio.ts';
import type { TennisMusicChoice } from './tennis-settings.ts';
import { TENNIS_SURFACES, type TennisSurfaceId } from './tennis-surfaces.ts';

let activeEl: HTMLAudioElement | null = null;
let activeSrc: AudioBufferSourceNode | null = null;
let activeGain: GainNode | null = null;
let stopped = false;

const LOOP_FILES: Record<string, string> = {
  'funky-disco': '/assets/music/funky-disco.mp3',
  'city-loop': '/assets/music/city-loop.mp3',
  'ascend-loop': '/assets/music/ascend-loop.mp3',
};

export function startTennisMusic(surfaceId: TennisSurfaceId, choice: TennisMusicChoice) {
  stopTennisMusic();
  stopped = false;
  if (choice === 'off') return;
  const surface = TENNIS_SURFACES[surfaceId];
  const resolved = choice === 'auto' ? surface.musicMode : choice;

  const file = LOOP_FILES[resolved];
  if (file) {
    try {
      const ctx = audio();
      const gain = ctx.createGain();
      gain.gain.value = 0.34;
      gain.connect(musicOut());
      activeGain = gain;
      void fetch(file)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error('audio fetch failed'))))
        .then((buf) => ctx.decodeAudioData(buf))
        .then((decoded) => {
          if (stopped) return;
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.loop = true;
          src.connect(gain);
          src.start();
          activeSrc = src;
        })
        .catch(() => {
          // Graceful fallback to built-in procedural music if MP3 unavailable offline.
          if (!stopped) music.start('arcade', undefined, 0.32);
        });
      return;
    } catch {
      // Fallback below.
    }
  }
  music.start(surfaceId === 'night' ? 'slice' : surfaceId === 'clay' ? 'pose' : 'arcade', undefined, 0.35);
}

export function setTennisMusicIntensity(level: number) {
  const clamped = Math.max(0.18, Math.min(1, level));
  if (activeGain) {
    try {
      activeGain.gain.setTargetAtTime(0.24 + clamped * 0.24, audio().currentTime, 0.2);
    } catch {
      // Audio context paused/closed.
    }
  }
  music.intensity(clamped);
}

export function stopTennisMusic() {
  stopped = true;
  try {
    activeSrc?.stop();
  } catch {
    // Already stopped.
  }
  activeSrc = null;
  activeGain?.disconnect();
  activeGain = null;
  activeEl?.pause();
  activeEl = null;
  music.stop();
}

export function playCourtBounce(surfaceId: TennisSurfaceId) {
  const s = TENNIS_SURFACES[surfaceId];
  sfx(s.bounceSfxFamily, { vol: 0.32, rate: s.bounceSfxRate });
}

export function playTennisHit(shot: string, powered = false) {
  const rate = powered ? 0.92 : shot === 'smash' ? 0.85 : shot === 'slice' ? 1.32 : shot === 'topspin' ? 1.12 : 1.0;
  sfx('impactWood_heavy', { vol: powered || shot === 'smash' ? 0.72 : 0.52, rate });
}

export function callUmpire(line: string) {
  say(line);
}
