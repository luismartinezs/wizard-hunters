import { LEVELS } from "../data/levels";
import { POWERUPS } from "../data/powerups";
import { STATS, statCost } from "../data/stats";
import { WEAPONS } from "../data/weapons";
import type { MetaState, StatId } from "../types";
import { h, mount, toast } from "./dom";
import { saveMeta, resetMeta } from "../state";

type Api = {
  meta: MetaState;
  onStart: (levelId: string) => void;
  onReset: () => void;
  rerender: () => void;
};

type Tab = "play" | "stats" | "weapons" | "powerups" | "levels";

let activeTab: Tab = "play";

export const renderMenu = (root: HTMLElement, api: Api) => {
  const screen = h("div", { class: "screen" });

  screen.appendChild(h("div", { class: "title-row" }, h("h1", {}, "Wizard Hunters")));

  const tabBar = h(
    "div",
    { class: "tabs" },
    ...(
      [
        ["play", "Play"],
        ["stats", "Stats"],
        ["weapons", "Weapons"],
        ["powerups", "Powerups"],
        ["levels", "Levels"],
      ] as [Tab, string][]
    ).map(([id, name]) =>
      h(
        "div",
        {
          class: `tab ${activeTab === id ? "active" : ""}`,
          onclick: () => {
            activeTab = id;
            api.rerender();
          },
        },
        name,
      ),
    ),
  );

  screen.appendChild(tabBar);

  // Top summary bar.
  const summary = h(
    "div",
    { class: "row panel" },
    h(
      "div",
      { class: "col grow" },
      h(
        "div",
        { class: "row" },
        h("span", { class: "muted" }, "Gold:"),
        h("span", { class: "gold mono" }, ` ${Math.floor(api.meta.gold)} `),
        h("span", { class: "muted" }, " • Highest wave:"),
        h("span", { class: "mono" }, ` ${api.meta.tracking.highestWave} `),
      ),
      h(
        "div",
        { class: "row muted" },
        h(
          "span",
          {},
          `Runs: ${api.meta.tracking.runs} • Kills: ${api.meta.tracking.enemiesKilled}`,
        ),
      ),
    ),
  );
  screen.appendChild(summary);

  switch (activeTab) {
    case "play":
      renderPlay(screen, api);
      break;
    case "stats":
      renderStats(screen, api);
      break;
    case "weapons":
      renderWeapons(screen, api);
      break;
    case "powerups":
      renderPowerups(screen, api);
      break;
    case "levels":
      renderLevels(screen, api);
      break;
  }

  // Footer
  const footer = h(
    "div",
    { class: "footer-bar" },
    h(
      "button",
      {
        class: "btn danger ghost",
        onclick: () => {
          if (confirm("Wipe all progress? This cannot be undone.")) {
            resetMeta();
            api.onReset();
          }
        },
      },
      "Reset Save",
    ),
  );
  screen.appendChild(footer);

  mount(root, screen);
};

const renderPlay = (root: HTMLElement, api: Api) => {
  const playable = LEVELS.filter((l) => api.meta.unlockedLevels.includes(l.id));
  const unlockedWeapons = api.meta.unlockedWeapons.length;
  const unlockedPowerups = api.meta.unlockedPowerups.length;
  const card = h(
    "div",
    { class: "panel col" },
    h("h2", {}, "Ready your grimoire"),
    h(
      "div",
      { class: "muted" },
      `Weapons unlocked: ${unlockedWeapons}/${WEAPONS.length} • Powerups: ${unlockedPowerups}/${POWERUPS.length}`,
    ),
    h(
      "div",
      { class: "col" },
      ...playable.map((lv) =>
        h(
          "button",
          {
            class: "btn primary",
            onclick: () => api.onStart(lv.id),
          },
          h("div", { class: "col" },
            h("div", {}, lv.name),
            h("div", { class: "muted", style: "font-size:12px;font-weight:500;margin-top:2px" }, `${lv.tagline} — ${lv.waves} waves`),
          ),
        ),
      ),
    ),
    playable.length === 0
      ? h("div", { class: "muted" }, "No levels unlocked — that should not happen.")
      : null,
  );
  root.appendChild(card);
};

