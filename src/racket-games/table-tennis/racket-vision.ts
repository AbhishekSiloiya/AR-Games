/** Calibrated dual-face appearance tracking with adaptive thresholds. All coordinates are unmirrored. */
export type Point = { x: number; y: number };
export type RacketFaceKind = 'front' | 'back';

export type FaceProfile =
  | { kind: 'color'; hue: number; hueTol: number; satMin: number; valMin: number; area: number }
  | { kind: 'dark'; satMax: number; valMax: number; area: number };

export type RacketProfile = {
  front: FaceProfile;
  back: FaceProfile | null;
  /** Learned wrist→blade offset in shoulder-span units (unmirrored camera coords). */
  offset: Point;
  /** Convenience hue when the front face is colored. */
  hue: number | null;
  area: number;
  neutral: Point;
  reachX: number;
  reachY: number;
  shoulderSpan: number;
};

export type RacketCandidate = Point & {
  bounds: { x: number; y: number; w: number; h: number };
  area: number;
  confidence: number;
  face?: RacketFaceKind;
};

export type RacketObservation = RacketCandidate & {
  face: RacketFaceKind;
  sequence: number;
  capturedAt: number;
  receivedAt: number;
};

export type RacketFrame = { pixels: Uint8ClampedArray; width: number; height: number };

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function hsv(r: number, g: number, b: number) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let hue = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue /= 6;
  return { hue, sat: max ? d / max : 0, value: max / 255 };
}

const hueDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
const hasWrist = (wrist: Point | null): wrist is Point => !!wrist && Number.isFinite(wrist.x + wrist.y);
const safeSpan = (span: number) => clamp(Number.isFinite(span) ? span : 0.16, 0.08, 0.45);

function quantile(sorted: number[], q: number) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * q)))];
}

function samplePatch(frame: RacketFrame) {
  const { pixels, width: w, height: h } = frame;
  const bins = new Uint32Array(36);
  const sats: number[] = [];
  const vals: number[] = [];
  const darkVals: number[] = [];
  const darkSats: number[] = [];
  let total = 0;

  // Player centers the face over the visible target at (0.5, 0.45).
  for (let y = Math.floor(h * 0.425); y < h * 0.475; y++) {
    for (let x = Math.floor(w * 0.48); x < w * 0.52; x++) {
      const i = (y * w + x) * 4;
      const c = hsv(pixels[i], pixels[i + 1], pixels[i + 2]);
      total++;
      if (c.sat >= 0.52 && c.value >= 0.22) {
        bins[Math.min(35, Math.floor(c.hue * 36))]++;
        sats.push(c.sat);
        vals.push(c.value);
      } else if (c.sat <= 0.35 && c.value <= 0.32) {
        darkSats.push(c.sat);
        darkVals.push(c.value);
      }
    }
  }
  return { bins, sats, vals, darkVals, darkSats, total };
}

export function sampleRacketHue(frame: RacketFrame): number | null {
  const { bins, total } = samplePatch(frame);
  let best = 0;
  let count = 0;
  for (let i = 0; i < 36; i++) {
    const n = bins[i] + bins[(i + 35) % 36] + bins[(i + 1) % 36];
    if (n > count) {
      count = n;
      best = i;
    }
  }
  return count >= total * 0.6 ? (best + 0.5) / 36 : null;
}

