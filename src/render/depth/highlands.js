import { exitGuide } from "./exits.js";
// The local route flag differentiates rooms sharing the same original map.
export const highland = /^1-(9|1[0-9]|20)$/;
const variant = (id) => Number(id.split(".")[1] ?? 0);

// Screen-space valley behind the transparent edges of the walkable island.
export function valley(data, art, noise) {
  const c = document.createElement("canvas");
  c.width = 1440;
  c.height = 810;
  const g = c.getContext("2d"),
    seed = variant(data.sceneId) + Number(data.mapId.slice(2)) * 17;
  const sky = g.createLinearGradient(0, 0, 0, 810);
  const palettes = [
    ["#edc689", "#75999a", "#173748"],
    ["#b6cfd4", "#588798", "#112e43"],
    ["#e6d5ae", "#699993", "#10333b"],
  ];
  palettes[seed % 3].forEach((v, i) => sky.addColorStop(i / 2, v));
  g.fillStyle = sky;
  g.fillRect(0, 0, 1440, 810);
  for (let layer = 0; layer < 4; layer++) {
    const step = 190 + layer * 86;
    for (let i = -1; i * step < 1440; i++) {
      const r = noise(seed, i, layer + 1),
        x = i * step,
        y = 235 + layer * 220;
      const h = (0.65 + r * 0.91) * step;
      g.save();
      if (r > 0.52) {
        g.translate(2 * x + step * 1.65, 0);
        g.scale(-1, 1);
      }
      g.globalAlpha = 0.27 + layer * 0.18;
      g.drawImage(art, 4, 318, 305, 303, x, y - h, step * 1.65, h);
      if (layer > 1 && r > 0.42)
        g.drawImage(
          art,
          635,
          3,
          305,
          303,
          x + step * 0.59,
          y - h * 0.96,
          step * 0.48,
          step * 0.48,
        );
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 42; i++) {
      const x = noise(i, seed, layer + 7) * 1610 - 80,
        y = 180 + layer * 185 + noise(seed, i, layer + 5) * 130;
      g.save();
      g.translate(x, y);
      g.scale(4, 0.68);
      const mist = g.createRadialGradient(0, 0, 0, 0, 0, 100);
      mist.addColorStop(0, layer === 0 ? "#fff1cd50" : "#c6e5de32");
      mist.addColorStop(1, "#d2eae400");
      g.fillStyle = mist;
      g.fillRect(-100, -100, 200, 200);
      g.restore();
    }
  }
  const shade = g.createLinearGradient(0, 0, 0, 810);
  shade.addColorStop(0, "#19394938");
  shade.addColorStop(1, "#082331ad");
  g.fillStyle = shade;
  g.fillRect(0, 0, 1440, 810);
  return c;
}

