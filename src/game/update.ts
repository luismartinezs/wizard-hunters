import { computeAttributes } from "../attributes";
import { WEAPON_BY_ID } from "../data/weapons";
import type { Enemy, MetaState, Projectile, RunState } from "../types";
import { hitEnemy, tickStatuses } from "./combat";
import { pushEffect, tickEffects } from "./effects";
import { spawnGold, spawnXp, tickPickups } from "./pickups";
import { FIELD_H, FIELD_W, loadWaveSpawns, makeEnemy, tickSpawner } from "./spawn";
import { WAVES } from "../data/enemies";
import { maybeDropShard } from "./shardDrops";

export type UpdateOutcome =
  | { kind: "none" }
  | { kind: "levelup" }
  | { kind: "gameover" }
  | { kind: "victory" };

export const updateRun = (
  run: RunState,
  meta: MetaState,
  dt: number,
): UpdateOutcome => {
  if (run.paused) return { kind: "none" };
  run.time += dt;
  meta.tracking.minutesPlayed += dt / 60;

  const attrs = computeAttributes(meta, run);

  // Player stats refresh — only max HP affects stored player.maxHp (hp ratio preserved).
  const prevMax = run.player.maxHp;
  if (Math.abs(prevMax - attrs.maxHp) > 0.01) {
    const ratio = run.player.hp / prevMax;
    run.player.maxHp = attrs.maxHp;
    run.player.hp = Math.min(
      attrs.maxHp,
      Math.max(ratio * attrs.maxHp, run.player.hp),
    );
  }
  run.player.hp = Math.min(
    run.player.maxHp,
    run.player.hp + attrs.hpRegen * dt,
  );
  if (run.player.invuln > 0) run.player.invuln -= dt;
  if (run.player.hitFlash > 0) run.player.hitFlash -= dt;

  // Wave progression.
  if (!run.betweenWaves) {
    tickSpawner(run, dt);
    const waveOver =
      run.waveTime >= run.waveDuration && run.enemies.length === 0;
    if (waveOver) {
      run.betweenWaves = true;
      run.waveTime = 0;
    }
  } else {
    // Cooldown between waves: spawn a gold & hp pickup and trigger next wave.
    run.waveTime += dt;
    if (run.waveTime >= 1.5) {
      run.wave++;
      // Small heal at wave break + bonus gold.
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + 20);
      if (run.wave >= WAVES.length) {
        return { kind: "victory" };
      }
      if (run.wave > meta.tracking.highestWave) {
        meta.tracking.highestWave = run.wave;
      }
      run.betweenWaves = false;
      run.waveTime = 0;
      loadWaveSpawns(run);
    }
  }

  // Fire weapons.
  let levelUpNeeded = false;
  for (const w of run.weapons) {
    const def = WEAPON_BY_ID[w.defId];
    if (!def) continue;
    w.cooldown -= dt * attrs.attackSpeedMult;
    w.timer += dt;
    if (w.cooldown <= 0) {
      def.fire({ run, weapon: w, attrs, meta, dt });
      w.cooldown += def.cooldown;
    }
  }

  // Projectile physics.
  updateProjectiles(run, meta, dt);

  // Enemy AI.
  updateEnemies(run, meta, dt, attrs.moveSpeed);

  // Collisions projectile -> enemy handled in updateProjectiles.
  // Collisions player <-> enemy handled here.
  resolvePlayerContact(run, meta, dt, attrs);

  // Remove dead enemies.
  handleDeaths(run, meta);

  // Pickups.
  const goldMult = attrs.goldFind;
  const xpMult = attrs.xpGain;
  tickPickups(run, meta, attrs.magnetRadius, goldMult, xpMult, dt, () => {
    levelUpNeeded = true;
  });

  // Effects.
  tickEffects(run, dt);

  // Screen shake decay.
  if (run.screenShake > 0) run.screenShake = Math.max(0, run.screenShake - dt * 10);

  if (run.player.hp <= 0) return { kind: "gameover" };
  if (levelUpNeeded) return { kind: "levelup" };
  return { kind: "none" };
};

