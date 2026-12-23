import { players, poseSamples } from '../../pose.ts';
import type { Handedness } from './table-tennis-settings.ts';
import { freshRacket } from './racket-input.ts';
import type {
  CalibrationIssue,
  RacketCandidate,
  RacketFaceKind,
  RacketObservation,
  RacketProfile,
} from './racket-vision.ts';

type WorkerResult = {
  sequence: number;
  capturedAt: number;
  profile: RacketProfile | null;
  candidate: (RacketCandidate & { face?: RacketFaceKind }) | null;
  calibrated: boolean;
  side: RacketFaceKind | null;
  issue?: CalibrationIssue;
  error?: string;
};

let observation: RacketObservation | null = null;
let profile: RacketProfile | null = null;
let worker: Worker | null = null;
let stopCurrent: (() => void) | null = null;
let stable = 0;
let sequence = 0;
let calibratingSide: RacketFaceKind | null = null;
let frontLocked = false;
let lastFace: RacketFaceKind | null = null;
let message = 'Show the front face of your racket inside the target.';
let processingMs = 0;
let calibrateAt = 0;
let clearPending = false;

const calibrationHelp: Record<CalibrationIssue, string> = {
  target: 'Cover the center of the yellow oval with the racket face (red/blue for front; black or colored for back).',
  shape: 'Color/surface detected. Keep the full blade in frame, flat to the camera. Step back if it fills the preview.',
  wrist: 'Racket face found. Keep your selected wrist and both shoulders in view.',
  grip: 'Racket face found. Hold the handle with the hand selected above, with your wrist visible.',
  ambiguous: 'More than one matching shape. Move the racket away from objects of the same color.',
  'front-missing': 'Calibrate the front face first, then flip to calibrate the back face.',
};