export function terrace(g, map, data, size, material, noise) {
  const n = Number(map.mapId.slice(2)),
    seed = variant(data.sceneId);
  const w = map.width,
    h = map.height;
  g.save();
  g.scale(size, size);
  if (n === 10 || n === 11) {
    const vertical = n === 11;
    g.clearRect(0, 0, w, h);
    if (vertical) g.translate(4, 0);
    else g.transform(0, 1, 1, 0, 0, 4);
    const width = vertical ? 2 : 1;
    for (let i = 0; i < 100; i++) {
      const y = i * 0.4;
      g.drawImage(
        material,
        635 + Math.floor(noise(i, seed, 4) * 390),
        650 + (i % 12) * 42,
        175,
        38,
        0,
        y,
        width,
        0.405,
      );
      g.fillStyle = "#211519b0";
      g.fillRect(0, y, width, 0.028);
      g.fillStyle = "#ffc97880";
      g.fillRect(0, y + 0.03, width, 0.018);
      for (const x of [0.11, width - 0.11]) {
        g.fillStyle = "#382421";
        g.fillRect(x, y + 0.17, 0.05, 0.05);
      }
    }
    for (const x of [0, width - 0.065]) {
      g.fillStyle = "#452523";
      g.fillRect(x, 0, 0.065, 40);
      g.fillStyle = "#dda75a";
      g.fillRect(x, 0, 0.018, 40);
    }
    g.restore();
    return;
  }
  // Keep only the connected plateau. The original masks include isolated
  // pockets in the sky, especially on the stair map.
  const cells = [data.spawn],
    seen = new Set();
  for (const { x, y } of cells) {
    const key = y * w + x;
    if (map.blocked[y]?.[x] !== "0" || seen.has(key)) continue;
    seen.add(key);
    cells.push(
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 },
    );
  }
  const path = new Path2D();
  for (const e of data.exits) seen.add(e.y * w + e.x);
  for (const key of seen)
    path.roundRect(
      (key % w) - 0.04,
      Math.floor(key / w) - 0.04,
      1.08,
      1.08,
      0.2,
    );
  g.globalCompositeOperation = "destination-in";
  g.fill(path);
  g.globalCompositeOperation = "destination-over";
  for (let i = 1; i <= 8; i++) {
    g.translate(0, 0.095);
    g.fillStyle = [
      "#bda57b",
      "#726858",
      "#494249",
      "#343d43",
      "#535352",
      "#303740",
      "#222f39",
      "#142932",
    ][i - 1];
    g.fill(path);
  }
  g.translate(0, -0.76);
  g.globalCompositeOperation = "source-over";
  g.clip(path);
  const cx = n === 9 ? 13 : n === 12 ? 10 : 9,
    cy = n === 9 ? 10.5 : n === 13 || n >= 18 ? 7.5 : 8.5;
  for (const key of seen) {
    const x = key % w,
      y = Math.floor(key / w);
    const road =
      n === 20
        ? (Math.abs(x - 11.5) < 1 && y < 7) || (y === 10 && x > 19)
        : (n !== 14 && n !== 12 && Math.abs(x + 0.5 - cx) < 1.1) ||
          (n !== 13 && Math.abs(y + 0.5 - cy) < 0.6);
    if (!road) continue;
    const steps = n === 13 ? 3 : 1;
    for (let i = 0; i < steps; i++) {
      const top = y + i / steps;
      g.drawImage(
        material,
        10 + (x % 7) * 80,
        650 + (y % 7) * 80,
        78,
        78,
        x,
        top,
        1,
        1 / steps,
      );
      g.fillStyle = noise(x, y, seed) > 0.5 ? "#ccb9914a" : "#899c9938";
      g.fillRect(x, top, 1, 1 / steps);
      g.fillStyle = "#283436ad";
      g.fillRect(x, top, 1, 0.035);
      g.fillStyle = "#ffebba99";
      g.fillRect(x, top + 0.035, 1, 0.023);
    }
  }
  if (n !== 20 && n !== 13) {
    g.translate(cx, cy);
    g.fillStyle = ["#384949", "#4c3942", "#335269", "#456153"][seed % 4];
    g.strokeStyle = "#dfb971";
    g.lineWidth = 0.045;
    g.beginPath();
    g.arc(0, 0, 1.08, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    const petals = 6 + (seed % 4);
    for (let i = 0; i < petals; i++) {
      g.rotate((2 * Math.PI) / petals);
      g.beginPath();
      g.moveTo(0, -0.93);
      g.lineTo(0.17, -0.43);
      g.lineTo(0, -0.12);
      g.lineTo(-0.17, -0.43);
      g.closePath();
      g.stroke();
    }
  }
  g.restore();
}

