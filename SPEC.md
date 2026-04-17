# Wizard Hunters

Mobile-first hybrid tower defense in the Rogue Defense / Vampire Survivors vein.
Player stands still near the bottom, weapons auto-fire at the nearest foe,
enemies march down from the top. Almost all interaction is survive + pick
upgrades on level-up + tune meta between runs.

## Run the game

```bash
bun install
bun run dev
```

Open http://localhost:5173/ on phone or desktop browser.
On mobile, drag horizontally anywhere on the playfield to nudge the wizard.

Production build: `bun run build` then `bun run preview`.

## Tech

- Vanilla TypeScript + HTML5 Canvas (no game engine).
- Vite for dev server and bundler. Zero runtime deps.
- LocalStorage for meta-progression save.
- ~58kb gzip bundle.

## Content shipped

- 17 weapons (Magic Bolt, Fireball, Chain Lightning, Frost Nova, Venom Dart,
  Throwing Knives, Glaive, Orbiting Star, Prism Lance, Rune Grenade, Hex
  Shotgun, Seeker Swarm, Singularity, Hallowed Burst, Ricochet Orb, Thorn Aura,
  Piercing Arrow).
- 24 powerups (damage, speed, crit, HP, regen, armor, dodge, AoE, projectile
  speed, pierce, chain, duration, gold find, XP, magnet, life steal, thorns,
  five elemental damage boosts, multishot).
- 10 enemy types (Slime, Scout, Golem, Warlock, Imp, Shade, Hive Splitter,
  Bulwark, Cleric Healer, Bomber) + 5 bosses every 5 waves.
- 4 levels with increasing difficulty (Greenwood, Ashen Expanse, Frostpeak,
  Voidspire).
- 8 stats (Strength, Dexterity, Intelligence, Vitality, Luck, Wisdom, Focus,
  Agility) indirectly shaping attributes.
- 9 damage types with on-hit effects (Physical, Fire burn, Lightning chain +
  shock, Ice slow/freeze, Arcane ignore-armor, Poison stacks, Bleed %HP, Holy
  mark, Dark life-steal).
- Weapon shard slots: infuse up to 2 damage types per weapon. Shards drop from
  bosses, elites, and rarely from kills.

## Meta-progression

- Earn gold per run, banked on death/victory.
- Spend gold to raise any of 8 stats. Respec is free, refunds full cost.
- Unlock weapons/powerups/levels by hitting tracked milestones (waves
  reached, kills by damage type, crits landed, bosses beaten, lifetime gold,
  etc.).

## Files

```
src/
  main.ts            # app orchestration + game loop
  state.ts           # meta load/save
  attributes.ts      # stat + powerup → attribute resolver
  types.ts           # all types
  rng.ts             # seeded RNG helpers
  data/              # content: weapons, powerups, enemies, levels, stats, damage
  game/              # engine: spawn, update, render, combat, pickups, choices,
                     #          unlocks, shardDrops, input, effects
  ui/                # HTML overlay screens: menu, hud, levelup, pause, end
```
