import { impact } from "./replay";

const tau = Math.PI * 2;
export function effects(
  c,
  w,
  h,
  time,
  hero,
  enemy,
  lamp,
  state,
  frame,
  lights,
) {
  c.clearRect(0, 0, w, h);
  const unit = hero.h;
  const vignette = c.createRadialGradient(
    w * 0.5,
    h * 0.5,
    h * 0.22,
    w * 0.5,
    h * 0.5,
    w * 0.64,
  );
  vignette.addColorStop(0, "#00081900");
  vignette.addColorStop(1, "#03061ed9");
  c.fillStyle = vignette;
  c.fillRect(0, 0, w, h);
  function halo(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + "9c");
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function text(str, x, y, color, size) {
    c.font = "bold " + size + "px serif";
    c.textAlign = "center";
    c.lineJoin = "round";
    c.strokeStyle = "#061127";
    c.lineWidth = 4;
    c.strokeText(str, x, y);
    c.fillStyle = color;
    c.fillText(str, x, y);
  }
  function ring(p, color) {
    c.strokeStyle = color;
    c.lineWidth = 1.7;
    c.beginPath();
    c.ellipse(p.x, p.y, unit * 0.38, unit * 0.079, 0, 0, tau);
    c.stroke();
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const p of lights)
    halo(
      ((1 + p.x) * w) / 2,
      ((1 - p.y) * h) / 2 + unit * 0.06,
      unit * 0.45,
      "#ff851c",
    );
  c.restore();
  if (state.lit) halo(lamp.x, lamp.y - unit * 0.7, unit * 0.95, "#ff8e14");
  for (let i = 0; i < 42; i++) {
    const x = ((i * 179.54) % w) + Math.sin(i + time) * 12,
      y = h - ((i * 51 + time * 15) % h);
    c.fillStyle = i % 3 ? "#ffe0a4ac" : "#8bfffdbc";
    c.fillRect(x, y, 1 + (i % 2), 1 + (i % 2));
  }
  if (!frame && state.view.panel.mode === "explore") {
    const font = Math.max(13, h * 0.045);
    ring(hero, "#8affee");
    if (!state.defeated) ring(enemy, "#ffaf6b");
    text("‹ 潮港", w * 0.22, h * 0.82, "#ffe4a5", font);
    text(
      state.lit ? "航灯已燃" : "挑战 ›",
      w * 0.76,
      h * 0.82,
      "#ffe4a5",
      font,
    );
  }
  if (!frame) return;
  const { beat, t, outcome } = frame;
  if (outcome) {
    if (outcome === "win") return;
    c.fillStyle = "#04112988";
    c.fillRect(0, h * 0.39, w, h * 0.22);
    text(frame.frame.message, w * 0.5, h * 0.55, "#f3cab6", h * 0.115);
    return;
  }
  const foe = beat.actor.startsWith("enemy:");
  const target = foe ? hero : enemy;
  const change = beat.changes[0];
  const guard = beat.action === "guard";
  const heal = change?.delta > 0;
  const wave = beat.action === "skill:demo.wave";
  const color = guard
    ? "#ffce68"
    : heal
      ? "#66ffb4"
      : foe
        ? "#ff873c"
        : "#55f4ff";
  const alpha = Math.sin(t * Math.PI);
  const p = guard || heal ? hero : target;
  const x = p.x,
    y = p.y - p.h * 0.51;
  const age = Math.max(0, (t - impact) / (1 - impact));
  c.save();
  c.globalAlpha = alpha;
  c.globalCompositeOperation = "lighter";
  c.translate(x, y);
  c.scale(unit, unit);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 0.023;
  if (guard) {
    c.beginPath();
    c.moveTo(0, -0.55);
    c.lineTo(0.4, -0.36);
    c.quadraticCurveTo(0.43, 0.26, 0, 0.57);
    c.quadraticCurveTo(-0.43, 0.26, -0.4, -0.36);
    c.closePath();
    c.stroke();
    c.globalAlpha *= 0.27;
    c.fill();
  } else if (heal) {
    for (let i = 0; i < 10; i++) {
      const a = Math.sin(i * 34) * 0.45,
        b = 0.56 - t - 0.12 * (i % 3);
      c.fillRect(a - 0.055, b, 0.11, 0.027);
      c.fillRect(a - 0.013, b - 0.041, 0.027, 0.11);
    }
  } else if (change) {
    if (wave)
      c.translate(((hero.x - x) / unit) * (1 - Math.min(1, t / impact)), 0);
    if (foe) c.scale(-1, 1);
    c.rotate((t - impact) * 0.8);
    for (let i = 0; i < (wave ? 3 : 1); i++) {
      c.beginPath();
      c.moveTo(-0.62, 0.51);
      c.quadraticCurveTo(0.42, 0.13, 0.32, -0.68);
      c.quadraticCurveTo(0.53, 0.22, -0.62, 0.51);
      c.fill();
      c.translate(-0.11, 0.027);
    }
    if (age) {
      halo(0, 0, 0.62 * (1 - age), color);
      for (let i = 0; i < 22; i++) {
        c.rotate(2.4);
        c.fillRect(0.07 + age * (0.32 + (i % 6) * 0.12), 0, 0.115, 0.016);
      }
    }
  }
  c.restore();
  if (age && change) {
    text(
      (heal ? "+" : "") + change.delta,
      x,
      Math.max(0.32 * h, p.y - p.h * (0.87 + age * 0.24)),
      heal ? "#88ffc4" : foe ? "#ffb68e" : "#fff2ae",
      h * 0.084,
    );
  }
}