export function sampleFaceProfile(frame: RacketFrame, side: RacketFaceKind): FaceProfile | null {
  const { bins, sats, vals, darkVals, darkSats, total } = samplePatch(frame);
  if (!total) return null;

  let best = 0;
  let count = 0;
  for (let i = 0; i < 36; i++) {
    const n = bins[i] + bins[(i + 35) % 36] + bins[(i + 1) % 36];
    if (n > count) {
      count = n;
      best = i;
    }
  }
  if (count >= total * 0.58) {
    sats.sort((a, b) => a - b);
    vals.sort((a, b) => a - b);
    const satMin = clamp(quantile(sats, 0.2) - 0.16, 0.34, 0.52);
    const valMin = clamp(quantile(vals, 0.1) - 0.14, 0.14, 0.34);
    const spread = clamp(quantile(sats, 0.85) - quantile(sats, 0.15), 0, 0.3);
    const hueTol = clamp(0.055 + spread * 0.08, 0.055, 0.085);
    return { kind: 'color', hue: (best + 0.5) / 36, hueTol, satMin, valMin, area: 0 };
  }

  // Dark rubber (e.g. black backhand side) is only accepted during back-face calibration.
  if (side === 'back' && darkVals.length >= total * 0.6) {
    darkVals.sort((a, b) => a - b);
    darkSats.sort((a, b) => a - b);
    const valMax = clamp(quantile(darkVals, 0.85) + 0.08, 0.16, 0.36);
    const satMax = clamp(quantile(darkSats, 0.85) + 0.12, 0.24, 0.42);
    return { kind: 'dark', satMax, valMax, area: 0 };
  }
  return null;
}

function matchesFace(r: number, g: number, b: number, face: FaceProfile) {
  const c = hsv(r, g, b);
  if (face.kind === 'color') {
    return c.sat >= face.satMin && c.value >= face.valMin && hueDistance(c.hue, face.hue) <= face.hueTol;
  }
  return c.sat <= face.satMax && c.value <= face.valMax;
}

function racketFaces(
  frame: RacketFrame,
  face: FaceProfile,
  opts: { tracking: boolean; roi?: { x0: number; y0: number; x1: number; y1: number } },
): RacketCandidate[] {
  const { pixels, width: w, height: h } = frame;
  const x0 = opts.roi ? clamp(Math.floor(opts.roi.x0 * w), 0, w - 1) : 0;
  const y0 = opts.roi ? clamp(Math.floor(opts.roi.y0 * h), 0, h - 1) : 0;
  const x1 = opts.roi ? clamp(Math.ceil(opts.roi.x1 * w), 1, w) : w;
  const y1 = opts.roi ? clamp(Math.ceil(opts.roi.y1 * h), 1, h) : h;
  const size = w * h;
  const mask = new Uint8Array(size);
  const queue = new Int32Array(size);

  for (let y = y0; y < y1; y++) {
    const row = y * w;
    for (let x = x0; x < x1; x++) {
      const k = row + x;
      const i = k * 4;
      if (matchesFace(pixels[i], pixels[i + 1], pixels[i + 2], face)) mask[k] = 1;
    }
  }

  const minRatio = opts.tracking ? 0.24 : 0.4;
  const maxRatio = opts.tracking ? 4.2 : 2.5;
  const minFill = opts.tracking ? 0.44 : 0.5;
  const maxFill = opts.tracking ? 0.96 : 0.93;
  const minArea = opts.tracking && face.area > 0 ? face.area * 0.14 : 0;
  const maxArea = opts.tracking && face.area > 0 ? face.area * 4.2 : 0.085;
  const minPixels = opts.tracking ? 16 : 24;

  const candidates: RacketCandidate[] = [];
  for (let ySeed = y0; ySeed < y1; ySeed++) {
    for (let xSeed = x0; xSeed < x1; xSeed++) {
      const seed = ySeed * w + xSeed;
      if (!mask[seed]) continue;
      mask[seed] = 0;
      queue[0] = seed;
      let head = 0;
      let tail = 1;
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      let sx = 0;
      let sy = 0;
      while (head < tail) {
        const k = queue[head++];
        const x = k % w;
        const y = Math.floor(k / w);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        sx += x;
        sy += y;
        if (x > x0 && mask[k - 1]) { mask[k - 1] = 0; queue[tail++] = k - 1; }
        if (x < x1 - 1 && mask[k + 1]) { mask[k + 1] = 0; queue[tail++] = k + 1; }
        if (y > y0 && mask[k - w]) { mask[k - w] = 0; queue[tail++] = k - w; }
        if (y < y1 - 1 && mask[k + w]) { mask[k + w] = 0; queue[tail++] = k + w; }
      }
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const fill = tail / (bw * bh);
      const ratio = bw / bh;
      const area = tail / size;
      if (tail < minPixels || area > 0.085 || bw > w * 0.29 || bh > h * 0.46) continue;
      if (bw < 4 || bh < 4 || ratio < minRatio || ratio > maxRatio || fill < minFill || fill > maxFill) continue;
      if (!opts.tracking && (minX === 0 || maxX === w - 1 || minY === 0 || maxY === h - 1)) continue;
      if (opts.tracking && face.area > 0 && (area < minArea || area > maxArea)) continue;
      const fillScore = 1 - Math.abs(fill - 0.78) * (opts.tracking ? 0.55 : 0.72);
      candidates.push({
        x: sx / tail / w,
        y: sy / tail / h,
        area,
        bounds: { x: minX / w, y: minY / h, w: bw / w, h: bh / h },
        confidence: fillScore,
      });
    }
  }
  return candidates;
}

