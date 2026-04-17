import { ENEMY_BY_ID, WAVES } from "../data/enemies";
import { LEVEL_BY_ID } from "../data/levels";
import type { Enemy, MetaState, RunState } from "../types";

let enemyId = 1;
const nextEnemyId = () => enemyId++;

// Dimensions of the virtual playfield (mapped into canvas by render layer).
export const FIELD_W = 480;
export const FIELD_H = 800;

export const makeEnemy = (
  typeId: string,
  x: number,
  y: number,
  difficulty: number,
  elite = false,
): Enemy => {
  const def = ENEMY_BY_ID[typeId];
  const hpMult = difficulty * (elite ? 2.5 : 1);
  const damMult = difficulty * (elite ? 1.4 : 1);
  const goldMult = elite ? 3 : 1;
  const hp = def.hp * hpMult;
  return {
    id: nextEnemyId(),
    typeId,
    x,
    y,
    vx: 0,
    vy: def.speed,
    hp,
    maxHp: hp,
    radius: def.radius * (elite ? 1.25 : 1),
    speed: def.speed,
    damage: def.damage * damMult,
    contactCooldown: 0,
    goldValue: def.gold * goldMult,
    xpValue: def.xp,
    colorHue: def.hue,
    status: {},
    boss: !!def.boss,
    elite,
    behavior: def.behavior,
    timer: 0,
    lastAttack: 0,
    flash: 0,
    birth: 0,
    shield: def.shield,
    splitInto: def.splitInto,
    splitCount: def.splitCount,
    hitMarks: new Set<number>(),
  };
};

export const startRun = (
  meta: MetaState,
  levelId: string,
  availableWeapons: string[],
): RunState => {
  const level = LEVEL_BY_ID[levelId];
  return {
    levelId,
    time: 0,
    wave: 0,
    waveTime: 0,
    waveDuration: 30,
    betweenWaves: false,
    nextSpawnTimer: 1.0,
    spawnQueue: [],
    player: {
      x: FIELD_W / 2,
      y: FIELD_H - 100,
      hp: 100,
      maxHp: 100,
      radius: 14,
      invuln: 1.0,
      hitFlash: 0,
    },
    enemies: [],
    projectiles: [],
    effects: [],
    pickups: [],
    weapons: [],
    powerups: {},
    xp: 0,
    level: 1,
    xpToNext: 5,
    goldEarned: 0,
    killsThisRun: 0,
    bossesThisRun: 0,
    damageThisRunByType: {
      physical: 0,
      fire: 0,
      lightning: 0,
      ice: 0,
      magic: 0,
      poison: 0,
      bleed: 0,
      holy: 0,
      dark: 0,
    },
    shardsFound: [],
    rng: Math.floor(Math.random() * 1e9),
    pendingShardChoice: null,
    startedAt: performance.now(),
    pickupsThisRun: 0,
    critsThisRun: 0,
    difficulty: level.difficultyMult,
    screenShake: 0,
    paused: false,
  };
};

// Seed spawn queue for a given wave.
export const loadWaveSpawns = (run: RunState) => {
  const idx = Math.min(run.wave, WAVES.length - 1);
  const waveDef = WAVES[idx];
  run.spawnQueue = waveDef.map((w) => ({ ...w }));
  const longest = waveDef.reduce((m, e) => Math.max(m, e.at), 0);
  run.waveDuration = Math.max(24, longest + 8);
};

// Drain spawn queue. Should be called each frame.
export const tickSpawner = (run: RunState, dt: number) => {
  if (run.betweenWaves) return;
  run.waveTime += dt;
  while (run.spawnQueue.length > 0 && run.spawnQueue[0].at <= run.waveTime) {
    const entry = run.spawnQueue.shift()!;
    spawnFormation(run, entry);
  }
};

const spawnFormation = (run: RunState, entry: ReturnType<typeof cloneEntry>) => {
  const def = ENEMY_BY_ID[entry.typeId];
  if (!def) return;
  const count = entry.count;
  const y = -20 - def.radius;
  if (entry.formation === "single" || count === 1) {
    const x = FIELD_W / 2 + (Math.random() * 200 - 100);
    run.enemies.push(
      makeEnemy(entry.typeId, x, y, run.difficulty, !!entry.elite || !!entry.boss),
    );
    return;
  }
  if (entry.formation === "line") {
    const startX = 60 + Math.random() * (FIELD_W - 120 - count * 34);
    for (let i = 0; i < count; i++) {
      run.enemies.push(
        makeEnemy(entry.typeId, startX + i * 34, y, run.difficulty, !!entry.elite),
      );
    }
  } else if (entry.formation === "arc") {
    const cx = FIELD_W / 2;
    const r = 110;
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + ((i - (count - 1) / 2) * Math.PI) / (count + 1);
      const x = cx + Math.cos(a) * r;
      const ye = y + Math.sin(a) * 40;
      run.enemies.push(
        makeEnemy(entry.typeId, x, ye, run.difficulty, !!entry.elite),
      );
    }
  } else {
    // cluster
    const cx = 60 + Math.random() * (FIELD_W - 120);
    for (let i = 0; i < count; i++) {
      run.enemies.push(
        makeEnemy(
          entry.typeId,
          cx + (Math.random() * 50 - 25),
          y + (Math.random() * 40 - 20),
          run.difficulty,
          !!entry.elite,
        ),
      );
    }
  }
};

const cloneEntry = (entry: RunState["spawnQueue"][number]) => entry;