// Continue through the edge of the viewport, even at minimum zoom.
// Multi-cell triggers share one deck centered on the actual exit.
export function approaches(data, beam) {
  const done = new Set();
  for (const e of data.exits) {
    if (done.has(e.to)) continue;
    done.add(e.to);
    const { dir, x, y, cells } = exitGuide(data, e);
    const dx = dir === "east" ? 1 : dir === "west" ? -1 : 0;
    const dy = dir === "south" ? 1 : dir === "north" ? -1 : 0;
    const width = Math.min(2, cells.length);
    const length = dx ? 32 : 16;
    const cx = x + dx * (length / 2 + 0.46),
      cy = y + dy * (length / 2 + 0.46);
    beam(cx, cy, dx ? length : width, 0.18, dy ? length : width, -0.17);
    for (const side of [-1, 1]) {
      const ox = dy ? (side * width) / 2 : 0,
        oy = dx ? (side * width) / 2 : 0;
      beam(
        cx + ox,
        cy + oy,
        dx ? length : 0.09,
        0.09,
        dy ? length : 0.09,
        0.43,
      );
      for (let t = 0.6; t < length; t += 2.5)
        beam(x + ox + dx * t, y + oy + dy * t, 0.13, 0.64, 0.13, 0);
    }
  }
}

export function dressHighland(map, data, prop, detail, noise) {
  const n = Number(map.mapId.slice(2)),
    seed = variant(data.sceneId);
  if (n === 10 || n === 11) {
    const vertical = n === 11;
    for (let i = 1; i < 40; i += 3) {
      for (const side of [-1, 1]) {
        const x = vertical ? 4.5 + side : i,
          y = vertical ? i : 4 + side * 0.54;
        if (
          (i === 1 || i === 37 || (i + seed) % 4 === 0) &&
          (vertical || side < 0)
        )
          prop(x, y - 0.2, 6, 1.45, true);
        else if ((i + seed) % 5 === 0 && (vertical || side < 0))
          detail(15, x, y - 0.28, 0.98);
      }
    }
    return;
  }
  const open = (x, y) => map.blocked[y]?.[x] === "0";
  for (let y = 1; y < map.height - 1; y++)
    for (let x = 1; x < map.width - 1; x++) {
      if (
        open(x, y) ||
        data.exits.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1)
      )
        continue;
      if (
        !open(x - 1, y) &&
        !open(x + 1, y) &&
        !open(x, y - 1) &&
        !open(x, y + 1)
      )
        continue;
      const r = noise(x, y, seed + 1);
      if (n >= 16 && n <= 19 && y <= 3) continue;
      if (n === 13 && (y < 4 || y > 10)) continue;
      if (n === 12 && y < 8 && x >= 10 && x <= 11) continue;
      if (n === 20 && y >= 8 && y <= 12 && x >= 26) continue;
      if (open(x, y - 1)) {
        prop(x, y, r > 0.66 ? 0 : 9, n === 20 ? 1.08 : 0.64 + r * 0.32);
      } else if (r > 0.86) detail(2, x, y, 1.6 + r * 1.15);
      else prop(x, y, r < 0.47 ? 9 : 8, 1.05 + r * 1.45, true);
    }
  // Raised retreats sit just beyond the collision edge, clear of every exit.
  if (n === 12) prop(10.5, 6.9, 4, 3.8, true);
  if (n >= 16 && n <= 19) {
    const x = n === 18 ? 12 : n === 19 ? 5 : n === 16 ? 6 : 8.5;
    for (const dx of [-1.3, 0, 1.3]) prop(x + dx, 2.5, 9, 1.6, true);
    prop(x, 2.97, 4, 3.55, true);
    for (const dx of [-1.7, 1.7]) prop(x + dx, 2.9, 6, 1.55, true);
  }
  if (n === 9) for (const x of [10, 15]) prop(x, 2.85, 6, 2.3, true);
  if (n === 20) for (const x of [9, 14]) prop(x, 2.9, 6, 1.8, true);
  if (n >= 13 && n <= 15) {
    for (const x of [6, 11]) {
      prop(x, n === 13 ? 4 : 3, 6, 1.7, true);
      detail(2, x + (x < 8 ? -1 : 1), n === 13 ? 4 : 3, 2.8);
    }
  }
}
