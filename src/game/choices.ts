import { POWERUPS, POWERUP_BY_ID } from "../data/powerups";
import { WEAPONS, WEAPON_BY_ID, makeActiveWeapon } from "../data/weapons";
import { DAMAGE_TYPES } from "../types";
import type {
  ActiveWeapon,
  Choice,
  MetaState,
  PowerupDef,
  RunState,
  WeaponDef,
} from "../types";

// Generate 3 choices for level-up.
export const generateChoices = (run: RunState, meta: MetaState): Choice[] => {
  const pool: Choice[] = [];

  // Weapons: new ones only if fewer than 6 weapons equipped.
  if (run.weapons.length < 6) {
    for (const w of WEAPONS) {
      if (!meta.unlockedWeapons.includes(w.id)) continue;
      if (run.weapons.some((x) => x.defId === w.id)) continue;
      pool.push({ kind: "new-weapon", id: `new_${w.id}`, def: w });
    }
  }

  // Weapon upgrades.
  for (const active of run.weapons) {
    const def = WEAPON_BY_ID[active.defId];
    if (!def) continue;
    if (active.level >= def.maxLevel) continue;
    pool.push({ kind: "weapon-upgrade", id: `up_${active.defId}`, weapon: active, def });
  }

  // Powerups.
  for (const pu of POWERUPS) {
    if (!meta.unlockedPowerups.includes(pu.id)) continue;
    const stacks = run.powerups[pu.id] ?? 0;
    if (stacks >= pu.maxStacks) continue;
    pool.push({ kind: "powerup", id: `pu_${pu.id}`, def: pu, stacks: stacks + 1 });
  }

  // Always-available fallback.
  pool.push({ kind: "heal", id: "heal", amount: 30 });
  pool.push({ kind: "gold", id: "gold", amount: 25 });

  // If there's a pending shard pickup, always include it.
  const choices: Choice[] = [];
  if (run.pendingShardChoice) {
    choices.push({
      kind: "shard",
      id: `shard_${run.pendingShardChoice}`,
      dmgType: run.pendingShardChoice,
    });
  }

  // Shuffle the pool and pick 3.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  for (const c of pool) {
    if (choices.length >= 3) break;
    choices.push(c);
  }
  while (choices.length < 3) {
    choices.push({ kind: "heal", id: `fallback_${choices.length}`, amount: 15 });
  }
  return choices;
};

// Apply a selected choice to the run.
export const applyChoice = (
  run: RunState,
  meta: MetaState,
  choice: Choice,
) => {
  switch (choice.kind) {
    case "new-weapon": {
      const w = makeActiveWeapon(choice.def);
      run.weapons.push(w);
      break;
    }
    case "weapon-upgrade": {
      choice.weapon.level++;
      break;
    }
    case "powerup": {
      const id = choice.def.id;
      run.powerups[id] = (run.powerups[id] ?? 0) + 1;
      // Fortify also heals a bit.
      if (id === "pu_hp") run.player.hp = Math.min(run.player.maxHp, run.player.hp + 20);
      break;
    }
    case "heal": {
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + choice.amount);
      break;
    }
    case "gold": {
      run.goldEarned += choice.amount;
      break;
    }
    case "shard": {
      // Insert into first weapon with open slot. Otherwise discard (keep in meta).
      const slotWeapon = run.weapons.find(
        (w) => w.shards.length < w.shardSlots,
      );
      if (slotWeapon) slotWeapon.shards.push(choice.dmgType);
      run.pendingShardChoice = null;
      break;
    }
  }
};

export const choiceTitle = (choice: Choice): string => {
  switch (choice.kind) {
    case "new-weapon":
      return choice.def.name;
    case "weapon-upgrade":
      return `${choice.def.name} • Lv ${choice.weapon.level + 1}`;
    case "powerup":
      return `${choice.def.name} (${choice.stacks}/${choice.def.maxStacks})`;
    case "shard":
      return `${choice.dmgType.toUpperCase()} Shard`;
    case "heal":
      return `Restore ${choice.amount} HP`;
    case "gold":
      return `+${choice.amount} Gold`;
  }
};

export const choiceDesc = (choice: Choice): string => {
  switch (choice.kind) {
    case "new-weapon":
      return choice.def.tagline;
    case "weapon-upgrade":
      return choice.def.levelDesc(choice.weapon.level + 1);
    case "powerup":
      return choice.def.tagline;
    case "shard":
      return "Infuse a weapon with this damage type.";
    case "heal":
      return "Small boost to keep going.";
    case "gold":
      return "Adds to your current stash.";
  }
};

export const choiceKind = (choice: Choice): string => {
  switch (choice.kind) {
    case "new-weapon":
      return "NEW WEAPON";
    case "weapon-upgrade":
      return "WEAPON UP";
    case "powerup":
      return "POWERUP";
    case "shard":
      return "SHARD";
    case "heal":
    case "gold":
      return "BONUS";
  }
};

export const isNewChoice = (choice: Choice) => choice.kind === "new-weapon";