function heldFace(faces: RacketCandidate[], wrist: Point, aspect: number, maxGap: number) {
  const ranked: RacketCandidate[] = [];
  for (const face of faces) {
    const { x, y, w, h } = face.bounds;
    const dx = Math.max(0, x - wrist.x, wrist.x - x - w) * aspect;
    const dy = Math.max(0, y - wrist.y, wrist.y - y - h);
    const gap = Math.hypot(dx, dy);
    if (gap > maxGap) continue;
    const centerGap = Math.hypot((face.x - wrist.x) * aspect, face.y - wrist.y);
    const confidence = face.confidence - gap * 0.72 - centerGap * 0.22;
    if (confidence >= 0.46) ranked.push({ ...face, confidence });
  }
  ranked.sort((a, b) => b.confidence - a.confidence);
  if (ranked.length > 1 && ranked[0].confidence - ranked[1].confidence < 0.16) {
    return { candidate: null, ambiguous: true };
  }
  return { candidate: ranked[0] ?? null, ambiguous: false };
}

function wristRoi(wrist: Point, span: number, aspect: number) {
  const rx = clamp((span * 1.15) / aspect, 0.14, 0.26);
  const ry = clamp(span * 1.25, 0.18, 0.34);
  return { x0: wrist.x - rx, y0: wrist.y - ry, x1: wrist.x + rx, y1: wrist.y + ry };
}

function colorProfileFromHue(hue: number, area = 0): FaceProfile {
  return { kind: 'color', hue, hueTol: 0.055, satMin: 0.56, valMin: 0.16, area };
}

/** Find a calibrated front or back racket face near the gripping wrist. */
export function findRacketFace(
  frame: RacketFrame,
  profile: RacketProfile,
  wrist: Point | null,
  shoulderSpan?: number,
): (RacketCandidate & { face: RacketFaceKind }) | null {
  if (!hasWrist(wrist)) return null;
  const aspect = frame.width / frame.height;
  const span = safeSpan(shoulderSpan ?? profile.shoulderSpan);
  const colorGap = clamp(span * 1.15, 0.22, 0.34);
  const darkGap = clamp(span * 0.85, 0.16, 0.25);

  const frontFaces = racketFaces(frame, profile.front, {
    tracking: true,
    roi: profile.front.kind === 'dark' ? wristRoi(wrist, span, aspect) : undefined,
  });
  const frontPick = heldFace(frontFaces, wrist, aspect, profile.front.kind === 'dark' ? darkGap : colorGap).candidate;

  if (!profile.back) {
    return frontPick ? { ...frontPick, face: 'front' } : null;
  }

  // If the back face is colored, compare both cleanly; if dark, only check around the wrist when front isn't clearly locked.
  if (profile.back.kind === 'color') {
    const backFaces = racketFaces(frame, profile.back, { tracking: true });
    const backPick = heldFace(backFaces, wrist, aspect, colorGap).candidate;
    if (frontPick && backPick) {
      return frontPick.confidence >= backPick.confidence
        ? { ...frontPick, face: 'front' }
        : { ...backPick, face: 'back' };
    }
    if (frontPick) return { ...frontPick, face: 'front' };
    return backPick ? { ...backPick, face: 'back' } : null;
  }

  if (frontPick && frontPick.confidence >= 0.56) return { ...frontPick, face: 'front' };
  const backFaces = racketFaces(frame, profile.back, { tracking: true, roi: wristRoi(wrist, span, aspect) });
  const backPick = heldFace(backFaces, wrist, aspect, darkGap).candidate;
  if (backPick && (!frontPick || backPick.confidence > frontPick.confidence + 0.08)) {
    return { ...backPick, face: 'back' };
  }
  return frontPick ? { ...frontPick, face: 'front' } : null;
}

