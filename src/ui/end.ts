import type { MetaState, RunState } from "../types";
import { h, mount } from "./dom";

type Api = {
  run: RunState;
  meta: MetaState;
  victory: boolean;
  onContinue: () => void;
};

export const renderEnd = (root: HTMLElement, api: Api) => {
  const m = Math.floor(api.run.time / 60);
  const s = Math.floor(api.run.time % 60);
  const title = api.victory ? "Victory!" : "You Fell";
  const sub = api.victory
    ? "You cleared the levels. The realm exhales."
    : `You reached wave ${api.run.wave + 1}.`;
  const newGold = Math.floor(api.run.goldEarned);
  const screen = h(
    "div",
    { class: "screen translucent" },
    h("div", { class: "title-row" },
      h("h1", {}, title),
      h("div", { class: "muted" }, sub),
    ),
    h(
      "div",
      { class: "panel col" },
      h("h3", {}, "Run Summary"),
      h("div", { class: "row" },
        h("div", { class: "grow" }, "Time"),
        h("div", { class: "mono" }, `${m}:${s.toString().padStart(2, "0")}`),
      ),
      h("div", { class: "row" },
        h("div", { class: "grow" }, "Wave Reached"),
        h("div", { class: "mono" }, String(api.run.wave + 1)),
      ),
      h("div", { class: "row" },
        h("div", { class: "grow" }, "Kills"),
        h("div", { class: "mono" }, String(api.run.killsThisRun)),
      ),
      h("div", { class: "row" },
        h("div", { class: "grow" }, "Bosses"),
        h("div", { class: "mono" }, String(api.run.bossesThisRun)),
      ),
      h("div", { class: "row" },
        h("div", { class: "grow" }, "Crits"),
        h("div", { class: "mono" }, String(api.run.critsThisRun)),
      ),
      h("div", { class: "row" },
        h("div", { class: "grow" }, "Gold Earned"),
        h("div", { class: "gold mono" }, `+${newGold}g`),
      ),
    ),
    h("button", { class: "btn primary", onclick: api.onContinue }, "Continue"),
  );
  mount(root, screen);
};