const renderStats = (root: HTMLElement, api: Api) => {
  const panel = h(
    "div",
    { class: "panel col" },
    h("h2", {}, "Stats"),
    h("div", { class: "muted" }, "Respec is free — tune stats between runs."),
  );
  for (const s of STATS) {
    const cost = statCost(api.meta.stats[s.id]);
    const row = h(
      "div",
      { class: "stat-row" },
      h(
        "div",
        { class: "label col" },
        h("div", { class: "name" }, s.name),
        h("div", { class: "sub" }, s.blurb),
      ),
      h("div", { class: "val mono" }, String(api.meta.stats[s.id])),
      h(
        "button",
        {
          class: "circ-btn",
          disabled: api.meta.stats[s.id] <= 0,
          onclick: () => {
            if (api.meta.stats[s.id] <= 0) return;
            const prevCost = statCost(api.meta.stats[s.id] - 1);
            api.meta.stats[s.id] -= 1;
            api.meta.gold += prevCost;
            saveMeta(api.meta);
            api.rerender();
          },
        },
        "–",
      ),
      h(
        "button",
        {
          class: "circ-btn",
          disabled: api.meta.gold < cost,
          onclick: () => {
            if (api.meta.gold < cost) return;
            api.meta.gold -= cost;
            api.meta.stats[s.id] += 1;
            saveMeta(api.meta);
            api.rerender();
          },
        },
        "+",
      ),
      h("div", { class: "gold mono", style: "min-width:56px;text-align:right" }, `${cost}g`),
    );
    panel.appendChild(row);
  }
  root.appendChild(panel);
};

const renderWeapons = (root: HTMLElement, api: Api) => {
  const grid = h("div", { class: "grid" });
  for (const w of WEAPONS) {
    const unlocked = api.meta.unlockedWeapons.includes(w.id);
    const card = h(
      "div",
      { class: `card ${unlocked ? "" : "locked"}` },
      h("div", { class: "name" }, unlocked ? w.name : "???"),
      h("div", { class: "muted" }, w.tagline),
      !unlocked && w.unlock
        ? h("div", { class: "req" }, `Locked: ${w.unlock.text}`)
        : unlocked
          ? h("span", { class: "badge" }, "Unlocked")
          : null,
    );
    grid.appendChild(card);
  }
  root.appendChild(h("div", { class: "panel col" }, h("h2", {}, "Weapons"), grid));
};

const renderPowerups = (root: HTMLElement, api: Api) => {
  const grid = h("div", { class: "grid" });
  for (const p of POWERUPS) {
    const unlocked = api.meta.unlockedPowerups.includes(p.id);
    const card = h(
      "div",
      { class: `card ${unlocked ? "" : "locked"}` },
      h("div", { class: "name" }, unlocked ? p.name : "???"),
      h("div", { class: "muted" }, p.tagline),
      !unlocked && p.unlock
        ? h("div", { class: "req" }, `Locked: ${p.unlock.text}`)
        : unlocked
          ? h("span", { class: "badge" }, "Unlocked")
          : null,
    );
    grid.appendChild(card);
  }
  root.appendChild(h("div", { class: "panel col" }, h("h2", {}, "Powerups"), grid));
};

const renderLevels = (root: HTMLElement, api: Api) => {
  const grid = h("div", { class: "grid" });
  for (const l of LEVELS) {
    const unlocked = api.meta.unlockedLevels.includes(l.id);
    const card = h(
      "div",
      { class: `card ${unlocked ? "" : "locked"}` },
      h("div", { class: "name" }, unlocked ? l.name : "???"),
      h("div", { class: "muted" }, l.tagline),
      !unlocked && l.unlock
        ? h("div", { class: "req" }, `Locked: ${l.unlock.text}`)
        : unlocked
          ? h("span", { class: "badge" }, `${l.waves} waves`)
          : null,
    );
    grid.appendChild(card);
  }
  root.appendChild(h("div", { class: "panel col" }, h("h2", {}, "Levels"), grid));
};

export { toast };