const updateProjectiles = (run: RunState, meta: MetaState, dt: number) => {
  const attrs = computeAttributes(meta, run);
  const survivors: Projectile[] = [];
  for (const p of run.projectiles) {
    p.life -= dt;
    if (p.life <= 0) continue;

    // Homing.
    if (p.homing > 0) {
      let target: Enemy | null = null;
      if (p.targetId) {
        target = run.enemies.find((e) => e.id === p.targetId) ?? null;
      }
      if (!target) {
        let best = Infinity;
        for (const e of run.enemies) {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < best) {
            best = d2;
            target = e;
          }
        }
        if (target) p.targetId = target.id;
      }
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const speed = Math.hypot(p.vx, p.vy) || 1;
        p.vx += (dx / len - p.vx / speed) * speed * p.homing;
        p.vy += (dy / len - p.vy / speed) * speed * p.homing;
        // Normalize to original speed.
        const ns = Math.hypot(p.vx, p.vy) || 1;
        p.vx = (p.vx / ns) * speed;
        p.vy = (p.vy / ns) * speed;
      }
    }

    // Boomerang-pattern: arc back to player after half lifetime.
    if (p.pattern === "boomerang") {
      const total = 2.4 * attrs.durationMult;
      const half = total / 2;
      const t = total - p.life;
      if (t > half) {
        const dx = run.player.x - p.x;
        const dy = run.player.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = Math.hypot(p.vx, p.vy) || 260;
        p.vx = (dx / d) * speed;
        p.vy = (dy / d) * speed;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.trail.push({ x: p.x, y: p.y, t: p.life });
    if (p.trail.length > 8) p.trail.shift();

    // Pull nearby enemies if singularity.
    if (p.pulls > 0) {
      for (const e of run.enemies) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d < p.pulls && d > 4) {
          const force = (p.pullStrength * (1 - d / p.pulls)) * dt;
          e.x += (dx / d) * force;
          e.y += (dy / d) * force;
        }
      }
    }

    // Collision with enemies.
    let killedBy = false;
    for (const e of run.enemies) {
      if (e.hp <= 0) continue;
      if (e.hitMarks.has(p.id)) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const r = p.areaRadius > 0 ? p.areaRadius + e.radius : p.radius + e.radius;
      if (dx * dx + dy * dy <= r * r) {
        e.hitMarks.add(p.id);
        hitEnemy(run, meta, attrs, e, p);
        if (p.areaRadius > 0) {
          // Damage all other enemies within area.
          for (const other of run.enemies) {
            if (other === e || other.hp <= 0) continue;
            if (other.hitMarks.has(p.id)) continue;
            const ddx = other.x - p.x;
            const ddy = other.y - p.y;
            const rr = p.areaRadius + other.radius;
            if (ddx * ddx + ddy * ddy <= rr * rr) {
              other.hitMarks.add(p.id);
              hitEnemy(run, meta, attrs, other, p);
            }
          }
          pushEffect(run, {
            kind: "explosion",
            x: p.x,
            y: p.y,
            color: p.color,
            size: p.areaRadius,
            life: 0.35,
          });
          run.screenShake = Math.max(run.screenShake, 0.4);
        } else {
          pushEffect(run, {
            kind: "hit",
            x: e.x,
            y: e.y,
            color: p.color,
            size: 10,
            life: 0.25,
          });
        }

        // Chain to another enemy.
        if (p.chains > 0 && p.areaRadius === 0) {
          p.chains--;
          p.chainedIds.add(e.id);
          // Halve damage on chained hits.
          for (const k of Object.keys(p.damage) as (keyof typeof p.damage)[]) {
            p.damage[k] = (p.damage[k] ?? 0) * 0.7;
          }
          // Find next target.
          let best: Enemy | null = null;
          let bestD = Infinity;
          for (const other of run.enemies) {
            if (other === e || other.hp <= 0) continue;
            if (p.chainedIds.has(other.id)) continue;
            const dx2 = other.x - p.x;
            const dy2 = other.y - p.y;
            const d2 = dx2 * dx2 + dy2 * dy2;
            if (d2 < bestD && d2 < 180 * 180) {
              bestD = d2;
              best = other;
            }
          }
          if (best) {
            const dxt = best.x - p.x;
            const dyt = best.y - p.y;
            const d = Math.hypot(dxt, dyt) || 1;
            const sp = Math.hypot(p.vx, p.vy) || 420;
            p.vx = (dxt / d) * sp;
            p.vy = (dyt / d) * sp;
            e.hitMarks.delete(p.id); // allow tracking fresh id on lineage? we re-use same p.id so keep in chainedIds
            continue;
          } else {
            killedBy = true;
            break;
          }
        }

        if (p.pierce > 0) {
          p.pierce--;
          continue;
        }
        killedBy = true;
        break;
      }
    }
    // Keep orbital/aoe ticks even on no collision until life expires.
    if (!killedBy) survivors.push(p);
  }
  run.projectiles = survivors;
};

