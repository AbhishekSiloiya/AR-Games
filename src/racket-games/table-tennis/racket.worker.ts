import { calibrateRacketFace, findRacketFace, type Point, type RacketFaceKind, type RacketProfile } from './racket-vision.ts';

let profile: RacketProfile | null = null;
const canvas = new OffscreenCanvas(320, 180);
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

type WorkerRequest = {
  bitmap: ImageBitmap | null;
  sequence: number;
  capturedAt: number;
  wrist: Point | null;
  shoulderSpan: number;
  calibrate: boolean | RacketFaceKind | 'clear';
};

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { bitmap, sequence, capturedAt, wrist, shoulderSpan, calibrate } = event.data;
  try {
    if (calibrate === 'clear') {
      profile = null;
      self.postMessage({ sequence, capturedAt, profile: null, candidate: null, calibrated: false, side: null });
      return;
    }
    ctx.drawImage(bitmap!, 0, 0, 320, 180);
    const image = ctx.getImageData(0, 0, 320, 180);
    const frame = { pixels: image.data, width: 320, height: 180 };
    if (calibrate === true || calibrate === 'front' || calibrate === 'back') {
      const side: RacketFaceKind = calibrate === 'back' ? 'back' : 'front';
      const result = calibrateRacketFace(frame, side, wrist, shoulderSpan, profile);
      if (result.profile) profile = result.profile;
      else if (side === 'front') profile = null;
      self.postMessage({ sequence, capturedAt, ...result, profile, calibrated: true, side });
    } else {
      const candidate = profile ? findRacketFace(frame, profile, wrist, shoulderSpan) : null;
      self.postMessage({ sequence, capturedAt, profile, candidate, calibrated: false, side: null });
    }
  } catch (error) {
    self.postMessage({ sequence, capturedAt, error: String(error) });
  } finally {
    bitmap?.close();
  }
};
