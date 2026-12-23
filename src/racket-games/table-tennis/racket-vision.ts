/** Calibrated appearance tracking, not a semantic racket classifier. All coordinates are unmirrored. */
export type Point = { x: number; y: number };
export type RacketProfile = { hue: number; area: number; neutral: Point; reachX: number; reachY: number };
export type RacketCandidate = Point & { bounds: { x: number; y: number; w: number; h: number }; area: number; confidence: number };
export type RacketObservation = RacketCandidate & { sequence: number; capturedAt: number; receivedAt: number };
export type RacketFrame = { pixels: Uint8ClampedArray; width: number; height: number };
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function hsv(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let hue = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue /= 6;
  return { hue, sat: max ? d / max : 0, value: max / 255 };
}
const hueDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

export function sampleRacketHue(frame: RacketFrame): number | null {
  const { pixels, width: w, height: h } = frame;
  const bins = new Uint32Array(36);
  let total = 0;
  // Player places the face over the visible target at (0.5, 0.45).
  for (let y = Math.floor(h * .425); y < h * .475; y++) for (let x = Math.floor(w * .48); x < w * .52; x++) {
    const i = (y * w + x) * 4, c = hsv(pixels[i], pixels[i + 1], pixels[i + 2]);
    total++;
    if (c.sat >= .6 && c.value >= .2) bins[Math.min(35, Math.floor(c.hue * 36))]++;
  }
  let best = 0, count = 0;
  for (let i = 0; i < 36; i++) {
    const n = bins[i] + bins[(i + 35) % 36] + bins[(i + 1) % 36];
    if (n > count) { count = n; best = i; }
  }
  return count >= total * .65 ? (best + .5) / 36 : null;
}

function racketFaces(frame: RacketFrame, hue: number, profile?: RacketProfile): RacketCandidate[] {
  const { pixels, width: w, height: h } = frame;
  const size = w * h, mask = new Uint8Array(size), queue = new Int32Array(size);
  for (let k = 0; k < size; k++) {
    const i = k * 4, c = hsv(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (c.sat >= .6 && c.value >= .16 && hueDistance(c.hue, hue) <= .055) mask[k] = 1;
  }
  const candidates: RacketCandidate[] = [];
  for (let seed = 0; seed < size; seed++) {
    if (!mask[seed]) continue;
    mask[seed] = 0; queue[0] = seed;
    let head = 0, tail = 1, minX = w, minY = h, maxX = 0, maxY = 0, sx = 0, sy = 0;
    while (head < tail) {
      const k = queue[head++], x = k % w, y = Math.floor(k / w);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); sx += x; sy += y;
      // Four connected neighbors; never wrap across a row.
      for (const next of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) {
        if (next >= 0 && mask[next]) { mask[next] = 0; queue[tail++] = next; }
      }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1, fill = tail / (bw * bh), ratio = bw / bh;
    const area = tail / size, x = sx / tail / w, y = sy / tail / h;
    if (tail < 24 || area > .075 || bw > w * .27 || bh > h * .44) continue;
    if (bw < 5 || bh < 5 || ratio < .4 || ratio > 2.5 || fill < .5 || fill > .93) continue;
    if (minX === 0 || maxX === w - 1 || minY === 0 || maxY === h - 1) continue;
    if (profile && (area < profile.area * .25 || area > profile.area * 3.5)) continue;
    candidates.push({
      x, y, area,
      bounds: { x: minX / w, y: minY / h, w: bw / w, h: bh / h },
      confidence: 1 - Math.abs(fill - .78) * .72,
    });
  }
  return candidates;
}

function heldFace(faces: RacketCandidate[], wrist: Point, aspect: number) {
  const ranked: RacketCandidate[] = [];
  for (const face of faces) {
    const { x, y, w, h } = face.bounds;
    // The wrist sits past the edge of the face because of the handle and grip.
    const dx = Math.max(0, x - wrist.x, wrist.x - x - w) * aspect;
    const dy = Math.max(0, y - wrist.y, wrist.y - y - h);
    const gap = Math.hypot(dx, dy);
    if (gap > .20) continue;
    const centerGap = Math.hypot((face.x - wrist.x) * aspect, face.y - wrist.y);
    const confidence = face.confidence - gap * .85 - centerGap * .27;
    if (confidence >= .5) ranked.push({ ...face, confidence });
  }
  ranked.sort((a, b) => b.confidence - a.confidence);
  if (ranked.length > 1 && ranked[0].confidence - ranked[1].confidence < .18) {
    return { candidate: null, ambiguous: true };
  }
  return { candidate: ranked[0] ?? null, ambiguous: false };
}

const hasWrist = (wrist: Point | null): wrist is Point =>
  !!wrist && Number.isFinite(wrist.x + wrist.y);

export function findRacket(frame: RacketFrame, hue: number, wrist: Point | null, profile?: RacketProfile): RacketCandidate | null {
  if (!hasWrist(wrist)) return null;
  return heldFace(racketFaces(frame, hue, profile), wrist, frame.width / frame.height).candidate;
}

export type CalibrationIssue = 'target' | 'shape' | 'wrist' | 'grip' | 'ambiguous';
type CalibrationResult =
  | { profile: RacketProfile; candidate: RacketCandidate; issue: null }
  | { profile: null; candidate: null; issue: CalibrationIssue };

export function calibrateRacket(frame: RacketFrame, wrist: Point | null, shoulderSpan: number): CalibrationResult {
  const hue = sampleRacketHue(frame);
  if (hue === null) return { profile: null, candidate: null, issue: 'target' };

  const faces = racketFaces(frame, hue).filter(({ bounds }) =>
    bounds.x <= .5 && bounds.x + bounds.w >= .5 &&
    bounds.y <= .45 && bounds.y + bounds.h >= .45);
  if (!faces.length) return { profile: null, candidate: null, issue: 'shape' };
  if (!hasWrist(wrist)) return { profile: null, candidate: null, issue: 'wrist' };

  const { candidate, ambiguous } = heldFace(faces, wrist, frame.width / frame.height);
  if (!candidate) return { profile: null, candidate: null, issue: ambiguous ? 'ambiguous' : 'grip' };
  return {
    candidate,
    issue: null,
    profile: {
      hue,
      area: candidate.area,
      neutral: { x: candidate.x, y: candidate.y },
      reachX: clamp(shoulderSpan * 1.6, .18, .4),
      reachY: .24,
    },
  };
}
