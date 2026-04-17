// ---- Core identifiers ----
export type DamageType =
  | "physical"
  | "fire"
  | "lightning"
  | "ice"
  | "magic"
  | "poison"
  | "bleed"
  | "holy"
  | "dark";

export const DAMAGE_TYPES: DamageType[] = [
  "physical",
  "fire",
  "lightning",
  "ice",
  "magic",
  "poison",
  "bleed",
  "holy",
  "dark",
];

export type StatId =
  | "strength"
  | "dexterity"
  | "intelligence"
  | "vitality"
  | "luck"
  | "wisdom"
  | "focus"
  | "agility";

export const STAT_IDS: StatId[] = [
  "strength",
  "dexterity",
  "intelligence",
  "vitality",
  "luck",
  "wisdom",
  "focus",
  "agility",
];

export type DamageMap = Partial<Record<DamageType, number>>;

// ---- Active status effects on enemies ----
export type Status = {
  burn?: { dps: number; time: number };
  poison?: { stacks: number; time: number };
  bleed?: { dps: number; time: number };
  freeze?: number; // remaining time (fully frozen)
  slow?: { factor: number; time: number }; // factor 0..1 (0.5 = 50% speed)
  shock?: number; // time remaining (double damage taken)
  mark?: number; // holy mark, amplifies next hit
};

// ---- Entities ----
export type Player = {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  invuln: number; // i-frames
  hitFlash: number;
};

export type Enemy = {
  id: number;
  typeId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  damage: number;
  contactCooldown: number;
  goldValue: number;
  xpValue: number;
  colorHue: number;
  status: Status;
  boss: boolean;
  elite: boolean;
  behavior: string; // controller label
  timer: number; // arbitrary behavior timer
  lastAttack: number;
  flash: number;
  birth: number;
  shield?: number; // front shield hp reducing incoming
  splitInto?: string; // enemy type spawned on death
  splitCount?: number;
  hitMarks: Set<number>; // projectile ids already damaged by (pierce)
};

export type Projectile = {
  id: number;
  owner: "player";
  weaponId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: DamageMap;
  pierce: number;
  chains: number; // remaining chains
  chainedIds: Set<number>;
  bounces: number;
  life: number; // time remaining
  homing: number; // homing strength 0..1
  targetId?: number;
  trail: { x: number; y: number; t: number }[];
  color: string;
  size: number;
  shape: "circle" | "spark" | "triangle" | "beam";
  pattern?: string; // "wave", "spiral" optional
  patternT: number;
  originX: number;
  originY: number;
  crit: boolean;
  angle: number;
  knockback: number;
  source: DamageMap; // immutable copy of original damage (for chain falloff)
  pulls: number; // black hole pull radius
  pullStrength: number;
  areaRadius: number; // AoE on hit
  status?: "freeze" | "shock" | "mark"; // special on-hit status
  statusTime?: number;
};

export type VisualEffect = {
  id: number;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  kind: "hit" | "ring" | "text" | "spark" | "explosion";
  color: string;
  size: number;
  text?: string;
  vx?: number;
  vy?: number;
};

export type Pickup = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: "gold" | "xp" | "hp" | "magnet";
  value: number;
  life: number;
  pulled: boolean;
};

// ---- Weapons / Powerups / Choices ----
export type ActiveWeapon = {
  defId: string;
  level: number;
  cooldown: number;
  baseCooldown: number;
  shards: DamageType[]; // infusions
  shardSlots: number;
  timer: number;
  extra: Record<string, number>; // weapon-specific persistent state
};

export type PowerupEffect = {
  type:
    | "damageMult"
    | "attackSpeedMult"
    | "critChance"
    | "critMult"
    | "maxHp"
    | "hpRegen"
    | "armor"
    | "dodge"
    | "area"
    | "projectileSpeed"
    | "pierce"
    | "chain"
    | "projectiles"
    | "duration"
    | "goldFind"
    | "xpGain"
    | "magnet"
    | "lifeSteal"
    | "thorns"
    | "damageTypeBoost"
    | "moveSpeed";
  value: number;
  damageType?: DamageType;
};

export type WeaponDef = {
  id: string;
  name: string;
  tagline: string;
  baseDamage: DamageMap;
  cooldown: number; // seconds
  shardSlots: number; // 0..3
  tags: string[];
  // description of level-up effect per level (1..maxLevel)
  maxLevel: number;
  levelDesc: (level: number) => string;
  unlock?: UnlockReq;
  // fire creates projectiles or applies direct effect
  fire: (ctx: FireContext) => void;
};

export type FireContext = {
  run: RunState;
  weapon: ActiveWeapon;
  attrs: Attributes;
  meta: MetaState;
  dt: number;
};

