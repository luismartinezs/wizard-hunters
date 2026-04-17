import { POWERUP_BY_ID } from "./data/powerups";
import { applyStatBonuses, baseAttributes } from "./data/stats";
import type { Attributes, MetaState, RunState } from "./types";

export const computeAttributes = (
  meta: MetaState,
  run: RunState,
): Attributes => {
  const a = baseAttributes();
  applyStatBonuses(a, meta);
  // Apply powerup stacks.
  for (const [id, stacks] of Object.entries(run.powerups)) {
    const def = POWERUP_BY_ID[id];
    if (!def) continue;
    for (const eff of def.effects) {
      const total = eff.value * stacks;
      switch (eff.type) {
        case "damageMult":
          a.damageMult += total;
          break;
        case "attackSpeedMult":
          a.attackSpeedMult += total;
          break;
        case "critChance":
          a.critChance += total;
          break;
        case "critMult":
          a.critMult += total;
          break;
        case "maxHp":
          a.maxHp += total;
          break;
        case "hpRegen":
          a.hpRegen += total;
          break;
        case "armor":
          a.armor += total;
          break;
        case "dodge":
          a.dodge += total;
          break;
        case "area":
          a.areaMult += total;
          break;
        case "projectileSpeed":
          a.projectileSpeedMult += total;
          break;
        case "pierce":
          a.pierceBonus += total;
          break;
        case "chain":
          a.chainBonus += total;
          break;
        case "projectiles":
          a.projectilesBonus += total;
          break;
        case "duration":
          a.durationMult += total;
          break;
        case "goldFind":
          a.goldFind += total;
          break;
        case "xpGain":
          a.xpGain += total;
          break;
        case "magnet":
          a.magnetRadius += total;
          break;
        case "lifeSteal":
          a.lifeSteal += total;
          break;
        case "thorns":
          a.thorns += total;
          break;
        case "moveSpeed":
          a.moveSpeed += total;
          break;
        case "damageTypeBoost":
          if (eff.damageType) {
            a.damageTypeBoost[eff.damageType] += total;
          }
          break;
      }
    }
  }
  return a;
};

// Resolve damage multiplier contribution from damage type boosts and global damage mult.
export const damageScalar = (attrs: Attributes) => (type: keyof Attributes["damageTypeBoost"]) =>
  attrs.damageMult * (1 + attrs.damageTypeBoost[type]);
