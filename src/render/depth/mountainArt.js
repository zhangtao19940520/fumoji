// Indexed by story lamp, not map: lamp 5–8 share geometry with 1–4.
const themes = [
  [8, "#79d8ff"],
  [9, "#47eed3"],
  [10, "#c59afe"],
  [11, "#ff8054"],
  [12, "#ede3be"],
  [13, "#a3ed78"],
  [14, "#b7d4ff"],
  [15, "#ffcb60"],
];
export const lampTheme = (id) =>
  /^lamp[1-8]$/.test(id) ? themes[Number(id[4]) - 1] : undefined;
export const mountainMap = (k) => /^1-[3-7]$|^3-/.test(k);

// Ground texture coordinates use tile corners. Never write to collision or event data.
export function landscapeWash(g, map, size, noise, theme) {
  const k = map.mapId,
    cave = k.startsWith("3-"),
    bridge = k === "1-4";
  const tint =
    theme?.[1] ??
    {
      "1-3": "#427738",
      "1-4": "#226076",
      "1-5": "#b59267",
      "1-6": "#425948",
      "1-7": "#4a696d",
    }[k] ??
    "#637ead";
  g.save();
  g.scale(size, size);
  g.fillStyle = tint + (cave ? "1f" : "36");
  g.fillRect(0, 0, map.width, map.height);
  function pool(x, y, r, color) {
    const shade = g.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, color);
    shade.addColorStop(1, color.slice(0, 7) + "00");
    g.fillStyle = shade;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (bridge) {
    // Keep water and reflections off every walkable tile, including the lower shelf.
    g.save();
    g.beginPath();
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++)
        if (map.blocked[y][x] === "1") g.rect(x, y, 1, 1);
    g.clip();
    // The stream bends east beneath the bridge and skirts the lower bank.
    g.beginPath();
    g.moveTo(11, 0);
    g.bezierCurveTo(11.6, 2.4, 13.4, 1.8, 13.14, 4);
    g.lineTo(10.2, 7);
    g.bezierCurveTo(12, 8.6, 16, 7.05, 20.5, 7.94);
    g.bezierCurveTo(22.4, 8.32, 20.7, 10.2, 21.7, 13);
    g.lineTo(24.8, 13);
    g.bezierCurveTo(23.6, 10.7, 25.5, 8.8, 23.7, 7);
    g.lineTo(21.85, 4);
    g.bezierCurveTo(21.4, 2.7, 22.45, 1.4, 22, 0);
    g.closePath();
    g.clip();
    const gap = g.createLinearGradient(0, 0, 0, 11.5);
    for (const [y, color] of [
      [0, "#122d40"],
      [0.26, "#326176"],
      [0.56, "#071726"],
      [0.69, "#0a233be0"],
      [1, "#31788570"],
    ])
      gap.addColorStop(y, color);
    g.fillStyle = gap;
    g.fillRect(0, 0, map.width, map.height);
    for (let i = 0; i < 70; i++) {
      const x = 11 + noise(i, 4, 1) * 10,
        y = noise(i, 6, 4) * 11;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.14);
      pool(0, 0, 1.4, "#c0e7ef26");
      g.restore();
    }
    g.restore();
  }
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const wall = map.blocked[y][x] === "1";
      if (bridge && x >= 9 && x <= 22 && y >= 4 && y <= 6) continue;
      const px = x + 0.36 + noise(x, y, 5) * 0.28,
        py = y + 0.36 + noise(x, y, 9) * 0.28;
      if (wall)
        pool(
          px,
          py,
          1.02 + noise(x, y, 1) * 0.35,
          cave ? "#020618ed" : "#051d1db0",
        );
      else if (!bridge || x < 10 || x > 21)
        pool(
          px,
          py,
          0.78 + noise(x, y, 2) * 0.4,
          cave ? tint + "25" : k === "1-7" ? "#b7c2aa31" : "#ffda8c47",
        );
      if (!cave && !bridge && !wall) {
        for (let j = 0; j < 5; j++) {
          g.fillStyle = j % 2 ? "#3e352d57" : "#fce1a447";
          g.beginPath();
          g.ellipse(
            x + noise(x, y, 40 + j),
            y + noise(x, y, 26 + j),
            0.02 + 0.055 * noise(x, y, j),
            0.019,
            noise(x, y, 55 + j) * 3,
            0,
            Math.PI * 2,
          );
          g.fill();
        }
      }
    }
  if (bridge) {
    const edge = g.createLinearGradient(0, 7, 0, 8.7);
    edge.addColorStop(0, "#031424c9");
    edge.addColorStop(1, "#03142400");
    g.fillStyle = edge;
    g.fillRect(10, 7, 13, 1.7);
  }
  g.restore();
}

