import type {
  ActiveWeapon,
  DamageMap,
  DamageType,
  FireContext,
  Projectile,
  WeaponDef,
} from "../types";

let pid = 1;
const nextPid = () => pid++;

// Find the closest enemy to a point.
export const closestEnemy = (run: FireContext["run"], x: number, y: number) => {
  let best = null as (null | { e: (typeof run.enemies)[number]; d2: number });
  for (const e of run.enemies) {
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (!best || d2 < best.d2) best = { e, d2 };
  }
  return best?.e ?? null;
};

// Apply weapon shards to base damage by copying base totals into each shard type.
const withShards = (base: DamageMap, shards: DamageType[]): DamageMap => {
  if (shards.length === 0) return { ...base };
  const total = Object.values(base).reduce((a, b) => a + (b ?? 0), 0);
  const out: DamageMap = { ...base };
  // Each shard adds 50% of total damage as that damage type.
  for (const s of shards) {
    out[s] = (out[s] ?? 0) + total * 0.5;
  }
  return out;
};

// Scale damage by (1 + level*slope) plus attribute mults & type boosts.
const levelScale = (dmg: DamageMap, level: number, slope = 0.2): DamageMap => {
  const mult = 1 + (level - 1) * slope;
  const out: DamageMap = {};
  for (const k of Object.keys(dmg) as DamageType[]) {
    out[k] = (dmg[k] ?? 0) * mult;
  }
  return out;
};

// Spawn helper.
const spawnProj = (
  run: FireContext["run"],
  p: Omit<Projectile, "id" | "trail" | "chainedIds" | "patternT" | "originX" | "originY" | "source" | "angle" | "pulls" | "pullStrength" | "areaRadius" | "knockback" | "crit" | "homing"> &
    Partial<Pick<Projectile, "homing" | "knockback" | "areaRadius" | "pulls" | "pullStrength">>,
) => {
  const proj: Projectile = {
    id: nextPid(),
    trail: [],
    chainedIds: new Set(),
    patternT: 0,
    originX: p.x,
    originY: p.y,
    source: { ...p.damage },
    angle: Math.atan2(p.vy, p.vx),
    pulls: p.pulls ?? 0,
    pullStrength: p.pullStrength ?? 0,
    areaRadius: p.areaRadius ?? 0,
    knockback: p.knockback ?? 0,
    crit: false,
    homing: p.homing ?? 0,
    ...p,
  };
  run.projectiles.push(proj);
  return proj;
};

const fireFromPlayer = (ctx: FireContext, dmg: DamageMap, overrides: Partial<Projectile> = {}) => {
  const { run, weapon, attrs } = ctx;
  const target = closestEnemy(run, run.player.x, run.player.y);
  const angle = target
    ? Math.atan2(target.y - run.player.y, target.x - run.player.x)
    : -Math.PI / 2;
  const speed = 360 * attrs.projectileSpeedMult;
  const finalDmg = withShards(dmg, weapon.shards);
  spawnProj(run, {
    owner: "player",
    weaponId: weapon.defId,
    x: run.player.x,
    y: run.player.y - 10,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 8,
    damage: finalDmg,
    pierce: attrs.pierceBonus,
    chains: attrs.chainBonus,
    bounces: 0,
    life: 1.6 * attrs.durationMult,
    homing: 0,
    color: "#fff",
    size: 1,
    shape: "circle",
    ...(overrides as Partial<Projectile>),
  });
};