export type PowerupDef = {
  id: string;
  name: string;
  tagline: string;
  maxStacks: number;
  effects: PowerupEffect[]; // applied per stack
  weaponId?: string; // if this powerup is tied to a weapon (levels it up)
  unlock?: UnlockReq;
};

export type Choice =
  | { kind: "new-weapon"; id: string; def: WeaponDef }
  | { kind: "weapon-upgrade"; id: string; weapon: ActiveWeapon; def: WeaponDef }
  | { kind: "powerup"; id: string; def: PowerupDef; stacks: number }
  | { kind: "shard"; id: string; dmgType: DamageType }
  | { kind: "heal"; id: string; amount: number }
  | { kind: "gold"; id: string; amount: number };

// ---- Unlocks ----
export type UnlockReq = {
  text: string; // human description
  // predicate evaluated against MetaState
  test: (meta: MetaState) => boolean;
};

export type UnlockableKind = "weapon" | "powerup" | "level";
export type Unlockable = {
  id: string;
  kind: UnlockableKind;
  name: string;
  req: UnlockReq;
};

// ---- Enemies ----
export type EnemyDef = {
  id: string;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  gold: number;
  xp: number;
  hue: number;
  behavior: string;
  boss?: boolean;
  shield?: number;
  splitInto?: string;
  splitCount?: number;
};

// ---- Levels ----
export type LevelDef = {
  id: string;
  name: string;
  tagline: string;
  waves: number;
  difficultyMult: number;
  bgHue: number;
  unlock?: UnlockReq;
};

// ---- Persistent meta state ----
export type MetaState = {
  version: number;
  gold: number;
  lifetimeGold: number;
  stats: Record<StatId, number>;
  unlockedWeapons: string[];
  unlockedPowerups: string[];
  unlockedLevels: string[];
  seenUnlocks: string[];
  trackedShards: Record<DamageType, number>;
  tracking: TrackingState;
  settings: { volume: number; haptics: boolean };
};

export type TrackingState = {
  runs: number;
  victories: number;
  highestWave: number;
  enemiesKilled: number;
  bossesKilled: number;
  damageByType: Record<DamageType, number>;
  levelsReached: number;
  goldEarned: number;
  critsLanded: number;
  deathsByContact: number;
  pickupsCollected: number;
  // per weapon kills
  killsByWeapon: Record<string, number>;
  perTypeTime: Record<string, number>; // seconds used per weapon
  maxLevelReached: number;
  minutesPlayed: number;
};

// ---- Attributes derived from stats + powerups ----
export type Attributes = {
  // damage
  damageMult: number;
  critChance: number;
  critMult: number;
  attackSpeedMult: number;
  projectileSpeedMult: number;
  areaMult: number;
  durationMult: number;
  pierceBonus: number;
  chainBonus: number;
  projectilesBonus: number;
  // defense
  armor: number;
  dodge: number;
  maxHp: number;
  hpRegen: number;
  lifeSteal: number; // fraction of damage healed
  thorns: number;
  // economy
  goldFind: number;
  xpGain: number;
  magnetRadius: number;
  moveSpeed: number; // only affects dodge visuals
  // typed damage boosts
  damageTypeBoost: Record<DamageType, number>;
};

// ---- Run state ----
export type RunState = {
  levelId: string;
  time: number; // seconds since run start
  wave: number;
  waveTime: number; // time elapsed in current wave
  waveDuration: number; // wave target length
  betweenWaves: boolean;
  nextSpawnTimer: number;
  spawnQueue: SpawnEntry[];
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  effects: VisualEffect[];
  pickups: Pickup[];
  weapons: ActiveWeapon[];
  powerups: Record<string, number>; // id -> stacks
  xp: number;
  level: number;
  xpToNext: number;
  goldEarned: number;
  killsThisRun: number;
  bossesThisRun: number;
  damageThisRunByType: Record<DamageType, number>;
  shardsFound: DamageType[]; // shards to auto-equip (choices present them)
  rng: number; // seed
  pendingShardChoice: DamageType | null;
  // stats for end-screen
  startedAt: number;
  pickupsThisRun: number;
  critsThisRun: number;
  difficulty: number;
  screenShake: number;
  paused: boolean;
};

export type SpawnEntry = {
  at: number; // time in waveTime
  typeId: string;
  count: number;
  formation?: "line" | "arc" | "cluster" | "single";
  elite?: boolean;
  boss?: boolean;
};

// ---- App-level ----
export type GamePhase = "boot" | "menu" | "run" | "levelup" | "pause" | "gameover" | "victory";
