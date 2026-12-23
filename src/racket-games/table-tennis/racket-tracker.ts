import { players, poseSamples } from '../../pose.ts';
import type { Handedness } from './table-tennis-settings.ts';
import { freshRacket } from './racket-input.ts';
import type { RacketCandidate, RacketObservation, RacketProfile } from './racket-vision.ts';

type WorkerResult = { sequence: number; capturedAt: number; profile: RacketProfile | null; candidate: RacketCandidate | null; calibrated: boolean; error?: string };
let observation: RacketObservation | null = null, profile: RacketProfile | null = null;
let worker: Worker | null = null, stopCurrent: (() => void) | null = null;
let stable = 0, sequence = 0, calibrating = false;
let message = 'Show the colored face of your racket inside the target.';
let processingMs = 0;
let awaitingCalibration = false;
let calibrateAt = 0;

export const racketTracker = {
  snapshot() {
    const ready = stable >= 5 && freshRacket(observation, performance.now());
    return { observation, profile, ready, active: !!worker, calibrating, processingMs, message: calibrating ? `Center the colored face · calibrating in ${Math.max(1, Math.ceil((calibrateAt - performance.now()) / 1000))}…` : ready ? 'Racket locked · ready to play' : profile && !freshRacket(observation, performance.now()) ? 'Show the racket face near your selected hand.' : message };
  },
  calibrate() { calibrateAt = performance.now() + 3000; calibrating = true; awaitingCalibration = true; observation = null; profile = null; stable = 0; message = 'Hold still · checking the racket face…'; },
  start(video: HTMLVideoElement, hand: Handedness) {
    stopCurrent?.();
    profile = null; observation = null; stable = 0; calibrating = false; awaitingCalibration = false;
    message = 'Show the colored face of your racket inside the target.';
    if (!globalThis.Worker || !globalThis.createImageBitmap || !globalThis.OffscreenCanvas) {
      message = 'Racket mode needs a browser with camera workers. Choose Hand controls to continue.';
      return () => {};
    }
    const current = new Worker(new URL('./racket.worker.ts', import.meta.url), { type: 'module' });
    worker = current;
    let disposed = false, failed = false, busy = false, raf = 0, lastSend = 0, lastVideo = -1, sentAt = 0;
    let lastAccepted = 0, lastCapture = 0;
    const fail = () => { failed = true; current.terminate(); if (worker === current) worker = null; observation = null; stable = 0; message = 'Racket tracker stopped. Go back and reopen setup, or choose Hand controls.'; };
    current.onerror = () => { busy = false; fail(); };
    current.onmessage = ({ data }: MessageEvent<WorkerResult>) => {
      if (disposed) return;
      busy = false;
      if (data.error) { fail(); return; }
      if (data.sequence <= lastAccepted || (awaitingCalibration && !data.calibrated)) return;
      if (data.calibrated) awaitingCalibration = false;
      lastAccepted = data.sequence;
      const now = performance.now();
      processingMs = now - sentAt;
      profile = data.profile;
      if (data.calibrated && !profile) message = 'Face not clear. Center a red, blue or other brightly colored racket face and try again.';
      const next = data.candidate ? { ...data.candidate, sequence: data.sequence, capturedAt: data.capturedAt, receivedAt: now } : null;
      if (!freshRacket(next, now) || data.capturedAt - lastCapture > 250) stable = 0;
      if (freshRacket(next, now)) {
        stable++;
        if (stable < 5) message = 'Racket found · hold steady to lock';
      } else if (profile) message = 'Show the racket face near your selected hand.';
      observation = freshRacket(next, now) ? next : null;
      lastCapture = data.capturedAt;
    };
    const frame = (now: number) => {
      if (disposed || failed) return;
      raf = requestAnimationFrame(frame);
      if (busy) {
        if (now - sentAt > 1500) { current.terminate(); worker = null; fail(); }
        return;
      }
      if (document.hidden || video.readyState < 2 || video.currentTime === lastVideo || now - lastSend < Math.max(50, processingMs * 1.25)) return;
      lastSend = now; lastVideo = video.currentTime; busy = true; sentAt = now;
      const pl = players[0], pose = poseSamples[0], wrist = pl.body[hand === 'left' ? 15 : 16];
      const valid = pl.present && now - pose.capturedAt <= 250 && now - pose.receivedAt <= 250 && wrist?.[2] >= .35;
      const heldBy = valid ? { x: 1 - wrist[0], y: wrist[1] } : null;
      const span = Math.abs((pl.body[11]?.[0] ?? .42) - (pl.body[12]?.[0] ?? .58));
      const requestedCalibration = calibrating && now >= calibrateAt;
      if (requestedCalibration) calibrating = false;
      void createImageBitmap(video, { resizeWidth: 320, resizeHeight: 180 }).then(bitmap => {
        if (disposed || failed) { bitmap.close(); return; }
        current.postMessage({ bitmap, sequence: ++sequence, capturedAt: now, wrist: heldBy, shoulderSpan: span, calibrate: requestedCalibration }, [bitmap]);
      }).catch(() => { busy = false; message = 'Camera frame unavailable. Keep the camera open and retry.'; });
    };
    raf = requestAnimationFrame(frame);
    const stop = () => {
      disposed = true; cancelAnimationFrame(raf); current.terminate();
      if (worker === current) { worker = null; observation = null; stable = 0; }
      if (stopCurrent === stop) stopCurrent = null;
    };
    stopCurrent = stop;
    return stop;
  },
};
