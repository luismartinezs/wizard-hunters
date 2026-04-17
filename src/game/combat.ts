import { damageScalar } from "../attributes";
import type {
  Attributes,
  DamageType,
  Enemy,
  MetaState,
  Projectile,
  RunState,
  Status,
} from "../types";
import { DAMAGE_TYPES } from "../types";
import { pushEffect } from "./effects";

// Apply a hit to an enemy. Returns damage total actually dealt.
export const hitEnemy = (
  run: RunState,
  meta: MetaState,
  attrs: Attributes,
  enemy: Enemy,
  proj: Projectile,
  multiplier = 1,
): number => {
  // Calculate damage with attribute scalars & crit.
  const scalar = damageScalar(attrs);
  const isCrit = Math.random() < attrs.critChance;
  const critMult = isCrit ? attrs.critMult : 1;
  let totalRaw = 0;
  const parts: { type: DamageType; amount: number }[] = [];
  for (const k of DAMAGE_TYPES) {
    const base = proj.damage[k];
    if (!base) continue;
    const mult = scalar(k) * critMult * multiplier;
    const amount = base * mult;
    if (amount > 0) {
      parts.push({ type: k, amount });
      totalRaw += amount;
    }
  }
  if (parts.length === 0) return 0;

  // Shield soaks physical/phys-type portion first (treat all but magic as blockable).
  let dmg = totalRaw;
  if (enemy.shield && enemy.shield > 0) {
    const magicPortion = (proj.damage.magic ?? 0);
    const magicFrac = totalRaw > 0 ? magicPortion / totalRaw : 0;
    const blockable = dmg * (1 - magicFrac);
    const unblockable = dmg * magicFrac;
    const blocked = Math.min(enemy.shield, blockable);
    enemy.shield -= blocked;
    dmg = blockable - blocked + unblockable;
  }

  // Holy mark amplification.
  if (enemy.status.mark && proj.damage.holy) {
    dmg += (proj.damage.holy ?? 0) * scalar("holy") * critMult * 0.5;
    // consume mark
    enemy.status.mark = 0;
  }

  // Shock doubles dmg taken.
  if (enemy.status.shock && enemy.status.shock > 0) {
    dmg *= 1.5;
  }

  enemy.hp -= dmg;
  enemy.flash = 0.08;

  // Apply status effects based on damage types.
  const duration = attrs.durationMult;
  for (const { type, amount } of parts) {
    applyStatusFromType(enemy, type, amount, duration);
  }
  // Direct status (e.g. frost nova freeze).
  if (proj.status === "freeze") {
    enemy.status.freeze = Math.max(
      enemy.status.freeze ?? 0,
      (proj.statusTime ?? 0.6) * duration,
    );
  }
  if (proj.status === "shock") {
    enemy.status.shock = Math.max(
      enemy.status.shock ?? 0,
      (proj.statusTime ?? 2) * duration,
    );
  }
  if (proj.status === "mark") {
    enemy.status.mark = Math.max(
      enemy.status.mark ?? 0,
      (proj.statusTime ?? 3) * duration,
    );
  }

  // Knockback.
  if (proj.knockback) {
    const dx = enemy.x - proj.x;
    const dy = enemy.y - proj.y;
    const len = Math.hypot(dx, dy) || 1;
    enemy.vx += (dx / len) * proj.knockback;
    enemy.y -= (dy / len) * 4;
  }

  // Life steal.
  if (attrs.lifeSteal > 0) {
    const heal = dmg * attrs.lifeSteal;
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
  }
  // Dark damage life steal (baseline 10%).
  if ((proj.damage.dark ?? 0) > 0) {
    const darkDmg = (proj.damage.dark ?? 0) * scalar("dark") * critMult * 0.1;
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + darkDmg);
  }

  // Log crit.
  if (isCrit) {
    run.critsThisRun++;
    meta.tracking.critsLanded++;
  }

  // Damage visual text.
  pushEffect(run, {
    kind: "text",
    x: enemy.x + (Math.random() - 0.5) * 10,
    y: enemy.y - enemy.radius - 4,
    vx: 0,
    vy: -40,
    color: isCrit ? "#ffd24a" : "#fff",
    size: isCrit ? 14 : 11,
    text: Math.round(dmg).toString(),
    life: 0.6,
  });

  // Track damage by type.
  for (const { type, amount } of parts) {
    run.damageThisRunByType[type] += amount;
    meta.tracking.damageByType[type] += amount;
  }

  return dmg;
};

