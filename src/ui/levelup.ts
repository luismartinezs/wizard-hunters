import type { Choice } from "../types";
import { choiceDesc, choiceKind, choiceTitle, isNewChoice } from "../game/choices";
import { h, mount } from "./dom";

type Api = {
  choices: Choice[];
  onPick: (c: Choice) => void;
};

export const renderLevelup = (root: HTMLElement, api: Api) => {
  const screen = h(
    "div",
    { class: "screen translucent" },
    h("div", { class: "title-row" },
      h("h1", {}, "Level Up!"),
      h("div", { class: "muted" }, "Choose one — pick wisely."),
    ),
    h("div", { class: "choice-list" },
      ...api.choices.map((c) =>
        h(
          "button",
          {
            class: `choice ${isNewChoice(c) ? "new" : ""}`,
            onclick: () => api.onPick(c),
          },
          h(
            "div",
            { class: "title" },
            h("span", {}, choiceTitle(c)),
            h("span", { class: "kind" }, choiceKind(c)),
          ),
          h("div", { class: "desc" }, choiceDesc(c)),
        ),
      ),
    ),
  );
  mount(root, screen);
};
