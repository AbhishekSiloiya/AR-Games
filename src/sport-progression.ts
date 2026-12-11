// Shared localStorage-backed locker, unlock evaluator, and skill quest engine for Moon racket & target sports.

export type SportSkinEntry<Id extends string = string> = {
  id: Id;
  name: string;
  unlockHint: string;
};

export type SportProgressBase<Id extends string = string> = {
  v: 1;
  selectedSkin: Id;
  unlocked: Id[];
};

export type SportQuest<Progress> = {
  id: string;
  label: string;
  target: number;
  reward: string;
  value: (p: Progress) => number;
};

export type SportQuestStatus = {
  id: string;
  label: string;
  current: number;
  target: number;
  done: boolean;
  reward: string;
};

export function createSportLockerStore<
  Id extends string,
  Skin extends SportSkinEntry<Id>,
  Progress extends SportProgressBase<Id>,
>(opts: {
  storageKey: string;
  skins: readonly Skin[];
  defaultProgress: () => Progress;
  normalizeFields: (raw: Partial<Progress>, base: Progress) => Omit<Progress, 'v' | 'selectedSkin' | 'unlocked'>;
  evaluateUnlocks: (p: Progress) => Id[];
  questRules: readonly SportQuest<Progress>[];
}) {
  const starterId = opts.skins[0].id;
  const validIds = new Set<Id>(opts.skins.map((s) => s.id));

  const normalize = (raw: Partial<Progress> | null | undefined): Progress => {
    const base = opts.defaultProgress();
    if (!raw || typeof raw !== 'object') return base;
    const unlockedList = Array.isArray(raw.unlocked)
      ? raw.unlocked.filter((id): id is Id => validIds.has(id as Id))
      : [];
    if (!unlockedList.includes(starterId)) unlockedList.unshift(starterId);
    const unlocked = [...new Set(unlockedList)];
    const selectedSkin =
      raw.selectedSkin && unlocked.includes(raw.selectedSkin) ? raw.selectedSkin : unlocked[0];
    return {
      ...base,
      ...opts.normalizeFields(raw, base),
      v: 1,
      selectedSkin,
      unlocked,
    };
  };

  const load = (): Progress => {
    try {
      return normalize(JSON.parse(globalThis.localStorage?.getItem(opts.storageKey) ?? 'null'));
    } catch {
      return opts.defaultProgress();
    }
  };

  const save = (next: Progress): Progress => {
    const clean = normalize(next);
    try {
      globalThis.localStorage?.setItem(opts.storageKey, JSON.stringify(clean));
    } catch {
      // Restricted browser context; in-memory state still works.
    }
    return clean;
  };

  const selectSkin = (skinId: Id): Progress => {
    const cur = load();
    if (!cur.unlocked.includes(skinId)) return cur;
    return save({ ...cur, selectedSkin: skinId });
  };

  const activeSkin = (progress = load()): Skin =>
    opts.skins.find((s) => s.id === progress.selectedSkin) ?? opts.skins[0];

  const applyProgressUpdate = (update: (cur: Progress) => Progress): { progress: Progress; newlyUnlocked: Skin[] } => {
    const cur = load();
    const prevSet = new Set(cur.unlocked);
    const nextRaw = update(cur);
    const unlockedIds = opts.evaluateUnlocks(nextRaw);
    nextRaw.unlocked = opts.skins.map((s) => s.id).filter((id) => unlockedIds.includes(id) || id === starterId);
    const newlyUnlocked = opts.skins.filter((skin) => nextRaw.unlocked.includes(skin.id) && !prevSet.has(skin.id));
    if (newlyUnlocked.length) {
      nextRaw.selectedSkin = newlyUnlocked[newlyUnlocked.length - 1].id;
    }
    return { progress: save(nextRaw), newlyUnlocked };
  };

  const quests = (p: Progress): SportQuestStatus[] =>
    opts.questRules.map((q) => {
      const raw = Math.max(0, q.value(p));
      return {
        id: q.id,
        label: q.label,
        current: Math.min(q.target, raw),
        target: q.target,
        done: raw >= q.target,
        reward: q.reward,
      };
    });

  return { normalize, load, save, selectSkin, activeSkin, applyProgressUpdate, quests };
}
