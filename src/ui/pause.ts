import type { RunState } from "../types";
import { WEAPON_BY_ID } from "../data/weapons";
import { h, mount } from "./dom";
import { DAMAGE_DEFS } from "../data/damage";

type Api = {
  run: RunState;
  onResume: () => void;
  onAbandon: () => void;
};

export const renderPause = (root: HTMLElement, api: Api) => {
  const weapons = h(
    "div",
    { class: "col" },
    ...api.run.weapons.map((w) => {
      const def = WEAPON_BY_ID[w.defId];
      return h(
        "div",
        { class: "stat-row" },
        h(
          "div",
          { class: "label col" },
          h("div", { class: "name" }, `${def.name} • Lv ${w.level}`),
          h("div", { class: "sub" }, def.tagline),
          w.shards.length
            ? h(
                "div",
                { class: "sub" },
                "Shards: ",
                ...w.shards.map((s) => h("span", { class: "shard-slot filled", style: `color:${DAMAGE_DEFS[s].color}` }, s[0].toUpperCase())),
              )
            : h("div", { class: "sub" }, `Shard slots: ${w.shardSlots}`),
        ),
      );
    }),
  );

  const screen = h(
    "div",
    { class: "screen translucent" },
    h("div", { class: "title-row" }, h("h1", {}, "Paused")),
    h("div", { class: "panel col" }, h("h3", {}, "Active Arsenal"), weapons),
    h("div", { class: "row" },
      h("button", { class: "btn primary grow", onclick: api.onResume }, "Resume"),
      h("button", { class: "btn danger", onclick: api.onAbandon }, "Abandon"),
    ),
  );

  mount(root, screen);
};
