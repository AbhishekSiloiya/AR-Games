// Simultaneous SFX voice limiter with priority preemption so critical cues
// (damage, hit, low power, point won) never drown under rapid coin/tick spam.

export type AudioPriority = 'low' | 'normal' | 'high' | 'critical';

export const MAX_SFX_VOICES = 8;

const PRIORITY_RANK: Record<AudioPriority, number> = {
  low: 0,
  normal: 1,
  high: 2,
  critical: 3,
};

export function defaultSfxPriority(family: string): AudioPriority {
  if (family === 'impactMetal_heavy' || family === 'confirmation' || family.startsWith('jingle_')) {
    return 'critical';
  }
  if (family === 'powerUp' || family === 'impactPlate_heavy' || family === 'impactWood_heavy') {
    return 'high';
  }
  if (family === 'tick' || family === 'blip' || family === 'whoosh') {
    return 'low';
  }
  return 'normal';
}

export type VoiceDiagnostics = {
  active: number;
  maxVoices: number;
  peak: number;
  dropped: number;
  stolen: number;
};

type Entry = { id: number; rank: number; stop: () => void };

export function createVoicePool(maxVoices = MAX_SFX_VOICES) {
  const active = new Map<number, Entry>();
  let nextId = 1;
  let peak = 0;
  let dropped = 0;
  let stolen = 0;

  const stopEntry = (entry: Entry) => {
    try {
      entry.stop();
    } catch {
      // Ignore already-stopped audio nodes during cleanup.
    }
  };

  return {
    acquire(priority: AudioPriority, stop: () => void): number | null {
      const rank = PRIORITY_RANK[priority];
      if (active.size >= maxVoices) {
        let victim: Entry | null = null;
        for (const entry of active.values()) {
          if (!victim || entry.rank < victim.rank || (entry.rank === victim.rank && entry.id < victim.id)) {
            victim = entry;
          }
        }
        if (!victim || rank < victim.rank) {
          dropped++;
          return null;
        }
        active.delete(victim.id);
        stolen++;
        stopEntry(victim);
      }
      const id = nextId++;
      active.set(id, { id, rank, stop });
      if (active.size > peak) peak = active.size;
      return id;
    },
    release(id: number) {
      active.delete(id);
    },
    stopAll() {
      const list = [...active.values()];
      active.clear();
      for (const entry of list) stopEntry(entry);
    },
    resetStats() {
      peak = active.size;
      dropped = 0;
      stolen = 0;
    },
    diagnostics(): VoiceDiagnostics {
      return { active: active.size, maxVoices, peak, dropped, stolen };
    },
  };
}