const updateEnemies = (
  run: RunState,
  meta: MetaState,
  dt: number,
  moveBoost: number,
) => {
  for (const e of run.enemies) {
    tickStatuses(run, meta, e, dt);
    if (e.flash > 0) e.flash -= dt;
    e.birth += dt;
    if (e.contactCooldown > 0) e.contactCooldown -= dt;

    const slowFactor = e.status.slow ? e.status.slow.factor : 1;
    const frozen = (e.status.freeze ?? 0) > 0;
    const speedMult = frozen ? 0 : slowFactor;

    // Behavior.
    switch (e.behavior) {
      case "walk":
        e.vy = e.speed * speedMult;
        e.vx = 0;
        break;
      case "zig":
        e.timer += dt;
        e.vy = e.speed * speedMult;
        e.vx = Math.sin(e.timer * 3 + e.id) * 60 * speedMult;
        break;
      case "shoot":
        e.timer += dt;
        e.vy = e.speed * 0.5 * speedMult;
        e.vx = Math.sin(e.timer * 1.2 + e.id) * 20 * speedMult;
        if (e.timer - e.lastAttack > 2.2 && !frozen) {
          e.lastAttack = e.timer;
          // Fire simple projectile toward player.
          const dx = run.player.x - e.x;
          const dy = run.player.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          const s = 160;
          run.projectiles.push({
            id: -e.id * 1000 - Math.floor(Math.random() * 1000),
            owner: "player",
            weaponId: "enemy",
            x: e.x,
            y: e.y,
            vx: (dx / d) * s,
            vy: (dy / d) * s,
            radius: 8,
            damage: { magic: 0 }, // sentinel - actual damage handled by separate hostile list
            pierce: 0,
            chains: 0,
            chainedIds: new Set(),
            bounces: 0,
            life: 4,
            homing: 0,
            color: "#ff7ac8",
            size: 1,
            shape: "spark",
            patternT: 0,
            originX: e.x,
            originY: e.y,
            source: {},
            angle: 0,
            pulls: 0,
            pullStrength: 0,
            areaRadius: 0,
            knockback: 0,
            trail: [],
            crit: false,
            pattern: "hostile",
          });
        }
        break;
      case "blink":
        e.timer += dt;
        if (e.timer - e.lastAttack > 2.4 && !frozen) {
          e.lastAttack = e.timer;
          // teleport closer to player (but above).
          const tx = run.player.x + (Math.random() - 0.5) * 80;
          const ty = Math.min(run.player.y - 120, e.y + 120);
          pushEffect(run, {
            kind: "ring",
            x: e.x,
            y: e.y,
            color: "#c56bff",
            size: 30,
            life: 0.2,
          });
          e.x = tx;
          e.y = ty;
          pushEffect(run, {
            kind: "ring",
            x: e.x,
            y: e.y,
            color: "#c56bff",
            size: 30,
            life: 0.2,
          });
        }
        e.vy = e.speed * speedMult;
        break;
      case "heal":
        e.vy = e.speed * 0.7 * speedMult;
        e.timer += dt;
        if (e.timer - e.lastAttack > 1.5 && !frozen) {
          e.lastAttack = e.timer;
          // Heal nearby allies.
          for (const a of run.enemies) {
            if (a === e || a.hp <= 0) continue;
            const dx = a.x - e.x;
            const dy = a.y - e.y;
            if (dx * dx + dy * dy < 120 * 120) {
              const prev = a.hp;
              a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.08);
              if (a.hp > prev + 1) {
                pushEffect(run, {
                  kind: "text",
                  x: a.x,
                  y: a.y - 12,
                  vy: -20,
                  vx: 0,
                  color: "#7cff9a",
                  size: 10,
                  text: "+",
                  life: 0.4,
                });
              }
            }
          }
        }
        break;
      case "bomber":
        e.vy = e.speed * speedMult;
        break;
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // Keep inside horizontal bounds roughly.
    if (e.x < 20) e.x = 20;
    if (e.x > FIELD_W - 20) e.x = FIELD_W - 20;
    // Enemies that breach past the player line deal heavy damage and despawn.
    if (e.y > FIELD_H - 20 && e.birth > 0.3) {
      e.hp = 0;
      run.player.hp -= 6;
      run.player.hitFlash = 0.3;
      run.screenShake = Math.max(run.screenShake, 0.5);
    }
  }
  // Knockback friction.
  for (const e of run.enemies) {
    e.vx *= 0.9;
  }
  // Use moveBoost (e.g. stat-based) symbolically (future): dodge visual.
  void moveBoost;
};