/** Backwards-compatible helper used by tests and single-hue callers. */
export function findRacket(
  frame: RacketFrame,
  hueOrProfile: number | RacketProfile,
  wrist: Point | null,
  profile?: RacketProfile,
): RacketCandidate | null {
  if (typeof hueOrProfile !== 'number') {
    return findRacketFace(frame, hueOrProfile, wrist);
  }
  if (!hasWrist(wrist)) return null;
  const aspect = frame.width / frame.height;
  const face = profile?.front.kind === 'color' ? profile.front : colorProfileFromHue(hueOrProfile, profile?.area ?? 0);
  const gap = clamp(safeSpan(profile?.shoulderSpan ?? 0.16) * 1.15, 0.22, 0.34);
  return heldFace(racketFaces(frame, face, { tracking: true }), wrist, aspect, gap).candidate;
}

export type CalibrationIssue = 'target' | 'shape' | 'wrist' | 'grip' | 'ambiguous' | 'front-missing';
type CalibrationResult =
  | { profile: RacketProfile; candidate: RacketCandidate & { face: RacketFaceKind }; issue: null }
  | { profile: null; candidate: null; issue: CalibrationIssue };

export function calibrateRacketFace(
  frame: RacketFrame,
  side: RacketFaceKind,
  wrist: Point | null,
  shoulderSpan: number,
  existingFront?: RacketProfile | null,
): CalibrationResult {
  if (side === 'back' && !existingFront) return { profile: null, candidate: null, issue: 'front-missing' };

  const sampled = sampleFaceProfile(frame, side);
  if (!sampled) return { profile: null, candidate: null, issue: 'target' };

  const faces = racketFaces(frame, sampled, { tracking: false }).filter(
    ({ bounds }) =>
      bounds.x <= 0.5 &&
      bounds.x + bounds.w >= 0.5 &&
      bounds.y <= 0.45 &&
      bounds.y + bounds.h >= 0.45,
  );
  if (!faces.length) return { profile: null, candidate: null, issue: 'shape' };
  if (!hasWrist(wrist)) return { profile: null, candidate: null, issue: 'wrist' };

  const span = safeSpan(shoulderSpan);
  const aspect = frame.width / frame.height;
  const { candidate, ambiguous } = heldFace(faces, wrist, aspect, clamp(span * 1.25, 0.24, 0.36));
  if (!candidate) return { profile: null, candidate: null, issue: ambiguous ? 'ambiguous' : 'grip' };

  const faceProfile: FaceProfile = { ...sampled, area: candidate.area };
  if (side === 'back' && existingFront) {
    return {
      candidate: { ...candidate, face: 'back' },
      issue: null,
      profile: { ...existingFront, back: faceProfile },
    };
  }

  return {
    candidate: { ...candidate, face: 'front' },
    issue: null,
    profile: {
      front: faceProfile,
      back: null,
      offset: {
        x: clamp((candidate.x - wrist.x) / span, -1.6, 1.6),
        y: clamp((candidate.y - wrist.y) / span, -1.8, 1.2),
      },
      hue: faceProfile.kind === 'color' ? faceProfile.hue : null,
      area: candidate.area,
      neutral: { x: candidate.x, y: candidate.y },
      reachX: clamp(span * 1.6, 0.18, 0.4),
      reachY: 0.24,
      shoulderSpan: span,
    },
  };
}

export function calibrateRacket(frame: RacketFrame, wrist: Point | null, shoulderSpan: number): CalibrationResult {
  return calibrateRacketFace(frame, 'front', wrist, shoulderSpan);
}
