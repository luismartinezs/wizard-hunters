import type { RunState } from "../types";
import { getFieldTransform } from "./render";
import { FIELD_W } from "./spawn";

type InputState = {
  touching: boolean;
  x: number;
  y: number;
};

export const createInput = (canvas: HTMLCanvasElement) => {
  const state: InputState = { touching: false, x: FIELD_W / 2, y: 0 };

  const handle = (x: number, y: number, touching: boolean) => {
    const t = getFieldTransform(canvas);
    const fx = (x * (window.devicePixelRatio || 1) - t.ox) / t.scale;
    const fy = (y * (window.devicePixelRatio || 1) - t.oy) / t.scale;
    state.x = fx;
    state.y = fy;
    state.touching = touching;
  };

  canvas.addEventListener("touchstart", (ev) => {
    ev.preventDefault();
    const t = ev.touches[0];
    handle(t.clientX, t.clientY, true);
  });
  canvas.addEventListener("touchmove", (ev) => {
    ev.preventDefault();
    const t = ev.touches[0];
    handle(t.clientX, t.clientY, true);
  });
  canvas.addEventListener("touchend", (ev) => {
    ev.preventDefault();
    state.touching = false;
  });
  canvas.addEventListener("mousedown", (ev) => {
    handle(ev.clientX, ev.clientY, true);
  });
  canvas.addEventListener("mousemove", (ev) => {
    if (state.touching) handle(ev.clientX, ev.clientY, true);
  });
  canvas.addEventListener("mouseup", () => {
    state.touching = false;
  });
  canvas.addEventListener("mouseleave", () => {
    state.touching = false;
  });

  return state;
};

// Player can slide horizontally a bit — subtle mobility.
export const applyPlayerInput = (
  run: RunState,
  input: InputState,
  dt: number,
) => {
  if (!input.touching) return;
  const target = Math.max(40, Math.min(FIELD_W - 40, input.x));
  const dx = target - run.player.x;
  run.player.x += dx * Math.min(1, dt * 8);
};
