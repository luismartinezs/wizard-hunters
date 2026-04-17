import { POWERUPS } from "../data/powerups";
import { LEVELS } from "../data/levels";
import { WEAPONS } from "../data/weapons";
import type { MetaState } from "../types";

export type UnlockedNotice = {
  id: string;
  kind: "weapon" | "powerup" | "level";
  name: string;
};

// Check all unlockables; return anything newly unlocked this check.
export const evaluateUnlocks = (meta: MetaState): UnlockedNotice[] => {
  const notices: UnlockedNotice[] = [];
  for (const w of WEAPONS) {
    if (!w.unlock) {
      if (!meta.unlockedWeapons.includes(w.id)) meta.unlockedWeapons.push(w.id);
      continue;
    }
    if (meta.unlockedWeapons.includes(w.id)) continue;
    if (w.unlock.test(meta)) {
      meta.unlockedWeapons.push(w.id);
      notices.push({ id: w.id, kind: "weapon", name: w.name });
    }
  }
  for (const pu of POWERUPS) {
    if (!pu.unlock) {
      if (!meta.unlockedPowerups.includes(pu.id))
        meta.unlockedPowerups.push(pu.id);
      continue;
    }
    if (meta.unlockedPowerups.includes(pu.id)) continue;
    if (pu.unlock.test(meta)) {
      meta.unlockedPowerups.push(pu.id);
      notices.push({ id: pu.id, kind: "powerup", name: pu.name });
    }
  }
  for (const lv of LEVELS) {
    if (!lv.unlock) {
      if (!meta.unlockedLevels.includes(lv.id))
        meta.unlockedLevels.push(lv.id);
      continue;
    }
    if (meta.unlockedLevels.includes(lv.id)) continue;
    if (lv.unlock.test(meta)) {
      meta.unlockedLevels.push(lv.id);
      notices.push({ id: lv.id, kind: "level", name: lv.name });
    }
  }
  return notices;
};

// Ensure base unlocks exist (starter weapon).
export const ensureBaseUnlocks = (meta: MetaState) => {
  if (!meta.unlockedWeapons.includes("magic_bolt")) {
    meta.unlockedWeapons.push("magic_bolt");
  }
  if (!meta.unlockedLevels.includes("greenwood")) {
    meta.unlockedLevels.push("greenwood");
  }
};
