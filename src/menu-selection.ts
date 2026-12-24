export const MENU_HOLD_MS = 1500;
export const MENU_HOLD_PRESETS = [600, 900, 1200, 1500] as const;
export type MenuHoldMs = (typeof MENU_HOLD_PRESETS)[number];
export type MenuReachMode = 'standard' | 'wide';
export type MenuSettings = { holdMs: MenuHoldMs; reach: MenuReachMode };

const STORAGE_KEY = 'moon.menu.v1';
const DEFAULT_SETTINGS: MenuSettings = { holdMs: 1200, reach: 'wide' };

let cachedSettings: MenuSettings | null = null;

const validHold = (v: unknown): MenuHoldMs =>
  MENU_HOLD_PRESETS.includes(v as MenuHoldMs) ? (v as MenuHoldMs) : DEFAULT_SETTINGS.holdMs;

export function menuSettings(): MenuSettings {
  if (cachedSettings) return cachedSettings;
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null') as Partial<MenuSettings> | null;
    if (raw && typeof raw === 'object') {
      cachedSettings = {
        holdMs: validHold(raw.holdMs),
        reach: raw.reach === 'standard' ? 'standard' : 'wide',
      };
      return cachedSettings;
    }
  } catch {
    // Fallback to defaults when storage is unavailable.
  }
  cachedSettings = { ...DEFAULT_SETTINGS };
  return cachedSettings;
}

export function saveMenuSettings(patch: Partial<MenuSettings>): MenuSettings {
  const next: MenuSettings = {
    holdMs: validHold(patch.holdMs ?? menuSettings().holdMs),
    reach: (patch.reach ?? menuSettings().reach) === 'standard' ? 'standard' : 'wide',
  };
  cachedSettings = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Session preference still applies without storage.
  }
  return next;
}

type Point = { x: number; y: number };
export type MenuHold<T> = { target: T | null; anchor: Point | null; elapsed: number; fired: boolean };
export const newMenuHold = <T>(): MenuHold<T> => ({ target: null, anchor: null, elapsed: 0, fired: false });

export function menuScrollRailSize(height: number) {
  return Math.min(92, Math.max(48, height * 0.12));
}

export function menuScrollVelocity(
  point: Point | null,
  bounds: { top: number; bottom: number },
  canScrollUp: boolean,
  canScrollDown: boolean,
) {
  if (!point) return 0;
  const height = Math.max(1, bounds.bottom - bounds.top),
    rail = menuScrollRailSize(height);
  if (canScrollUp && point.y <= bounds.top + rail) {
    const depth = Math.max(0.2, Math.min(1, (bounds.top + rail - point.y) / rail));
    return -(210 + depth * 390);
  }
  if (canScrollDown && point.y >= bounds.bottom - rail) {
    const depth = Math.max(0.2, Math.min(1, (point.y - (bounds.bottom - rail)) / rail));
    return 210 + depth * 390;
  }
  return 0;
}

/**
 * Maps mirrored right-wrist coordinates onto viewport pixels.
 * - 'standard': raw [-1, +1] mapping.
 * - 'wide': comfortable living-room reach (x: [-0.66, +0.66], y: [-0.54, +0.72]) so players
 *   can reach side buttons, top tabs, and the bottom grab rail without stepping off-camera.
 */
export function menuHandPoint(
  player: { present: boolean; hands: { x: number; y: number; seen: boolean; t: number }[] },
  now: number,
  width: number,
  height: number,
  reach: MenuReachMode = 'standard',
): Point | null {
  const h = player.hands[1];
  if (!player.present || !h?.seen || now - h.t > 350 || now < h.t || !Number.isFinite(h.x + h.y)) return null;
  if (reach === 'wide') {
    const nx = (h.x + 0.66) / 1.32;
    const ny = (0.72 - h.y) / 1.26;
    return {
      x: Math.max(0, Math.min(width - 1, nx * width)),
      y: Math.max(0, Math.min(height - 1, ny * height)),
    };
  }
  return {
    x: Math.max(0, Math.min(width - 1, ((h.x + 1) * width) / 2)),
    y: Math.max(0, Math.min(height - 1, ((1 - h.y) * height) / 2)),
  };
}

/** Converts a pointer X coordinate inside a horizontal slider rail into a clamped [0, 1] ratio with easy edge snapping. */
export function railRatioFromX(x: number, left: number, width: number, edgeSnap = 0.04): number {
  const raw = (x - left) / Math.max(1, width);
  const clamped = Math.max(0, Math.min(1, raw));
  if (clamped <= edgeSnap) return 0;
  if (clamped >= 1 - edgeSnap) return 1;
  return (clamped - edgeSnap) / (1 - edgeSnap * 2);
}

export function stepMenuHold<T>(
  s: MenuHold<T>,
  target: T | null,
  point: Point | null,
  ms: number,
  holdMs: number = MENU_HOLD_MS,
) {
  const duration = Math.max(250, holdMs);
  const result = (activate: T | null = null) => ({ progress: s.fired ? 0 : s.elapsed / duration, activate, locked: s.fired });
  if (!point) {
    if (!s.fired) {
      s.target = null;
      s.anchor = null;
      s.elapsed = 0;
    }
    return result();
  }
  const moved = s.anchor ? Math.hypot(point.x - s.anchor.x, point.y - s.anchor.y) : Infinity;
  if (s.fired) {
    if (target === s.target || moved < 40) return result();
    s.fired = false;
    s.target = null;
    s.anchor = null;
  }
  if (target !== s.target || !s.anchor || moved > 32) {
    s.target = target;
    s.anchor = { ...point };
    s.elapsed = 0;
    return result();
  }
  if (!target) {
    s.elapsed = 0;
    return result();
  }
  s.elapsed = Math.min(duration, s.elapsed + Math.max(0, Math.min(50, ms)));
  if (s.elapsed >= duration) {
    s.fired = true;
    s.anchor = { ...point };
    return result(target);
  }
  return result();
}