// Helper to create many projectiles in an arc spread.
const fireArc = (
  ctx: FireContext,
  count: number,
  spread: number,
  dmg: DamageMap,
  overrides: Partial<Projectile> = {},
  speed = 360,
) => {
  const { run, weapon, attrs } = ctx;
  const target = closestEnemy(run, run.player.x, run.player.y);
  const base = target
    ? Math.atan2(target.y - run.player.y, target.x - run.player.x)
    : -Math.PI / 2;
  const finalDmg = withShards(dmg, weapon.shards);
  const step = count === 1 ? 0 : spread / (count - 1);
  const start = -spread / 2;
  for (let i = 0; i < count; i++) {
    const a = base + start + step * i;
    spawnProj(run, {
      owner: "player",
      weaponId: weapon.defId,
      x: run.player.x,
      y: run.player.y - 10,
      vx: Math.cos(a) * speed * attrs.projectileSpeedMult,
      vy: Math.sin(a) * speed * attrs.projectileSpeedMult,
      radius: 6,
      damage: finalDmg,
      pierce: attrs.pierceBonus,
      chains: attrs.chainBonus,
      bounces: 0,
      life: 1.4 * attrs.durationMult,
      homing: 0,
      color: "#fff",
      size: 1,
      shape: "circle",
      patternT: 0,
      ...(overrides as Partial<Projectile>),
    });
  }
};

// -------------------- Definitions --------------------