const applyStatusFromType = (
  enemy: Enemy,
  type: DamageType,
  amount: number,
  durationMult: number,
) => {
  switch (type) {
    case "fire": {
      const dps = amount * 0.5;
      const time = 2.2 * durationMult;
      if (!enemy.status.burn || enemy.status.burn.dps < dps) {
        enemy.status.burn = { dps, time };
      } else {
        enemy.status.burn.time = Math.max(enemy.status.burn.time, time);
      }
      break;
    }
    case "poison": {
      const existing = enemy.status.poison;
      const stacks = (existing?.stacks ?? 0) + 1;
      enemy.status.poison = {
        stacks: Math.min(stacks, 10),
        time: 3 * durationMult,
      };
      break;
    }
    case "bleed": {
      const dps = Math.max(amount * 0.3, enemy.maxHp * 0.01);
      enemy.status.bleed = {
        dps: Math.max(enemy.status.bleed?.dps ?? 0, dps),
        time: 3 * durationMult,
      };
      break;
    }
    case "ice": {
      const existing = enemy.status.slow;
      enemy.status.slow = {
        factor: Math.min(existing?.factor ?? 1, 0.55),
        time: 1.6 * durationMult,
      };
      break;
    }
    case "lightning": {
      // Lightning chains are handled at projectile level, but also apply short shock.
      enemy.status.shock = Math.max(enemy.status.shock ?? 0, 0.6 * durationMult);
      break;
    }
    case "holy": {
      // Holy leaves a mark.
      enemy.status.mark = Math.max(enemy.status.mark ?? 0, 3 * durationMult);
      break;
    }
    default:
      break;
  }
};

// Tick status effects each frame. Returns extra damage applied.
export const tickStatuses = (
  run: RunState,
  meta: MetaState,
  enemy: Enemy,
  dt: number,
) => {
  const s = enemy.status;
  if (s.freeze) {
    s.freeze -= dt;
    if (s.freeze <= 0) s.freeze = undefined;
  }
  if (s.slow) {
    s.slow.time -= dt;
    if (s.slow.time <= 0) s.slow = undefined;
  }
  if (s.shock) {
    s.shock -= dt;
    if (s.shock <= 0) s.shock = undefined;
  }
  if (s.mark !== undefined) {
    s.mark -= dt;
    if (s.mark <= 0) s.mark = undefined;
  }
  if (s.burn) {
    const amount = s.burn.dps * dt;
    enemy.hp -= amount;
    meta.tracking.damageByType.fire += amount;
    run.damageThisRunByType.fire += amount;
    s.burn.time -= dt;
    if (s.burn.time <= 0) s.burn = undefined;
  }
  if (s.poison) {
    const amount = 3 * s.poison.stacks * dt;
    enemy.hp -= amount;
    meta.tracking.damageByType.poison += amount;
    run.damageThisRunByType.poison += amount;
    s.poison.time -= dt;
    if (s.poison.time <= 0) s.poison = undefined;
  }
  if (s.bleed) {
    const amount = s.bleed.dps * dt;
    enemy.hp -= amount;
    meta.tracking.damageByType.bleed += amount;
    run.damageThisRunByType.bleed += amount;
    s.bleed.time -= dt;
    if (s.bleed.time <= 0) s.bleed = undefined;
  }
};
