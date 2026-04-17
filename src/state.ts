import type { DamageType, MetaState, StatId } from "./types";
import { DAMAGE_TYPES, STAT_IDS } from "./types";

const SAVE_KEY = "wh_save_v1";

export const emptyStats = (): Record<StatId, number> =>
  STAT_IDS.reduce(
    (acc, s) => {
      acc[s] = 0;
      return acc;
    },
    {} as Record<StatId, number>,
  );

export const emptyTypeMap = (): Record<DamageType, number> =>
  DAMAGE_TYPES.reduce(
    (acc, d) => {
      acc[d] = 0;
      return acc;
    },
    {} as Record<DamageType, number>,
  );

export const freshMeta = (): MetaState => ({
  version: 1,
  gold: 0,
  lifetimeGold: 0,
  stats: emptyStats(),
  unlockedWeapons: ["magic_bolt"],
  unlockedPowerups: [],
  unlockedLevels: ["greenwood"],
  seenUnlocks: [],
  trackedShards: emptyTypeMap(),
  tracking: {
    runs: 0,
    victories: 0,
    highestWave: 0,
    enemiesKilled: 0,
    bossesKilled: 0,
    damageByType: emptyTypeMap(),
    levelsReached: 0,
    goldEarned: 0,
    critsLanded: 0,
    deathsByContact: 0,
    pickupsCollected: 0,
    killsByWeapon: {},
    perTypeTime: {},
    maxLevelReached: 0,
    minutesPlayed: 0,
  },
  settings: { volume: 1, haptics: true },
});

export const loadMeta = (): MetaState => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshMeta();
    const parsed = JSON.parse(raw) as MetaState;
    // Minimal forward-compatibility: ensure missing fields are populated.
    const base = freshMeta();
    const merged: MetaState = {
      ...base,
      ...parsed,
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      unlockedWeapons: parsed.unlockedWeapons ?? base.unlockedWeapons,
      unlockedPowerups: parsed.unlockedPowerups ?? base.unlockedPowerups,
      unlockedLevels: parsed.unlockedLevels ?? base.unlockedLevels,
      seenUnlocks: parsed.seenUnlocks ?? base.seenUnlocks,
      trackedShards: { ...base.trackedShards, ...(parsed.trackedShards ?? {}) },
      tracking: {
        ...base.tracking,
        ...(parsed.tracking ?? {}),
        damageByType: {
          ...base.tracking.damageByType,
          ...(parsed.tracking?.damageByType ?? {}),
        },
        killsByWeapon: {
          ...base.tracking.killsByWeapon,
          ...(parsed.tracking?.killsByWeapon ?? {}),
        },
        perTypeTime: {
          ...base.tracking.perTypeTime,
          ...(parsed.tracking?.perTypeTime ?? {}),
        },
      },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
    };
    if (!merged.unlockedWeapons.includes("magic_bolt"))
      merged.unlockedWeapons.push("magic_bolt");
    if (!merged.unlockedLevels.includes("greenwood"))
      merged.unlockedLevels.push("greenwood");
    return merged;
  } catch {
    return freshMeta();
  }
};

export const saveMeta = (meta: MetaState) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
  } catch {
    // ignore quota failures
  }
};

export const resetMeta = () => {
  localStorage.removeItem(SAVE_KEY);
};