// Feather the worn stone around the collision map, keeping its existing cracks.
export function cavePath(g, size, map, noise) {
  g.save();
  g.scale(size, size);
  const open = (x, y) => map.blocked[y]?.[x] === "0";
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      if (!open(x, y)) continue;
      const narrow =
        (!open(x - 1, y) && !open(x + 1, y)) ||
        (!open(x, y - 1) && !open(x, y + 1));
      const cx = x + 0.5,
        cy = y + 0.5;
      const wash = g.createRadialGradient(cx, cy, 0.22, cx, cy, 0.95);
      wash.addColorStop(0, narrow ? "#b9d3cc60" : "#a9c5c338");
      wash.addColorStop(1, "#9abcd000");
      g.fillStyle = wash;
      g.fillRect(x - 0.45, y - 0.45, 1.9, 1.9);
      if (narrow && noise(x, y, 34) > 0.52) {
        g.save();
        g.translate(cx, cy);
        g.rotate(noise(x, y, 27) * Math.PI);
        g.beginPath();
        g.moveTo(-0.43, 0.11);
        g.lineTo(-0.1, -0.05);
        g.lineTo(0.06, 0.01);
        g.lineTo(0.32, -0.14);
        g.lineWidth = 0.019;
        g.strokeStyle = "#0a19255e";
        g.stroke();
        g.translate(0, 0.025);
        g.strokeStyle = "#dddfc63b";
        g.stroke();
        g.restore();
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (open(x + dx, y + dy)) continue;
        for (let j = 0; j < 6; j++) {
          const shift = noise(x, y, 100 + j) - 0.5;
          const r = 0.33 + 0.16 * noise(x, y, 80 + j);
          g.beginPath();
          g.ellipse(
            cx + dx * r + dy * shift,
            cy + dy * r + dx * shift,
            0.02 + noise(x, y, 60 + j) * 0.05,
            0.021,
            Math.atan2(dx, dy) + shift,
            0,
            2 * Math.PI,
          );
          g.fillStyle = j % 2 ? "#b9d4cc61" : "#0d192974";
          g.fill();
        }
      }
    }
  g.restore();
}

// Bake the seal once per scene entry or lamp change.
export function shrine(g, size, data, flags) {
  const vault = data.sceneId === "vault";
  const lamp = data.objects.find((o) => o.id === (vault ? "伏魔剑" : "灯兽"));
  if (!lamp) return;
  const entries = vault ? data.exits.filter((e) => lampTheme(e.to)) : [];
  const complete = vault
    ? entries.length === 8 && entries.every((e) => flags.includes(e.to))
    : flags.includes(data.sceneId);
  const tint = complete
    ? "#ffce65"
    : (lampTheme(data.sceneId)?.[1] ?? "#81a9b4");
  g.save();
  g.scale(size, size);
  g.translate(lamp.x + 0.5, lamp.y + 0.5);
  function ring(r) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = 0.03;
  for (const e of entries) {
    const x = e.x - lamp.x,
      y = e.y - lamp.y;
    const lit = flags.includes(e.to);
    // The last locked chain may lead to any of the eight chambers.
    const length = Math.hypot(x, y);
    g.save();
    g.rotate(Math.atan2(y, x));
    g.strokeStyle = lit ? "#ffd468bc" : "#98cfe2";
    g.beginPath();
    g.moveTo(2.25, 0);
    g.lineTo(length - 0.48, 0);
    g.stroke();
    g.lineWidth = 0.052;
    for (let d = 2.54; d < length - 0.62; d += 0.37) {
      if (lit && d > 3.1) break;
      g.beginPath();
      g.ellipse(d, lit ? 0.13 : 0, 0.24, 0.102, lit ? 0.2 : 0, 0, 2 * Math.PI);
      g.stroke();
    }
    g.translate(2.1, 0);
    g.lineCap = "round";
    for (const [width, color] of [
      [0.14, "#101722"],
      [0.075, lit ? "#ffcb66" : "#c3efff"],
    ]) {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.beginPath();
      g.arc(0, 0, 0.175, lit ? 1 : 0, Math.PI * 2 - (lit ? 1 : 0));
      g.stroke();
    }
    if (!lit) {
      g.fillStyle = "#90e0ff";
      g.fillRect(-0.08, -0.08, 0.16, 0.16);
    }
    g.restore();
    g.strokeStyle = lit ? "#ffd468dc" : "#91b9c555";
    g.save();
    g.translate(x, y);
    ring(0.48);
    ring(0.37);
    g.restore();
  }
  g.strokeStyle = tint + (complete ? "c5" : "9b");
  if (complete) {
    g.shadowColor = "#ff9625";
    g.shadowBlur = 5;
  }
  const r = vault ? 1.78 : 0.98;
  ring(r);
  ring(r * 0.88);
  ring(r * 0.52);
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    g.beginPath();
    g.moveTo(0, 0.16 * r);
    g.lineTo(-0.15 * r, 0.52 * r);
    g.lineTo(0, 0.84 * r);
    g.lineTo(0.15 * r, 0.52 * r);
    g.closePath();
    g.stroke();
  }
  if (vault) {
    // Preserve the blade silhouette against the illuminated eight-point seal.
    g.shadowBlur = 0;
    const well = g.createRadialGradient(0, -0.42, 0.16, 0, -0.42, 0.94);
    well.addColorStop(0, "#0d111dec");
    well.addColorStop(1, "#0d111d00");
    g.fillStyle = well;
    g.fillRect(-1, -1.4, 2, 2);
  }
  g.restore();
}