export const WEAPONS: WeaponDef[] = [
  // 1. Starter ranged — always unlocked.
  {
    id: "magic_bolt",
    name: "Magic Bolt",
    tagline: "Auto-targets the closest foe.",
    baseDamage: { magic: 12 },
    cooldown: 0.6,
    shardSlots: 2,
    tags: ["projectile", "magic"],
    maxLevel: 8,
    levelDesc: (l) =>
      l === 1
        ? "Fires a magic bolt at the nearest foe."
        : `+25% dmg${l % 3 === 0 ? ", +1 projectile" : ""}${l === 5 ? ", +1 pierce" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale(
        { magic: 12 },
        ctx.weapon.level,
        0.25,
      );
      const extraProj = Math.floor(ctx.weapon.level / 3);
      const pierce = ctx.weapon.level >= 5 ? 1 : 0;
      if (extraProj === 0) {
        fireFromPlayer(ctx, dmg, {
          color: "#b07cff",
          size: 1.1,
          radius: 7,
          pierce: ctx.attrs.pierceBonus + pierce,
        });
      } else {
        fireArc(ctx, 1 + extraProj, 0.25 * (1 + extraProj), dmg, {
          color: "#b07cff",
          size: 1.1,
          radius: 7,
          pierce: ctx.attrs.pierceBonus + pierce,
        });
      }
    },
  },

  // 2. Fireball — explodes in AoE.
  {
    id: "fireball",
    name: "Fireball",
    tagline: "Explodes on impact, igniting.",
    baseDamage: { fire: 22 },
    cooldown: 1.4,
    shardSlots: 2,
    tags: ["projectile", "aoe", "fire"],
    maxLevel: 8,
    levelDesc: (l) =>
      l === 1
        ? "Slow projectile, exploding in a small radius and igniting."
        : `+25% dmg${l % 3 === 0 ? ", +20% blast radius" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale({ fire: 22 }, ctx.weapon.level, 0.25);
      const radius = 46 * (1 + (ctx.weapon.level - 1) * 0.08);
      fireFromPlayer(ctx, dmg, {
        color: "#ff7a2e",
        size: 1.5,
        radius: 10,
        areaRadius: radius * ctx.attrs.areaMult,
        life: 2 * ctx.attrs.durationMult,
      });
    },
    unlock: { text: "Reach wave 3.", test: (m) => m.tracking.highestWave >= 3 },
  },

  // 3. Chain Lightning — hops.
  {
    id: "chain_lightning",
    name: "Chain Lightning",
    tagline: "Strikes then jumps to nearby foes.",
    baseDamage: { lightning: 16 },
    cooldown: 1.1,
    shardSlots: 1,
    tags: ["lightning", "chain"],
    maxLevel: 8,
    levelDesc: (l) =>
      l === 1
        ? "Instant bolt, chains up to 2 times."
        : `+20% dmg${l % 2 === 0 ? ", +1 chain" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale({ lightning: 16 }, ctx.weapon.level, 0.2);
      const chains = 2 + Math.floor(ctx.weapon.level / 2) + ctx.attrs.chainBonus;
      fireFromPlayer(ctx, dmg, {
        color: "#6ad0ff",
        size: 0.9,
        radius: 6,
        chains,
        shape: "spark",
      });
    },
    unlock: { text: "Reach player level 5 in a run.", test: (m) => m.tracking.maxLevelReached >= 5 },
  },

  // 4. Frost Nova — AoE burst around player.
  {
    id: "frost_nova",
    name: "Frost Nova",
    tagline: "Freezes enemies around you.",
    baseDamage: { ice: 14 },
    cooldown: 3.5,
    shardSlots: 1,
    tags: ["ice", "aoe", "self"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Bursts cold outward. Freezes briefly."
        : `+20% dmg, +10% radius${l === 4 ? ", +0.3s freeze" : ""}`,
    fire: (ctx) => {
      const { run, weapon, attrs } = ctx;
      const radius = 140 * (1 + (weapon.level - 1) * 0.1) * attrs.areaMult;
      const dmg = levelScale({ ice: 14 }, weapon.level, 0.2);
      const final = withShards(dmg, weapon.shards);
      run.projectiles.push({
        id: nextPid(),
        owner: "player",
        weaponId: weapon.defId,
        x: run.player.x,
        y: run.player.y,
        vx: 0,
        vy: 0,
        radius,
        damage: final,
        pierce: 99,
        chains: 0,
        chainedIds: new Set(),
        bounces: 0,
        life: 0.28,
        homing: 0,
        color: "#aaf3ff",
        size: 1,
        shape: "circle",
        patternT: 0,
        originX: run.player.x,
        originY: run.player.y,
        source: { ...final },
        angle: 0,
        pulls: 0,
        pullStrength: 0,
        areaRadius: radius,
        knockback: 60,
        trail: [],
        crit: false,
        status: "freeze",
        statusTime: 0.6 + (weapon.level >= 4 ? 0.3 : 0),
      });
    },
    unlock: { text: "Kill 50 enemies with ice damage.", test: (m) => m.tracking.damageByType.ice >= 500 },
  },

  // 5. Poison Dart — stacking DoT.
  {
    id: "poison_dart",
    name: "Venom Dart",
    tagline: "Fast dart, stacks poison.",
    baseDamage: { physical: 4, poison: 10 },
    cooldown: 0.45,
    shardSlots: 2,
    tags: ["projectile", "poison"],
    maxLevel: 8,
    levelDesc: (l) =>
      l === 1
        ? "Rapid dart applying poison."
        : `+20% dmg${l % 3 === 0 ? ", +1 projectile" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale(
        { physical: 4, poison: 10 },
        ctx.weapon.level,
        0.2,
      );
      const extra = Math.floor(ctx.weapon.level / 3);
      fireArc(ctx, 1 + extra, 0.15 + extra * 0.06, dmg, {
        color: "#8cff6b",
        size: 0.8,
        radius: 5,
        shape: "triangle",
      });
    },
    unlock: { text: "Earn 200 lifetime gold.", test: (m) => m.lifetimeGold >= 200 },
  },

  // 6. Throwing Knives — multi-shot burst.
  {
    id: "knives",
    name: "Throwing Knives",
    tagline: "Spread of 3 blades causing bleed.",
    baseDamage: { physical: 8, bleed: 4 },
    cooldown: 0.9,
    shardSlots: 2,
    tags: ["projectile", "multi"],
    maxLevel: 8,
    levelDesc: (l) =>
      l === 1
        ? "Throws 3 knives in a spread."
        : `+20% dmg${l % 2 === 0 ? ", +1 knife" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale({ physical: 8, bleed: 4 }, ctx.weapon.level, 0.2);
      const n = 3 + Math.floor(ctx.weapon.level / 2);
      fireArc(ctx, n, 0.9, dmg, {
        color: "#eeeeee",
        size: 0.8,
        radius: 4,
        shape: "triangle",
        pierce: ctx.attrs.pierceBonus + 1,
      });
    },
    unlock: { text: "Reach wave 5.", test: (m) => m.tracking.highestWave >= 5 },
  },

  // 7. Boomerang — curves back.
  {
    id: "boomerang",
    name: "Glaive",
    tagline: "Thrown glaive returns to you.",
    baseDamage: { physical: 14 },
    cooldown: 1.6,
    shardSlots: 2,
    tags: ["projectile", "return"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Glaive that arcs back."
        : `+25% dmg${l === 4 ? ", +1 glaive" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale({ physical: 14 }, ctx.weapon.level, 0.25);
      const n = ctx.weapon.level >= 4 ? 2 : 1;
      fireArc(
        ctx,
        n,
        n === 1 ? 0 : 0.6,
        dmg,
        {
          color: "#c9b07a",
          size: 1,
          radius: 9,
          shape: "triangle",
          pierce: 99,
          life: 2.4 * ctx.attrs.durationMult,
          pattern: "boomerang",
        },
        260,
      );
    },
    unlock: { text: "Survive 2 minutes in a run.", test: (m) => m.tracking.minutesPlayed >= 2 },
  },

  // 8. Orbital — rotates around player continuously. Implemented as "maintained" projectile.
  {
    id: "orbital",
    name: "Orbiting Star",
    tagline: "A star orbits you, hurting all it touches.",
    baseDamage: { magic: 8 },
    cooldown: 0.4, // rate at which it re-hits
    shardSlots: 1,
    tags: ["orbit"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Orbits you, hitting enemies."
        : `+25% dmg${l % 2 === 0 ? ", +1 orbital" : ""}`,
    fire: (ctx) => {
      // Each tick sweeps all orbital positions and damages enemies nearby.
      const { run, weapon, attrs } = ctx;
      const dmg = withShards(
        levelScale({ magic: 8 }, weapon.level, 0.25),
        weapon.shards,
      );
      const count = 1 + Math.floor(weapon.level / 2);
      const r = 90 * attrs.areaMult;
      weapon.extra.phase = (weapon.extra.phase ?? 0) + 0.05;
      const phase = weapon.extra.phase;
      for (let i = 0; i < count; i++) {
        const a = phase + (i / count) * Math.PI * 2;
        const x = run.player.x + Math.cos(a) * r;
        const y = run.player.y + Math.sin(a) * r;
        run.projectiles.push({
          id: nextPid(),
          owner: "player",
          weaponId: weapon.defId,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 18,
          damage: { ...dmg },
          pierce: 99,
          chains: 0,
          chainedIds: new Set(),
          bounces: 0,
          life: 0.12,
          homing: 0,
          color: "#ffe56b",
          size: 1.1,
          shape: "circle",
          patternT: 0,
          originX: x,
          originY: y,
          source: { ...dmg },
          angle: 0,
          pulls: 0,
          pullStrength: 0,
          areaRadius: 18,
          knockback: 0,
          trail: [],
          crit: false,
        });
      }
    },
    unlock: { text: "Level up 20 times across all runs.", test: (m) => m.tracking.levelsReached >= 20 },
  },

  // 9. Laser Beam — continuous pulse.
  {
    id: "laser",
    name: "Prism Lance",
    tagline: "Fires a fast piercing beam.",
    baseDamage: { lightning: 6, magic: 6 },
    cooldown: 0.18,
    shardSlots: 1,
    tags: ["beam"],
    maxLevel: 8,
    levelDesc: (l) =>
      l === 1
        ? "Fast piercing lance."
        : `+15% dmg${l === 4 ? ", +1 pierce" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale(
        { lightning: 6, magic: 6 },
        ctx.weapon.level,
        0.15,
      );
      fireFromPlayer(ctx, dmg, {
        color: "#d7b3ff",
        size: 1.3,
        radius: 5,
        shape: "beam",
        pierce: 3 + ctx.attrs.pierceBonus + (ctx.weapon.level >= 4 ? 1 : 0),
        life: 0.6 * ctx.attrs.durationMult,
      });
    },
    unlock: { text: "Land 100 crits lifetime.", test: (m) => m.tracking.critsLanded >= 100 },
  },

  // 10. Grenade — arcs and explodes AoE with knockback.
  {
    id: "grenade",
    name: "Rune Grenade",
    tagline: "Lobbed, blasts in a large area.",
    baseDamage: { fire: 18, physical: 10 },
    cooldown: 2.2,
    shardSlots: 2,
    tags: ["aoe"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Lobs a grenade at nearest foe."
        : `+20% dmg${l % 2 === 0 ? ", +15% blast" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale(
        { fire: 18, physical: 10 },
        ctx.weapon.level,
        0.2,
      );
      fireFromPlayer(ctx, dmg, {
        color: "#ff9a3c",
        size: 1.4,
        radius: 10,
        areaRadius: 80 * ctx.attrs.areaMult,
        life: 0.9,
        shape: "circle",
        knockback: 110,
      });
    },
    unlock: { text: "Kill 100 enemies lifetime.", test: (m) => m.tracking.enemiesKilled >= 100 },
  },

  // 11. Shotgun — cone spread.
  {
    id: "shotgun",
    name: "Hex Shotgun",
    tagline: "Short-range cone blast.",
    baseDamage: { physical: 8 },
    cooldown: 1.2,
    shardSlots: 2,
    tags: ["cone"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Fires 5 pellets in a short cone."
        : `+20% dmg, +1 pellet`,
    fire: (ctx) => {
      const dmg = levelScale({ physical: 8 }, ctx.weapon.level, 0.2);
      const n = 5 + (ctx.weapon.level - 1);
      fireArc(ctx, n, 1.2, dmg, {
        color: "#ffc58a",
        size: 0.7,
        radius: 4,
        life: 0.35 * ctx.attrs.durationMult,
      }, 560);
    },
    unlock: { text: "Defeat first boss.", test: (m) => m.tracking.bossesKilled >= 1 },
  },

  // 12. Missiles — homing barrage.
  {
    id: "missiles",
    name: "Seeker Swarm",
    tagline: "Homing missiles.",
    baseDamage: { fire: 10, physical: 6 },
    cooldown: 1.9,
    shardSlots: 2,
    tags: ["homing"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Volley of 3 homing missiles."
        : `+20% dmg${l % 2 === 0 ? ", +1 missile" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale(
        { fire: 10, physical: 6 },
        ctx.weapon.level,
        0.2,
      );
      const n = 3 + Math.floor(ctx.weapon.level / 2);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.35;
        spawnProj(ctx.run, {
          owner: "player",
          weaponId: ctx.weapon.defId,
          x: ctx.run.player.x,
          y: ctx.run.player.y,
          vx: Math.cos(a) * 200 * ctx.attrs.projectileSpeedMult,
          vy: Math.sin(a) * 200 * ctx.attrs.projectileSpeedMult,
          radius: 6,
          damage: withShards(dmg, ctx.weapon.shards),
          pierce: ctx.attrs.pierceBonus,
          chains: 0,
          bounces: 0,
          life: 2 * ctx.attrs.durationMult,
          homing: 0.06,
          color: "#ff9a3c",
          size: 1,
          shape: "triangle",
          areaRadius: 28,
        });
      }
    },
    unlock: { text: "Earn 1000 lifetime gold.", test: (m) => m.lifetimeGold >= 1000 },
  },

  // 13. Black Hole — pulls & damages.
  {
    id: "singularity",
    name: "Singularity",
    tagline: "Creates a void that pulls enemies.",
    baseDamage: { dark: 10 },
    cooldown: 6,
    shardSlots: 1,
    tags: ["aoe", "control"],
    maxLevel: 5,
    levelDesc: (l) =>
      l === 1
        ? "Voids a spot, pulling enemies in."
        : `+25% dmg${l === 3 ? ", +pull strength" : ""}`,
    fire: (ctx) => {
      const target = closestEnemy(ctx.run, ctx.run.player.x, ctx.run.player.y);
      const ax = target ? target.x : ctx.run.player.x;
      const ay = target ? target.y - 60 : ctx.run.player.y - 160;
      const dmg = levelScale({ dark: 10 }, ctx.weapon.level, 0.25);
      const final = withShards(dmg, ctx.weapon.shards);
      spawnProj(ctx.run, {
        owner: "player",
        weaponId: ctx.weapon.defId,
        x: ax,
        y: ay,
        vx: 0,
        vy: 0,
        radius: 24,
        damage: final,
        pierce: 99,
        chains: 0,
        bounces: 0,
        life: 3 * ctx.attrs.durationMult,
        homing: 0,
        color: "#c56bff",
        size: 1.5,
        shape: "circle",
        pulls: 160 * ctx.attrs.areaMult,
        pullStrength: 140 + (ctx.weapon.level >= 3 ? 60 : 0),
        areaRadius: 24,
      });
    },
    unlock: {
      text: "Kill 50 enemies with dark damage.",
      test: (m) => m.tracking.damageByType.dark >= 500,
    },
  },

  // 14. Holy Nova — damage scaled by enemies nearby.
  {
    id: "holy_nova",
    name: "Hallowed Burst",
    tagline: "Smites nearby. Stronger with more foes.",
    baseDamage: { holy: 18 },
    cooldown: 2.4,
    shardSlots: 1,
    tags: ["aoe", "holy"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Holy shockwave. +5% dmg per nearby enemy."
        : `+20% dmg${l % 2 === 0 ? ", +25% radius" : ""}`,
    fire: (ctx) => {
      const radius = 120 * (1 + (ctx.weapon.level - 1) * 0.12) * ctx.attrs.areaMult;
      let nearby = 0;
      for (const e of ctx.run.enemies) {
        const dx = e.x - ctx.run.player.x;
        const dy = e.y - ctx.run.player.y;
        if (dx * dx + dy * dy <= radius * radius) nearby++;
      }
      const scale = 1 + nearby * 0.05;
      const dmg = levelScale({ holy: 18 }, ctx.weapon.level, 0.2);
      for (const k of Object.keys(dmg) as DamageType[]) {
        dmg[k]! *= scale;
      }
      const final = withShards(dmg, ctx.weapon.shards);
      ctx.run.projectiles.push({
        id: nextPid(),
        owner: "player",
        weaponId: ctx.weapon.defId,
        x: ctx.run.player.x,
        y: ctx.run.player.y,
        vx: 0,
        vy: 0,
        radius,
        damage: final,
        pierce: 99,
        chains: 0,
        chainedIds: new Set(),
        bounces: 0,
        life: 0.25,
        homing: 0,
        color: "#fff1a8",
        size: 1,
        shape: "circle",
        patternT: 0,
        originX: ctx.run.player.x,
        originY: ctx.run.player.y,
        source: { ...final },
        angle: 0,
        pulls: 0,
        pullStrength: 0,
        areaRadius: radius,
        knockback: 0,
        trail: [],
        crit: false,
        status: "mark",
        statusTime: 4,
      });
    },
    unlock: { text: "Survive a full wave 8.", test: (m) => m.tracking.highestWave >= 8 },
  },

  // 15. Ricochet Orb — bounces between enemies.
  {
    id: "ricochet",
    name: "Ricochet Orb",
    tagline: "Heavy orb ricochets between foes.",
    baseDamage: { physical: 14, lightning: 6 },
    cooldown: 1.1,
    shardSlots: 2,
    tags: ["chain"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Orb bounces to 2 more enemies."
        : `+20% dmg${l % 2 === 0 ? ", +1 bounce" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale(
        { physical: 14, lightning: 6 },
        ctx.weapon.level,
        0.2,
      );
      fireFromPlayer(ctx, dmg, {
        color: "#ffe56b",
        size: 1.2,
        radius: 9,
        chains: 2 + Math.floor(ctx.weapon.level / 2) + ctx.attrs.chainBonus,
        shape: "circle",
      });
    },
    unlock: {
      text: "Land 200 crits lifetime.",
      test: (m) => m.tracking.critsLanded >= 200,
    },
  },

  // 16. Thorn Aura — passive damaging aura.
  {
    id: "thorn_aura",
    name: "Thorn Aura",
    tagline: "Damages any foe near you.",
    baseDamage: { physical: 4, bleed: 2 },
    cooldown: 0.2,
    shardSlots: 1,
    tags: ["aura"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Constantly hurts nearby enemies."
        : `+20% dmg${l % 2 === 0 ? ", +10% radius" : ""}`,
    fire: (ctx) => {
      const { run, weapon, attrs } = ctx;
      const dmg = withShards(
        levelScale({ physical: 4, bleed: 2 }, weapon.level, 0.2),
        weapon.shards,
      );
      const r = 80 * (1 + (weapon.level - 1) * 0.06) * attrs.areaMult;
      run.projectiles.push({
        id: nextPid(),
        owner: "player",
        weaponId: weapon.defId,
        x: run.player.x,
        y: run.player.y,
        vx: 0,
        vy: 0,
        radius: r,
        damage: dmg,
        pierce: 99,
        chains: 0,
        chainedIds: new Set(),
        bounces: 0,
        life: 0.1,
        homing: 0,
        color: "#a32222",
        size: 1,
        shape: "circle",
        patternT: 0,
        originX: run.player.x,
        originY: run.player.y,
        source: { ...dmg },
        angle: 0,
        pulls: 0,
        pullStrength: 0,
        areaRadius: r,
        knockback: 0,
        trail: [],
        crit: false,
      });
    },
    unlock: {
      text: "Stack 10 levels of Vitality.",
      test: (m) => m.stats.vitality >= 10,
    },
  },

  // 17. Piercing Arrow — line-piercer with high single-target.
  {
    id: "piercer",
    name: "Piercing Arrow",
    tagline: "Flies straight through all it hits.",
    baseDamage: { physical: 22 },
    cooldown: 0.9,
    shardSlots: 2,
    tags: ["projectile", "pierce"],
    maxLevel: 6,
    levelDesc: (l) =>
      l === 1
        ? "Straight-line piercing arrow."
        : `+25% dmg${l % 2 === 0 ? ", +1 pierce" : ""}`,
    fire: (ctx) => {
      const dmg = levelScale({ physical: 22 }, ctx.weapon.level, 0.25);
      fireFromPlayer(ctx, dmg, {
        color: "#ffffff",
        size: 1,
        radius: 5,
        pierce: 4 + Math.floor(ctx.weapon.level / 2) + ctx.attrs.pierceBonus,
        life: 1.2 * ctx.attrs.durationMult,
        shape: "triangle",
      });
    },
    unlock: { text: "Reach wave 10.", test: (m) => m.tracking.highestWave >= 10 },
  },
];

export const WEAPON_BY_ID: Record<string, WeaponDef> = WEAPONS.reduce(
  (acc, w) => {
    acc[w.id] = w;
    return acc;
  },
  {} as Record<string, WeaponDef>,
);

export const makeActiveWeapon = (def: WeaponDef): ActiveWeapon => ({
  defId: def.id,
  level: 1,
  cooldown: 0,
  baseCooldown: def.cooldown,
  shards: [],
  shardSlots: def.shardSlots,
  timer: 0,
  extra: {},
});
