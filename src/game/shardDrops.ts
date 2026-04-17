import { DAMAGE_TYPES } from "../types";
import type { Enemy, MetaState, RunState } from "../types";

// Small chance that a kill drops a shard — but most commonly after wave 3+.
export const maybeDropShard = (
  run: RunState,
  meta: MetaState,
  e: Enemy,
): void => {
  if (run.pendingShardChoice) return;
  const baseChance = e.boss ? 1.0 : e.elite ? 0.35 : 0.01;
  const p = Math.min(0.6, baseChance + meta.stats.luck * 0.005);
  if (Math.random() < p) {
    const t = DAMAGE_TYPES[Math.floor(Math.random() * DAMAGE_TYPES.length)];
    run.pendingShardChoice = t;
    meta.trackedShards[t]++;
  }
};