// Bake overlapping strata below the upright rock faces. Keep exit pads clear
// even where the collision mask marks a transition as blocked.
export function cavernBed(g, size, map, data, atlas, noise) {
  const solid = (x, y) =>
    map.blocked[y]?.[x] === "1" &&
    !data.exits.some((e) => e.x === x && e.y === y) &&
    !data.objects.some((o) => o.x === x && o.y === y);
  g.save();
  g.scale(size, size);
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      if (!solid(x, y)) continue;
      const n = (i) => noise(x, y, i);
      const deep =
        solid(x - 1, y) &&
        solid(x + 1, y) &&
        solid(x, y - 1) &&
        solid(x, y + 1);
      const shade = g.createRadialGradient(
        x + 0.5,
        y + 0.5,
        0.32,
        x + 0.5,
        y + 0.5,
        1.25,
      );
      shade.addColorStop(0, "#030712");
      shade.addColorStop(1, "#03071200");
      g.fillStyle = shade;
      g.fillRect(x - 0.75, y - 0.75, 2.5, 2.5);
      for (let j = 0; j < 7; j++) {
        const a = n(41 + j) * Math.PI * 2;
        const r = j < 2 ? 0.13 : 0.43 + n(62 + j) * 0.18;
        const w = j < 2 ? 1.48 + n(23 + j) * 0.44 : 0.1 + n(30 + j) * 0.42;
        g.save();
        g.translate(x + 0.5 + Math.cos(a) * r, y + 0.5 + Math.sin(a) * r);
        g.rotate(a);
        g.globalAlpha = deep ? 0.24 : 0.44 + n(14 + j) * 0.25;
        g.drawImage(atlas, 944, 4, 306, 306, -w / 2, -w * 0.39, w, w * 0.78);
        g.restore();
      }
    }
  // Small chambers fit inside the viewport. Fade the outer rock into the void.
  for (const [x, y, dx, dy] of [
    [0, 0, 2, 0],
    [map.width, 0, -2, 0],
    [0, 0, 0, 1.6],
    [0, map.height, 0, -1.6],
  ]) {
    const fade = g.createLinearGradient(x, y, x + dx, y + dy);
    fade.addColorStop(0, "#08101d");
    fade.addColorStop(1, "#08101d00");
    g.fillStyle = fade;
    g.fillRect(0, 0, map.width, map.height);
  }
  g.restore();
}

