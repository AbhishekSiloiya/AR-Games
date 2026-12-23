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

export function findRacket(frame: RacketFrame, hue: number, wrist: Point | null, profile?: RacketProfile): RacketCandidate | null {
  if (!wrist || !Number.isFinite(wrist.x + wrist.y + hue)) return null;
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
    const distance = Math.hypot((x - wrist.x) * w / h, y - wrist.y);
    if (tail < 24 || area > .035 || bw < 5 || bh < 5 || ratio < .4 || ratio > 2.5 || fill < .5 || fill > .93 || distance > .29) continue;
    if (minX === 0 || maxX === w - 1 || minY === 0 || maxY === h - 1) continue;
    if (profile && (area < profile.area * .25 || area > profile.area * 3.5)) continue;
    candidates.push({ x, y, area, bounds: { x: minX / w, y: minY / h, w: bw / w, h: bh / h }, confidence: clamp(1 - distance * 1.3 - Math.abs(fill - .78), 0, 1) });
  }
  candidates.sort((a, b) => b.confidence - a.confidence);
  // Ambiguous same-color objects near the selected hand are not a safe source of contact.
  if (candidates.length > 1 && candidates[0].confidence - candidates[1].confidence < .18) return null;
  return candidates[0] ?? null;
}

export function calibrateRacket(frame: RacketFrame, wrist: Point | null, shoulderSpan: number): RacketProfile | null {
  const hue = sampleRacketHue(frame);
  if (hue === null) return null;
  const face = findRacket(frame, hue, wrist);
  if (!face || Math.hypot((face.x - .5) * frame.width / frame.height, face.y - .45) > .085) return null;
  return { hue, area: face.area, neutral: { x: face.x, y: face.y }, reachX: clamp(shoulderSpan * 1.6, .18, .4), reachY: .24 };
}
