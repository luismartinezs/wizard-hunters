import type { RunState, VisualEffect } from "../types";
import { FIELD_H, FIELD_W } from "./spawn";
import { LEVEL_BY_ID } from "../data/levels";

export const resizeCanvas = (canvas: HTMLCanvasElement) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
};

type RenderCtx = {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
};

// Compute letterboxed transform from field coords -> canvas coords.
export const getFieldTransform = (canvas: HTMLCanvasElement) => {
  const w = canvas.width;
  const h = canvas.height;
  const scale = Math.min(w / FIELD_W, h / FIELD_H);
  const fieldW = FIELD_W * scale;
  const fieldH = FIELD_H * scale;
  const ox = (w - fieldW) / 2;
  const oy = (h - fieldH) / 2;
  return { scale, ox, oy, fieldW, fieldH };
};

export const render = ({ ctx, canvas }: RenderCtx, run: RunState | null) => {
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  if (!run) {
    ctx.restore();
    return;
  }

  const level = LEVEL_BY_ID[run.levelId];
  const t = getFieldTransform(canvas);
  const shakeX = (Math.random() - 0.5) * run.screenShake * 10 * t.scale;
  const shakeY = (Math.random() - 0.5) * run.screenShake * 10 * t.scale;
  ctx.translate(t.ox + shakeX, t.oy + shakeY);
  ctx.scale(t.scale, t.scale);

  // Backdrop.
  const bgHue = level.bgHue;
  const grd = ctx.createLinearGradient(0, 0, 0, FIELD_H);
  grd.addColorStop(0, `hsl(${bgHue}, 45%, 8%)`);
  grd.addColorStop(1, `hsl(${(bgHue + 30) % 360}, 30%, 4%)`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);

  // Parallax stars.
  const starSeed = Math.floor(run.time * 10);
  ctx.globalAlpha = 0.8;
  for (let i = 0; i < 60; i++) {
    const x = (i * 97 + starSeed * 0.1) % FIELD_W;
    const y = (i * 53 + run.time * (20 + (i % 3) * 40)) % FIELD_H;
    const size = (i % 3) + 1;
    ctx.fillStyle = i % 5 === 0 ? "#cfc7ff" : "#ffffff";
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;

  // Danger line near player.
  ctx.strokeStyle = "rgba(255, 80, 80, 0.18)";
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(0, FIELD_H - 70);
  ctx.lineTo(FIELD_W, FIELD_H - 70);
  ctx.stroke();
  ctx.setLineDash([]);

  // Pickups.
  for (const pk of run.pickups) {
    if (pk.kind === "gold") {
      ctx.fillStyle = "#ffcc33";
      ctx.shadowColor = "#ffcc33";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = "#3af";
      ctx.shadowColor = "#3af";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Projectiles.
  for (const p of run.projectiles) {
    if (p.areaRadius > 0 && p.shape === "circle" && p.life > 0.15) {
      ctx.fillStyle = p.color + "26";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.areaRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color + "88";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Trail.
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2 * p.size;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    for (let i = 0; i < p.trail.length; i++) {
      const t0 = p.trail[i];
      if (i === 0) ctx.moveTo(t0.x, t0.y);
      else ctx.lineTo(t0.x, t0.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Body.
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    if (p.shape === "circle") {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (p.areaRadius > 0 ? 0.4 : 1), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "triangle") {
      const a = p.angle;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(p.radius, 0);
      ctx.lineTo(-p.radius * 0.8, p.radius * 0.7);
      ctx.lineTo(-p.radius * 0.8, -p.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.shape === "spark") {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + run.time * 8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * p.radius * 1.6, p.y + Math.sin(a) * p.radius * 1.6);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (p.shape === "beam") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      const L = 30;
      ctx.fillStyle = p.color;
      ctx.fillRect(-L, -p.radius * 0.8, L * 2, p.radius * 1.6);
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  // Enemies.
  for (const e of run.enemies) {
    const hue = e.colorHue;
    const flash = e.flash > 0 ? 1 : 0;
    const frozen = (e.status.freeze ?? 0) > 0;
    const mark = (e.status.mark ?? 0) > 0;
    ctx.save();
    ctx.translate(e.x, e.y);
    // Body.
    ctx.fillStyle = flash
      ? "#fff"
      : frozen
        ? `hsl(${hue}, 20%, 70%)`
        : `hsl(${hue}, 55%, 55%)`;
    ctx.strokeStyle = e.elite ? "#ffe56b" : "#00000055";
    ctx.lineWidth = e.elite ? 3 : 1;
    ctx.beginPath();
    if (e.boss) {
      // Crown shape.
      ctx.moveTo(-e.radius, e.radius * 0.8);
      ctx.lineTo(-e.radius, -e.radius * 0.2);
      ctx.lineTo(-e.radius * 0.6, -e.radius * 0.8);
      ctx.lineTo(-e.radius * 0.2, -e.radius * 0.2);
      ctx.lineTo(e.radius * 0.2, -e.radius * 0.8);
      ctx.lineTo(e.radius * 0.6, -e.radius * 0.2);
      ctx.lineTo(e.radius, -e.radius * 0.8);
      ctx.lineTo(e.radius, e.radius * 0.8);
      ctx.closePath();
    } else if (e.behavior === "shoot") {
      ctx.moveTo(0, -e.radius);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
      }
      ctx.closePath();
    } else if (e.behavior === "blink") {
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius, 0);
      ctx.lineTo(0, e.radius);
      ctx.lineTo(-e.radius, 0);
      ctx.closePath();
    } else {
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Shield indicator.
    if (e.shield && e.shield > 0) {
      ctx.strokeStyle = "#6cf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, -Math.PI, 0);
      ctx.stroke();
    }

    // Ice overlay.
    if (frozen) {
      ctx.fillStyle = "rgba(200, 240, 255, 0.35)";
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Holy mark.
    if (mark) {
      ctx.strokeStyle = "#fff1a8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -e.radius - 6, 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // HP bar for bigger enemies.
    if (e.boss || e.elite || e.maxHp > 50) {
      const ratio = Math.max(0, e.hp / e.maxHp);
      const w = e.boss ? 60 : 28;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w, 4);
      ctx.fillStyle = e.boss ? "#ffaaaa" : "#ffdd88";
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w * ratio, 4);
    }
  }

  // Player.
  const p = run.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(0, p.radius + 6, p.radius, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = p.hitFlash > 0 ? "#fff" : "#7c5cff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Little staff/head.
  ctx.fillStyle = "#ffe56b";
  ctx.beginPath();
  ctx.arc(p.radius + 4, -p.radius - 4, 3, 0, Math.PI * 2);
  ctx.fill();
  // Invuln pulse.
  if (p.invuln > 0) {
    ctx.strokeStyle = "rgba(200,200,255,0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 4 + Math.sin(run.time * 20) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Effects.
  for (const e of run.effects) {
    renderEffect(ctx, e);
  }

  ctx.restore();
};

const renderEffect = (ctx: CanvasRenderingContext2D, e: VisualEffect) => {
  const a = Math.max(0, e.life / e.maxLife);
  switch (e.kind) {
    case "hit": {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (1 - a + 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case "ring": {
      ctx.strokeStyle = e.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (1 - a), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case "explosion": {
      const radius = e.size * (1 - a);
      ctx.fillStyle = e.color;
      ctx.globalAlpha = a * 0.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case "text": {
      ctx.font = `700 ${e.size}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = e.color;
      ctx.globalAlpha = a;
      ctx.fillText(e.text ?? "", e.x, e.y);
      ctx.globalAlpha = 1;
      break;
    }
    case "spark": {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
  }
};
