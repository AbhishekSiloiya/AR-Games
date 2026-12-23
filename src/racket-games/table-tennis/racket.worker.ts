import { calibrateRacket, findRacket, type Point, type RacketProfile } from './racket-vision.ts';
let profile: RacketProfile | null = null;
const canvas = new OffscreenCanvas(320, 180);
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
self.onmessage = (event: MessageEvent<{ bitmap: ImageBitmap; sequence: number; capturedAt: number; wrist: Point | null; shoulderSpan: number; calibrate: boolean }>) => {
  const { bitmap, sequence, capturedAt, wrist, shoulderSpan, calibrate } = event.data;
  try {
    ctx.drawImage(bitmap, 0, 0, 320, 180);
    const image = ctx.getImageData(0, 0, 320, 180);
    const frame = { pixels: image.data, width: 320, height: 180 };
    if (calibrate) {
      const result = calibrateRacket(frame, wrist, shoulderSpan);
      profile = result.profile;
      self.postMessage({ sequence, capturedAt, ...result, calibrated: true });
    } else {
      const candidate = profile ? findRacket(frame, profile.hue, wrist, profile) : null;
      self.postMessage({ sequence, capturedAt, profile, candidate, calibrated: false });
    }
  } catch (error) {
    self.postMessage({ sequence, capturedAt, error: String(error) });
  } finally { bitmap.close(); }
};