const resolvePlayerContact = (
  run: RunState,
  meta: MetaState,
  dt: number,
  attrs: ReturnType<typeof computeAttributes>,
) => {
  const p = run.player;
  // Enemy projectiles: look for ones marked pattern="hostile".
  for (const proj of run.projectiles) {
    if (proj.pattern !== "hostile") continue;
    const dx = p.x - proj.x;
    const dy = p.y - proj.y;
    if (dx * dx + dy * dy <= (p.radius + proj.radius) * (p.radius + proj.radius)) {
      damagePlayer(run, meta, attrs, 10, false);
      proj.life = 0;
    }
  }
  for (const e of run.enemies) {
    if (e.hp <= 0) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const r = p.radius + e.radius;
    if (dx * dx + dy * dy <= r * r && e.contactCooldown <= 0) {
      damagePlayer(run, meta, attrs, e.damage, e.boss);
      e.contactCooldown = 0.6;
      // Bomber suicide.
      if (e.behavior === "bomber") {
        e.hp = 0;
        pushEffect(run, {
          kind: "explosion",
          x: e.x,
          y: e.y,
          color: "#ff9a3c",
          size: 60,
          life: 0.3,
        });
      }
      // Thorns.
      if (attrs.thorns > 0) {
        e.hp -= attrs.thorns;
        pushEffect(run, {
          kind: "text",
          x: e.x,
          y: e.y - 12,
          vy: -30,
          vx: 0,
          color: "#ffb0b0",
          size: 11,
          text: Math.round(attrs.thorns).toString(),
          life: 0.4,
        });
      }
    }
  }
  void dt;
};

const damagePlayer = (
  run: RunState,
  meta: MetaState,
  attrs: ReturnType<typeof computeAttributes>,
  raw: number,
  fromBoss: boolean,
) => {
  if (run.player.invuln > 0) return;
  if (Math.random() < attrs.dodge) {
    pushEffect(run, {
      kind: "text",
      x: run.player.x,
      y: run.player.y - 26,
      vx: 0,
      vy: -30,
      color: "#aaf3ff",
      size: 11,
      text: "DODGE",
      life: 0.5,
    });
    return;
  }
  const dmg = Math.max(1, raw * (1 - Math.min(0.85, attrs.armor / (attrs.armor + 60))));
  run.player.hp -= dmg;
  run.player.invuln = 0.6;
  run.player.hitFlash = 0.2;
  run.screenShake = Math.max(run.screenShake, fromBoss ? 1.0 : 0.6);
  void meta;
};

const handleDeaths = (run: RunState, meta: MetaState) => {
  const survivors: Enemy[] = [];
  for (const e of run.enemies) {
    if (e.hp > 0) {
      survivors.push(e);
      continue;
    }
    // Enemy died.
    run.killsThisRun++;
    meta.tracking.enemiesKilled++;
    if (e.boss) {
      run.bossesThisRun++;
      meta.tracking.bossesKilled++;
      run.screenShake = Math.max(run.screenShake, 1.5);
    }
    // Drop gold & xp.
    const goldDrops = Math.max(1, Math.round(e.goldValue));
    for (let i = 0; i < (e.boss ? 5 : 1); i++) {
      spawnGold(run, e.x + (Math.random() - 0.5) * 20, e.y, goldDrops / (e.boss ? 5 : 1));
    }
    spawnXp(run, e.x, e.y, e.xpValue);
    maybeDropShard(run, meta, e);
    // Split.
    if (e.splitInto && e.splitCount) {
      for (let i = 0; i < e.splitCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const dx = Math.cos(a) * 18;
        const dy = Math.sin(a) * 18;
        const child = makeEnemy(e.splitInto, e.x + dx, e.y + dy, run.difficulty);
        survivors.push(child);
      }
    }
    pushEffect(run, {
      kind: "explosion",
      x: e.x,
      y: e.y,
      color: `hsl(${e.colorHue}, 70%, 60%)`,
      size: e.radius * 2,
      life: 0.35,
    });
  }
  run.enemies = survivors;
};

export const isOutOfBounds = (p: Projectile) =>
  p.x < -80 || p.x > FIELD_W + 80 || p.y < -80 || p.y > FIELD_H + 80;
