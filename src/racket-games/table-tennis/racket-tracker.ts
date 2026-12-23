import { players, poseSamples } from '../../pose.ts';
import type { Handedness } from './table-tennis-settings.ts';
import { freshRacket } from './racket-input.ts';
import type { CalibrationIssue, RacketCandidate, RacketObservation, RacketProfile } from './racket-vision.ts';

type WorkerResult = { sequence: number; capturedAt: number; profile: RacketProfile | null; candidate: RacketCandidate | null; calibrated: boolean; issue?: CalibrationIssue; error?: string };
let observation: RacketObservation | null = null, profile: RacketProfile | null = null;
let worker: Worker | null = null, stopCurrent: (() => void) | null = null;
let stable = 0, sequence = 0, calibrating = false;
let message = 'Show the colored face of your racket inside the target.';
let processingMs = 0;
let calibrateAt = 0;
const calibrationHelp: Record<CalibrationIssue, string> = {
  target: 'Cover the center of the yellow oval with the colored face.',
  shape: 'Color detected. Keep the full blade in frame, flat to the camera. Step back if it fills the preview.',
  wrist: 'Racket face found. Keep your selected wrist and both shoulders in view.',
  grip: 'Racket face found. Hold the handle with the hand selected above, with your wrist visible.',
  ambiguous: 'More than one matching shape. Move the racket away from objects of the same color.',
};

export const racketTracker = {
  snapshot() {
    const ready = stable >= 5 && freshRacket(observation, performance.now());
    const seconds = Math.ceil((calibrateAt - performance.now()) / 1000);
    const status = ready ? 'Racket locked · ready to play'
      : calibrating && seconds > 0 ? `Center the colored face · calibrating in ${seconds}…`
      : message;
    return { observation, profile, ready, active: !!worker, calibrating, processingMs, message: status };
  },
  calibrate() {
    calibrateAt = performance.now() + 3000;
    calibrating = true;
    observation = null;
    profile = null;
    stable = 0;
    message = 'Hold still · checking the racket face…';
  },
  start(video: HTMLVideoElement, hand: Handedness) {
    stopCurrent?.();
    profile = null; observation = null; stable = 0; calibrating = false;
    message = 'Show the colored face of your racket inside the target.';
    if (!globalThis.Worker || !globalThis.createImageBitmap || !globalThis.OffscreenCanvas) {
      message = 'Racket mode needs a browser with camera workers. Choose Hand controls to continue.';
      return () => {};
    }
    const current = new Worker(new URL('./racket.worker.ts', import.meta.url), { type: 'module' });
    worker = current;
    let disposed = false, failed = false, busy = false, raf = 0, lastSend = 0, lastVideo = -1, sentAt = 0;
    let lastAccepted = 0, lastCapture = 0;
    let calibrationRequestSequence = 0;
    const fail = () => { failed = true; calibrating = false; current.terminate(); if (worker === current) worker = null; observation = null; stable = 0; message = 'Racket tracker stopped. Go back and reopen setup, or choose Hand controls.'; };
    current.onerror = () => { busy = false; fail(); };
    current.onmessage = ({ data }: MessageEvent<WorkerResult>) => {
      if (disposed) return;
      busy = false;
      if (data.error) { fail(); return; }
      if (data.sequence <= lastAccepted || (calibrating && data.sequence !== calibrationRequestSequence)) return;
      lastAccepted = data.sequence;
      const now = performance.now();
      processingMs = now - sentAt;
      profile = data.profile;
      if (data.calibrated) {
        if (data.issue) {
          message = calibrationHelp[data.issue];
          // Let the player react to the guidance instead of sampling a single instant.
          calibrating = now < calibrateAt + 1800;
        } else {
          calibrating = false;
        }
      }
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
        if (now - sentAt > 1500) fail();
        return;
      }
      if (document.hidden || video.readyState < 2 || video.currentTime === lastVideo || now - lastSend < Math.max(50, processingMs * 1.25)) return;
      lastSend = now; lastVideo = video.currentTime; busy = true; sentAt = now;
      const pl = players[0], pose = poseSamples[0], wrist = pl.body[hand === 'left' ? 15 : 16];
      const valid = pl.present && now - pose.capturedAt <= 250 && now - pose.receivedAt <= 250 && wrist?.[2] >= .35;
      const heldBy = valid ? { x: 1 - wrist[0], y: wrist[1] } : null;
      const span = Math.abs((pl.body[11]?.[0] ?? .42) - (pl.body[12]?.[0] ?? .58));
      const requestedCalibration = calibrating && now >= calibrateAt;
      void createImageBitmap(video, { resizeWidth: 320, resizeHeight: 180 }).then(bitmap => {
        if (disposed || failed) { bitmap.close(); return; }
        sequence++;
        if (requestedCalibration) calibrationRequestSequence = sequence;
        current.postMessage({ bitmap, sequence, capturedAt: now, wrist: heldBy, shoulderSpan: span, calibrate: requestedCalibration }, [bitmap]);
      }).catch(() => { busy = false; calibrating = false; message = 'Camera frame unavailable. Keep the camera open and retry.'; });
    };
    raf = requestAnimationFrame(frame);
    const stop = () => {
      disposed = true; cancelAnimationFrame(raf); current.terminate();
      if (worker === current) { worker = null; observation = null; stable = 0; calibrating = false; }
      if (stopCurrent === stop) stopCurrent = null;
    };
    stopCurrent = stop;
    return stop;
  },
};
