import type { Attributes, DamageType, MetaState, StatId } from "../types";
import { DAMAGE_TYPES } from "../types";

type StatDef = {
  id: StatId;
  name: string;
  blurb: string;
};

export const STATS: StatDef[] = [
  {
    id: "strength",
    name: "Strength",
    blurb: "Physical & bleed damage, thorns",
  },
  {
    id: "dexterity",
    name: "Dexterity",
    blurb: "Attack speed & crit chance",
  },
  {
    id: "intelligence",
    name: "Intelligence",
    blurb: "Magic, fire, lightning, ice damage",
  },
  {
    id: "vitality",
    name: "Vitality",
    blurb: "Max HP, HP regen, armor",
  },
  {
    id: "luck",
    name: "Luck",
    blurb: "Crit damage, gold find, shard drops",
  },
  {
    id: "wisdom",
    name: "Wisdom",
    blurb: "XP gain, duration of effects",
  },
  {
    id: "focus",
    name: "Focus",
    blurb: "Projectile speed, pierce & chains",
  },
  {
    id: "agility",
    name: "Agility",
    blurb: "Dodge, move speed, magnet radius",
  },
];

// Gold cost to level up a stat from current (zero-indexed) level to level+1.
export const statCost = (currentLevel: number) =>
  Math.floor(5 + Math.pow(currentLevel, 1.45) * 3 + currentLevel * 2);

export const emptyDamageBoost = (): Record<DamageType, number> => {
  const m = {} as Record<DamageType, number>;
  for (const t of DAMAGE_TYPES) m[t] = 0;
  return m;
};

export const baseAttributes = (): Attributes => ({
  damageMult: 1,
  critChance: 0.05,
  critMult: 1.5,
  attackSpeedMult: 1,
  projectileSpeedMult: 1,
  areaMult: 1,
  durationMult: 1,
  pierceBonus: 0,
  chainBonus: 0,
  projectilesBonus: 0,
  armor: 0,
  dodge: 0,
  maxHp: 100,
  hpRegen: 0,
  lifeSteal: 0,
  thorns: 0,
  goldFind: 1,
  xpGain: 1,
  magnetRadius: 140,
  moveSpeed: 0,
  damageTypeBoost: emptyDamageBoost(),
});

// Map each stat level to attribute contributions.
export const applyStatBonuses = (a: Attributes, meta: MetaState): Attributes => {
  const s = meta.stats;
  // Strength
  a.damageTypeBoost.physical += s.strength * 0.03;
  a.damageTypeBoost.bleed += s.strength * 0.03;
  a.thorns += s.strength * 0.6;
  // Dexterity
  a.attackSpeedMult += s.dexterity * 0.025;
  a.critChance += s.dexterity * 0.007;
  // Intelligence
  a.damageTypeBoost.magic += s.intelligence * 0.03;
  a.damageTypeBoost.fire += s.intelligence * 0.025;
  a.damageTypeBoost.lightning += s.intelligence * 0.025;
  a.damageTypeBoost.ice += s.intelligence * 0.025;
  // Vitality
  a.maxHp += s.vitality * 8;
  a.hpRegen += s.vitality * 0.1;
  a.armor += s.vitality * 0.5;
  // Luck
  a.critMult += s.luck * 0.025;
  a.goldFind += s.luck * 0.04;
  // Wisdom
  a.xpGain += s.wisdom * 0.04;
  a.durationMult += s.wisdom * 0.03;
  // Focus
  a.projectileSpeedMult += s.focus * 0.03;
  a.pierceBonus += Math.floor(s.focus / 4);
  a.chainBonus += Math.floor(s.focus / 5);
  // Agility
  a.dodge += s.agility * 0.007;
  a.moveSpeed += s.agility * 0.02;
  a.magnetRadius += s.agility * 4;
  return a;
};
