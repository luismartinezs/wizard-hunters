import type { EnemyDef } from "../types";

export const ENEMIES: EnemyDef[] = [
  {
    id: "grunt",
    name: "Slime",
    hp: 24,
    speed: 40,
    damage: 10,
    radius: 12,
    gold: 1,
    xp: 2,
    hue: 110,
    behavior: "walk",
  },
  {
    id: "runner",
    name: "Scout",
    hp: 16,
    speed: 85,
    damage: 8,
    radius: 10,
    gold: 2,
    xp: 3,
    hue: 30,
    behavior: "walk",
  },
  {
    id: "tank",
    name: "Golem",
    hp: 120,
    speed: 22,
    damage: 20,
    radius: 20,
    gold: 5,
    xp: 8,
    hue: 20,
    behavior: "walk",
  },
  {
    id: "shooter",
    name: "Warlock",
    hp: 40,
    speed: 28,
    damage: 14,
    radius: 13,
    gold: 4,
    xp: 5,
    hue: 280,
    behavior: "shoot",
  },
  {
    id: "swarmer",
    name: "Imp",
    hp: 8,
    speed: 100,
    damage: 5,
    radius: 7,
    gold: 1,
    xp: 1,
    hue: 0,
    behavior: "zig",
  },
  {
    id: "blinker",
    name: "Shade",
    hp: 28,
    speed: 55,
    damage: 15,
    radius: 11,
    gold: 3,
    xp: 4,
    hue: 260,
    behavior: "blink",
  },
  {
    id: "splitter",
    name: "Hive",
    hp: 60,
    speed: 35,
    damage: 10,
    radius: 15,
    gold: 4,
    xp: 4,
    hue: 140,
    behavior: "walk",
    splitInto: "swarmer",
    splitCount: 3,
  },
  {
    id: "shielder",
    name: "Bulwark",
    hp: 70,
    speed: 30,
    damage: 18,
    radius: 16,
    gold: 6,
    xp: 6,
    hue: 200,
    behavior: "walk",
    shield: 40,
  },
  {
    id: "healer",
    name: "Cleric",
    hp: 34,
    speed: 30,
    damage: 6,
    radius: 12,
    gold: 5,
    xp: 4,
    hue: 50,
    behavior: "heal",
  },
  {
    id: "bomber",
    name: "Bomber",
    hp: 30,
    speed: 70,
    damage: 30,
    radius: 12,
    gold: 4,
    xp: 5,
    hue: 10,
    behavior: "bomber",
  },
  // Boss: wave 5, 10, 15, 20, 25
  {
    id: "boss_ogre",
    name: "Ogre Warchief",
    hp: 1200,
    speed: 24,
    damage: 28,
    radius: 36,
    gold: 40,
    xp: 80,
    hue: 10,
    behavior: "walk",
    boss: true,
  },
  {
    id: "boss_hydra",
    name: "Hydra",
    hp: 2600,
    speed: 18,
    damage: 26,
    radius: 40,
    gold: 80,
    xp: 160,
    hue: 130,
    behavior: "shoot",
    boss: true,
  },
  {
    id: "boss_wraith",
    name: "Wraith King",
    hp: 5200,
    speed: 28,
    damage: 32,
    radius: 38,
    gold: 160,
    xp: 320,
    hue: 290,
    behavior: "blink",
    boss: true,
  },
  {
    id: "boss_colossus",
    name: "Colossus",
    hp: 10400,
    speed: 15,
    damage: 42,
    radius: 48,
    gold: 280,
    xp: 520,
    hue: 0,
    behavior: "walk",
    boss: true,
    shield: 400,
  },
  {
    id: "boss_archlich",
    name: "Archlich",
    hp: 22000,
    speed: 20,
    damage: 48,
    radius: 44,
    gold: 480,
    xp: 900,
    hue: 250,
    behavior: "shoot",
    boss: true,
  },
];

export const ENEMY_BY_ID: Record<string, EnemyDef> = ENEMIES.reduce(
  (acc, e) => {
    acc[e.id] = e;
    return acc;
  },
  {} as Record<string, EnemyDef>,
);

// Compose the wave roster per wave number. Returns a flat list of spawn entries to feed spawner.
export type WaveSpawn = {
  // Seconds into the wave to spawn
  at: number;
  typeId: string;
  count: number;
  formation: "line" | "arc" | "cluster" | "single";
  elite?: boolean;
};

export const WAVES: WaveSpawn[][] = [];

// Procedurally generate waves 1-25 (5 bosses). Difficulty ramps.
const pushWave = (
  idx: number,
  entries: WaveSpawn[],
  bossId?: string,
) => {
  if (bossId) {
    entries.push({ at: 4, typeId: bossId, count: 1, formation: "single" });
  }
  WAVES[idx] = entries;
};

// Wave pool for early/mid/late game.
const EARLY_POOL = ["grunt", "runner", "swarmer"];
const MID_POOL = ["grunt", "runner", "shooter", "blinker", "tank"];
const LATE_POOL = [
  "runner",
  "shooter",
  "blinker",
  "tank",
  "splitter",
  "shielder",
  "healer",
  "bomber",
];

const randomFromSeed = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

for (let w = 0; w < 30; w++) {
  const entries: WaveSpawn[] = [];
  const rng = randomFromSeed(w * 31 + 1);
  const duration = 28 + Math.min(w * 1.5, 30);
  const pool = w < 3 ? EARLY_POOL : w < 9 ? MID_POOL : LATE_POOL;
  // Sprinkle spawns
  const waves = Math.max(5, 5 + Math.floor(w * 0.9));
  for (let i = 0; i < waves; i++) {
    const t = (i / waves) * duration + rng() * 1.5;
    const type = pool[Math.floor(rng() * pool.length)];
    const count = 3 + Math.floor(rng() * (2 + Math.min(w, 6)));
    const formations: ("line" | "arc" | "cluster")[] = ["line", "arc", "cluster"];
    const formation = formations[Math.floor(rng() * formations.length)];
    entries.push({ at: t, typeId: type, count, formation });
  }
  // Add elite after wave 4
  if (w >= 4) {
    entries.push({
      at: duration * 0.7,
      typeId: LATE_POOL[Math.floor(rng() * LATE_POOL.length)],
      count: 1,
      formation: "single",
      elite: true,
    });
  }
  const bossAt = [4, 9, 14, 19, 24].indexOf(w);
  const bossIds = ["boss_ogre", "boss_hydra", "boss_wraith", "boss_colossus", "boss_archlich"];
  const boss = bossAt >= 0 ? bossIds[bossAt] : undefined;
  pushWave(w, entries, boss);
}
