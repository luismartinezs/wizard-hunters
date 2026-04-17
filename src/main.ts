import { WEAPON_BY_ID, makeActiveWeapon } from "./data/weapons";
import { applyChoice, generateChoices } from "./game/choices";
import { applyPlayerInput, createInput } from "./game/input";
import { render, resizeCanvas } from "./game/render";
import { loadWaveSpawns, startRun } from "./game/spawn";
import { updateRun } from "./game/update";
import { ensureBaseUnlocks, evaluateUnlocks } from "./game/unlocks";
import { loadMeta, saveMeta } from "./state";
import type { Choice, GamePhase, MetaState, RunState } from "./types";
import { renderEnd } from "./ui/end";
import { renderHud } from "./ui/hud";
import { renderLevelup } from "./ui/levelup";
import { renderMenu } from "./ui/menu";
import { renderPause } from "./ui/pause";
import { toast } from "./ui/dom";

// Entry.
const canvas = document.getElementById("game") as HTMLCanvasElement;
const uiRoot = document.getElementById("ui") as HTMLDivElement;
const ctx2d = canvas.getContext("2d", { alpha: true }) as CanvasRenderingContext2D;
ctx2d.imageSmoothingEnabled = true;

resizeCanvas(canvas);
window.addEventListener("resize", () => resizeCanvas(canvas));

let meta: MetaState = loadMeta();
ensureBaseUnlocks(meta);
evaluateUnlocks(meta);
saveMeta(meta);

let run: RunState | null = null;
let phase: GamePhase = "menu";
let pendingChoices: Choice[] = [];
let didVictory = false;

const input = createInput(canvas);

const refreshUi = () => {
  switch (phase) {
    case "menu":
      uiRoot.style.pointerEvents = "auto";
      renderMenu(uiRoot, {
        meta,
        onStart: (levelId) => startFreshRun(levelId),
        onReset: () => {
          meta = loadMeta();
          ensureBaseUnlocks(meta);
          saveMeta(meta);
          refreshUi();
        },
        rerender: refreshUi,
      });
      break;
    case "run":
      uiRoot.style.pointerEvents = "none";
      if (run) renderHud(uiRoot, run, meta, { onPause: pauseGame });
      break;
    case "levelup":
      uiRoot.style.pointerEvents = "auto";
      if (pendingChoices.length === 0 && run) {
        pendingChoices = generateChoices(run, meta);
      }
      renderLevelup(uiRoot, {
        choices: pendingChoices,
        onPick: (c) => {
          if (!run) return;
          applyChoice(run, meta, c);
          pendingChoices = [];
          // Save meta since powerup unlocks etc may mutate tracking.
          saveMeta(meta);
          phase = "run";
          refreshUi();
        },
      });
      break;
    case "pause":
      uiRoot.style.pointerEvents = "auto";
      if (!run) return;
      renderPause(uiRoot, {
        run,
        onResume: () => {
          if (run) run.paused = false;
          phase = "run";
          refreshUi();
        },
        onAbandon: () => {
          endRun(false);
        },
      });
      break;
    case "gameover":
    case "victory":
      uiRoot.style.pointerEvents = "auto";
      if (!run) return;
      renderEnd(uiRoot, {
        run,
        meta,
        victory: phase === "victory",
        onContinue: () => {
          run = null;
          phase = "menu";
          refreshUi();
        },
      });
      break;
    case "boot":
      uiRoot.style.pointerEvents = "auto";
      uiRoot.textContent = "";
      break;
  }
};

const pauseGame = () => {
  if (!run) return;
  run.paused = true;
  phase = "pause";
  refreshUi();
};

const startFreshRun = (levelId: string) => {
  run = startRun(meta, levelId, meta.unlockedWeapons);
  // Equip starter weapon only (player-only progression per run).
  const starter = WEAPON_BY_ID["magic_bolt"];
  run.weapons.push(makeActiveWeapon(starter));
  loadWaveSpawns(run);
  if (run.wave > meta.tracking.highestWave) {
    meta.tracking.highestWave = run.wave;
  }
  meta.tracking.runs++;
  saveMeta(meta);
  phase = "run";
  didVictory = false;
  refreshUi();
};

const endRun = (victory: boolean) => {
  if (!run) return;
  // Bank gold.
  const earned = Math.floor(run.goldEarned);
  meta.gold += earned;
  meta.lifetimeGold += earned;
  if (victory) meta.tracking.victories++;
  if (!victory) meta.tracking.deathsByContact++;
  // Unlock checks.
  const notices = evaluateUnlocks(meta);
  for (const n of notices) {
    toast(`${n.kind.toUpperCase()} UNLOCKED: ${n.name}`);
  }
  saveMeta(meta);
  phase = victory ? "victory" : "gameover";
  refreshUi();
};

// -------- Main loop --------
let lastTs = performance.now();
let hudTick = 0;

const frame = (ts: number) => {
  const rawDt = Math.min(0.06, (ts - lastTs) / 1000);
  lastTs = ts;

  if (phase === "run" && run) {
    applyPlayerInput(run, input, rawDt);
    const outcome = updateRun(run, meta, rawDt);
    if (outcome.kind === "levelup") {
      pendingChoices = generateChoices(run, meta);
      phase = "levelup";
      refreshUi();
    } else if (outcome.kind === "gameover") {
      endRun(false);
    } else if (outcome.kind === "victory") {
      if (!didVictory) {
        didVictory = true;
        endRun(true);
      }
    }
  }

  render({ ctx: ctx2d, canvas }, run);

  // Update HUD at ~10 Hz to avoid thrashing DOM.
  if (phase === "run" && run) {
    hudTick += rawDt;
    if (hudTick > 0.1) {
      hudTick = 0;
      renderHud(uiRoot, run, meta, { onPause: pauseGame });
    }
  }

  requestAnimationFrame(frame);
};

requestAnimationFrame(frame);
refreshUi();
