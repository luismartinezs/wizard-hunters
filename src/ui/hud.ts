import { WEAPON_BY_ID } from "../data/weapons";
import type { MetaState, RunState } from "../types";
import { h, mount } from "./dom";

type HudApi = {
  onPause: () => void;
};

export const renderHud = (
  root: HTMLElement,
  run: RunState,
  meta: MetaState,
  api: HudApi,
) => {
  const waveLabel = `Wave ${run.wave + 1}${run.betweenWaves ? " clear!" : ""}`;
  const timeSec = Math.floor(run.time);
  const m = Math.floor(timeSec / 60);
  const s = timeSec % 60;

  const chips = run.weapons.map((w) => {
    const def = WEAPON_BY_ID[w.defId];
    const shardStr = w.shards.length > 0 ? ` (${w.shards.map((s2) => s2[0].toUpperCase()).join("")})` : "";
    return h("div", { class: "chip" },
      h("span", {}, def?.name ?? w.defId),
      h("span", { class: "lvl" }, `L${w.level}`),
      w.shards.length ? h("span", { class: "muted" }, shardStr) : null,
    );
  });

  const top = h(
    "div",
    { class: "hud-top" },
    h("div", { class: "hud-stat gold" }, `${Math.floor(run.goldEarned)}g`),
    h("div", { class: "hud-stat" }, waveLabel),
    h("div", { class: "hud-stat mono" }, `${m}:${s.toString().padStart(2, "0")}`),
    h("div", { class: "hud-stat" }, `Lv ${run.level}`),
  );

  const xpPct = Math.min(100, (run.xp / run.xpToNext) * 100);
  const xp = h(
    "div",
    { class: "hud-xp" },
    h("div", { class: "bar" }, h("div", { class: "fill", style: `width:${xpPct}%` })),
  );

  const hpPct = Math.max(0, (run.player.hp / run.player.maxHp) * 100);
  const hp = h(
    "div",
    { class: "hud-hp" },
    h("div", { class: "bar" }, h("div", { class: "fill", style: `width:${hpPct}%` })),
  );

  const bottom = h(
    "div",
    { class: "hud-bottom" },
    h("button", { class: "pause-btn", onclick: api.onPause }, "Ⅱ"),
    h("div", { class: "weapon-chips" }, ...chips),
  );

  mount(root, top, xp, hp, bottom);
  void meta;
};