// A recessed passage framed by broken rock. The bottom centre is the exit tile.
export function lampMouth(atlas, lit, seed) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 300;
  const g = canvas.getContext("2d");
  const warm = lit ? "#ffb14b" : "#86b5da";
  const noise = (i) => 0.5 + 0.5 * Math.sin(i * 37 + seed * 19);
  g.beginPath();
  g.moveTo(20, 267);
  g.lineTo(42, 122);
  g.lineTo(105, 45);
  g.lineTo(213, 39);
  g.lineTo(279, 115);
  g.lineTo(305, 270);
  g.fillStyle = "#101521";
  g.fill();
  for (let i = 0; i < 13; i++) {
    const a = (Math.PI * i) / 12;
    g.save();
    g.translate(160 + 104 * Math.cos(a), 213 - 137 * Math.sin(a));
    g.rotate(0.45 * Math.cos(a) + 0.42 * (noise(i) - 0.5));
    if (noise(i + 2) > 0.5) g.scale(-1, 1);
    g.globalAlpha = 0.86;
    g.drawImage(atlas, 944, 4, 306, 306, -74, -64, 148, 135);
    g.restore();
  }
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "#0a132881";
  g.fillRect(0, 0, 320, 300);
  g.globalCompositeOperation = "source-over";
  const opening = new Path2D();
  opening.moveTo(66, 268);
  opening.lineTo(87, 209);
  opening.lineTo(84, 167);
  opening.lineTo(103, 142);
  opening.lineTo(115, 107 + noise(1) * 17);
  opening.lineTo(159, 85);
  opening.lineTo(196, 98 + noise(2) * 21);
  opening.lineTo(222, 147);
  opening.lineTo(239, 182);
  opening.lineTo(234, 214);
  opening.lineTo(252, 268);
  opening.closePath();
  g.save();
  g.shadowColor = "#000";
  g.shadowBlur = 18;
  g.fillStyle = "#01030a";
  g.fill(opening);
  g.shadowBlur = 0;
  g.clip(opening);
  const light = g.createRadialGradient(155, 163, 38, 155, 163, 123);
  light.addColorStop(0, "#010209");
  light.addColorStop(0.72, lit ? "#46281a" : "#172339");
  light.addColorStop(1, warm);
  g.fillStyle = light;
  g.fillRect(60, 82, 200, 190);
  for (let j = 0; j < 4; j++) {
    const y = 210 + j * 16,
      w = 32 + j * 14;
    g.fillStyle = "#080d19";
    g.fillRect(160 - w, y, w * 2, 10);
    g.fillStyle = warm + "80";
    g.fillRect(160 - w, y, w * 2, 2);
  }
  g.restore();
  for (const side of [-1, 1]) {
    g.save();
    g.translate(160 + side * 104, 271);
    g.scale(side, 1);
    g.drawImage(atlas, 4, 318, 306, 306, -47, -123, 103, 129);
    g.restore();
  }
  return canvas;
}

// The west threshold has two landings separated by a blocked ledge at y=6.
export function westApproach(g, size, stone, noise, ridge = false) {
  g.save();
  g.scale(size, size);
  for (const lower of ridge ? [false] : [false, true]) {
    const end = ridge ? 7 : lower ? 5.7 : 9;
    const centre = (x) =>
      ridge
        ? 0.09 * Math.sin(x * 1.6)
        : lower
          ? 7.55 + 0.12 * Math.sin(x)
          : 4.45 + 0.16 * Math.sin(x * 1.6) + 0.94 * (x / end) ** 3;
    const radius = (x) => (lower ? 0.48 : 0.99 + 0.19 * Math.cos(x * 1.4));
    const path = new Path2D();
    for (let x = 0; x <= end + 0.01; x += 0.05) path.lineTo(x, centre(x));
    g.lineCap = "round";
    for (const [w, c] of [
      [3.3, "#73563030"],
      [2.7, "#a7865045"],
      [2.15, "#c3a36c80"],
    ]) {
      g.lineWidth = w * (lower ? 0.44 : 1);
      const soil = g.createLinearGradient(0, 0, end, 0);
      soil.addColorStop(0, c);
      soil.addColorStop(0.8, c);
      soil.addColorStop(1, c.slice(0, 7) + "00");
      g.strokeStyle = soil;
      g.stroke(path);
    }
    for (let i = 0; i < end * 26; i++) {
      const x = noise(i, 3, 1) * end,
        y =
          centre(x) +
          (noise(i, 2, 7) > 0.5 ? 1 : -1) *
            radius(x) *
            (0.77 + noise(i, 7, 9) * 0.55);
      g.fillStyle = i % 2 ? "#e4cf9f77" : "#48361d66";
      g.beginPath();
      g.ellipse(
        x,
        y,
        0.016 + noise(i, 6, 1) * 0.073,
        0.034,
        noise(i, 5, 1) * 3,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
    for (let i = 0; i < end * 2; i++) {
      const x = 0.25 + i * 0.5,
        y = centre(x),
        r = radius(x) * (0.72 + 0.24 * noise(i, 3, 4));
      g.save();
      g.translate(x, y);
      g.rotate(0.14 * (noise(i, 7, 4) - 0.5));
      g.globalAlpha = 0.84 - 0.48 * (x / end) ** 3;
      g.beginPath();
      g.moveTo(-0.23, -r * 0.85);
      g.lineTo(0.12, -r);
      g.lineTo(0.24, -r * 0.72);
      g.lineTo(0.22, r * 0.83);
      g.lineTo(-0.12, r);
      g.lineTo(-0.24, r * 0.78);
      g.closePath();
      g.fillStyle = "#403523";
      g.fill();
      g.clip();
      g.drawImage(
        stone,
        80 * (i % 7),
        630 + 80 * (i % 6),
        56,
        134,
        -0.2,
        -r,
        0.44,
        2 * r,
      );
      g.fillStyle = "#b9a27557";
      g.fillRect(-0.2, -r, 0.44, 2 * r);
      g.fillStyle = "#ffe1a47a";
      g.fillRect(0.19, -r, 0.045, 2 * r);
      g.restore();
    }
  }
  g.restore();
}
