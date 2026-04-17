import type { RunState, VisualEffect } from "../types";

let effectId = 1;

export const pushEffect = (
  run: RunState,
  e: Omit<VisualEffect, "id" | "maxLife"> & { maxLife?: number },
) => {
  run.effects.push({
    id: effectId++,
    maxLife: e.maxLife ?? e.life,
    ...e,
  });
};

export const tickEffects = (run: RunState, dt: number) => {
  for (const e of run.effects) {
    e.life -= dt;
    if (e.vx) e.x += e.vx * dt;
    if (e.vy) e.y += e.vy * dt;
  }
  run.effects = run.effects.filter((e) => e.life > 0);
};
