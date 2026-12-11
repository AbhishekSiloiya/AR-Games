/** Compact edge recovery for sustained torso/dominant-hand loss; brief glitches stay non-blocking. */
export function tableTennisRecovery() {
  let framedSince: number | null = null;
  const state = {
    active: false,
    start(_now: number) {
      state.active = true;
      framedSince = null;
    },
    update(valid: boolean, now: number) {
      if (!state.active) return false;
      if (!valid) {
        framedSince = null;
        return false;
      }
      framedSince ??= now;
      if (now - framedSince < 350) return false;
      state.active = false;
      framedSince = null;
      return true;
    },
  };
  return state;
}