export const racketTracker = {
  snapshot() {
    const now = performance.now();
    const faceSeen = freshRacket(observation, now);
    // Once the front face is locked, stay ready for play so tilted/edge-on swings continue via hand tracking.
    const ready = !!profile && frontLocked;
    const seconds = Math.ceil((calibrateAt - now) / 1000);
    const label = calibratingSide === 'back' ? 'back' : 'front';
    const status =
      calibratingSide && seconds > 0
        ? `Center the ${label} face · calibrating in ${seconds}…`
        : calibratingSide
          ? message
          : ready && faceSeen
            ? `${observation!.face === 'back' ? 'Back' : 'Front'} face locked · tracking hand + racket`
            : ready && profile?.back
              ? 'Both faces calibrated · ready to play'
              : ready
                ? 'Front face locked · ready (optional: add back face)'
                : message;
    return {
      observation: faceSeen ? observation : null,
      profile,
      ready,
      hasFront: !!profile && frontLocked,
      hasBack: !!profile?.back,
      lastFace,
      faceVisible: faceSeen,
      active: !!worker,
      calibrating: calibratingSide !== null,
      calibratingSide,
      processingMs,
      message: status,
    };
  },
  calibrate(side: RacketFaceKind = 'front') {
    if (side === 'back' && !profile) {
      message = calibrationHelp['front-missing'];
      return;
    }
    calibrateAt = performance.now() + (side === 'back' ? 2000 : 3000);
    calibratingSide = side;
    if (side === 'front') {
      observation = null;
      profile = null;
      frontLocked = false;
      stable = 0;
      lastFace = null;
    }
    message = `Hold still · checking the ${side} face…`;
  },
  clear() {
    profile = null;
    observation = null;
    frontLocked = false;
    stable = 0;
    lastFace = null;
    calibratingSide = null;
    clearPending = true;
    message = 'Show the front face of your racket inside the target.';
  },
  start(video: HTMLVideoElement, hand: Handedness) {
    stopCurrent?.();
    profile = null;
    observation = null;
    frontLocked = false;
    stable = 0;
    lastFace = null;
    calibratingSide = null;
    clearPending = false;
    message = 'Show the front face of your racket inside the target.';
    if (!globalThis.Worker || !globalThis.createImageBitmap || !globalThis.OffscreenCanvas) {
      message = 'Racket mode needs a browser with camera workers. Choose Hand controls to continue.';
      return () => {};
    }
    const current = new Worker(new URL('./racket.worker.ts', import.meta.url), { type: 'module' });
    worker = current;
    let disposed = false;
    let failed = false;
    let busy = false;
    let raf = 0;
    let lastSend = 0;
    let lastVideo = -1;
    let sentAt = 0;
    let lastAccepted = 0;
    let lastCapture = 0;
    let calibrationRequestSequence = 0;

    const fail = () => {
      failed = true;
      calibratingSide = null;
      current.terminate();
      if (worker === current) worker = null;
      observation = null;
      frontLocked = false;
      stable = 0;
      message = 'Racket tracker stopped. Go back and reopen setup, or choose Hand controls.';
    };

    current.onerror = () => {
      busy = false;
      fail();
    };
    current.onmessage = ({ data }: MessageEvent<WorkerResult>) => {
      if (disposed) return;
      busy = false;
      if (data.error) {
        fail();
        return;
      }
      if (data.sequence <= lastAccepted || (calibratingSide && data.sequence !== calibrationRequestSequence)) return;
      lastAccepted = data.sequence;
      const now = performance.now();
      processingMs = now - sentAt;
      if (data.profile || data.side === 'front') profile = data.profile;

      if (data.calibrated) {
        if (data.issue) {
          message = calibrationHelp[data.issue];
          calibratingSide = now < calibrateAt + 1800 ? data.side : null;
          if (!calibratingSide && data.side === 'back' && profile && frontLocked) {
            message = 'Back face not locked. You can retry or start playing now (hand keeps tracking).';
          }
        } else {
          calibratingSide = null;
          if (data.side === 'front') {
            frontLocked = true;
            stable = 3;
            lastFace = 'front';
            message = 'Front face locked · flip to calibrate back face, or start playing.';
          } else if (data.side === 'back') {
            lastFace = 'back';
            message = 'Back face locked · ready to play with front + back + hand!';
          }
        }
      }

      const next: RacketObservation | null = data.candidate
        ? {
            ...data.candidate,
            face: data.candidate.face ?? 'front',
            sequence: data.sequence,
            capturedAt: data.capturedAt,
            receivedAt: now,
          }
        : null;
      if (!freshRacket(next, now) || data.capturedAt - lastCapture > 280) {
        if (!frontLocked) stable = 0;
      }
      if (freshRacket(next, now)) {
        stable++;
        lastFace = next.face;
        if (!frontLocked && stable < 3) message = 'Racket found · hold steady to lock';
        else if (!frontLocked && stable >= 3 && profile) frontLocked = true;
      }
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
      if (clearPending) {
        clearPending = false;
        sequence++;
        current.postMessage({ bitmap: null, sequence, capturedAt: now, wrist: null, shoulderSpan: 0.16, calibrate: 'clear' });
        return;
      }
      if (
        document.hidden ||
        video.readyState < 2 ||
        video.currentTime === lastVideo ||
        now - lastSend < Math.max(50, processingMs * 1.25)
      ) {
        return;
      }
      lastSend = now;
      lastVideo = video.currentTime;
      busy = true;
      sentAt = now;
      const pl = players[0];
      const pose = poseSamples[0];
      const wrist = pl.body[hand === 'left' ? 15 : 16];
      const valid = pl.present && now - pose.capturedAt <= 250 && now - pose.receivedAt <= 250 && wrist?.[2] >= 0.35;
      const heldBy = valid ? { x: 1 - wrist[0], y: wrist[1] } : null;
      const span = Math.abs((pl.body[11]?.[0] ?? 0.42) - (pl.body[12]?.[0] ?? 0.58));
      const requestedCalibration: RacketFaceKind | false =
        calibratingSide && now >= calibrateAt ? calibratingSide : false;

      void createImageBitmap(video, { resizeWidth: 320, resizeHeight: 180 })
        .then((bitmap) => {
          if (disposed || failed) {
            bitmap.close();
            return;
          }
          sequence++;
          if (requestedCalibration) calibrationRequestSequence = sequence;
          current.postMessage(
            {
              bitmap,
              sequence,
              capturedAt: now,
              wrist: heldBy,
              shoulderSpan: span,
              calibrate: requestedCalibration,
            },
            [bitmap],
          );
        })
        .catch(() => {
          busy = false;
          calibratingSide = null;
          message = 'Camera frame unavailable. Keep the camera open and retry.';
        });
    };
    raf = requestAnimationFrame(frame);

    const stop = () => {
      disposed = true;
      cancelAnimationFrame(raf);
      current.terminate();
      if (worker === current) {
        worker = null;
        observation = null;
        frontLocked = false;
        stable = 0;
        lastFace = null;
        calibratingSide = null;
      }
      if (stopCurrent === stop) stopCurrent = null;
    };
    stopCurrent = stop;
    return stop;
  },
};
