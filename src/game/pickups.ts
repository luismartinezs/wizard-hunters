import type { MetaState, Pickup, RunState } from "../types";
import { pushEffect } from "./effects";

let pickupId = 1;

export const spawnGold = (run: RunState, x: number, y: number, amount: number) => {
  run.pickups.push({
    id: pickupId++,
    x,
    y,
    vx: (Math.random() - 0.5) * 40,
    vy: -Math.random() * 40,
    kind: "gold",
    value: amount,
    life: 12,
    pulled: false,
  });
};

export const spawnXp = (run: RunState, x: number, y: number, amount: number) => {
  run.pickups.push({
    id: pickupId++,
    x,
    y,
    vx: (Math.random() - 0.5) * 40,
    vy: -Math.random() * 40,
    kind: "xp",
    value: amount,
    life: 30,
    pulled: false,
  });
};

export const tickPickups = (
  run: RunState,
  meta: MetaState,
  magnetRadius: number,
  goldMult: number,
  xpMult: number,
  dt: number,
  onLevelUp: () => void,
) => {
  const p = run.player;
  for (const pk of run.pickups) {
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const d = Math.hypot(dx, dy);
    // Pickups always accelerate toward the player (stronger when close).
    const strong = pk.pulled || d < magnetRadius;
    const pullSpeed = strong ? 520 : 140;
    const targetVx = (dx / (d || 1)) * pullSpeed;
    const targetVy = (dy / (d || 1)) * pullSpeed;
    const lerp = strong ? 1 : Math.min(1, dt * 2);
    pk.vx += (targetVx - pk.vx) * lerp;
    pk.vy += (targetVy - pk.vy) * lerp;
    if (strong) pk.pulled = true;
    pk.x += pk.vx * dt;
    pk.y += pk.vy * dt;
    pk.life -= dt;
    if (d < p.radius + 10) {
      // Collected.
      pk.life = 0;
      if (pk.kind === "gold") {
        const v = pk.value * goldMult;
        run.goldEarned += v;
        meta.tracking.goldEarned += v;
        pushEffect(run, {
          kind: "text",
          x: pk.x,
          y: pk.y,
          vx: 0,
          vy: -30,
          color: "#ffcc33",
          size: 11,
          text: `+${Math.round(v)}g`,
          life: 0.5,
        });
      } else if (pk.kind === "xp") {
        const v = pk.value * xpMult;
        run.xp += v;
        while (run.xp >= run.xpToNext) {
          run.xp -= run.xpToNext;
          run.level++;
          meta.tracking.levelsReached++;
          if (run.level > meta.tracking.maxLevelReached) {
            meta.tracking.maxLevelReached = run.level;
          }
          // xp to next scales softly.
          run.xpToNext = Math.round(5 + run.level * 3 + Math.pow(run.level, 1.25));
          onLevelUp();
        }
      }
      run.pickupsThisRun++;
      meta.tracking.pickupsCollected++;
    }
  }
  run.pickups = run.pickups.filter((x) => x.life > 0);
};
