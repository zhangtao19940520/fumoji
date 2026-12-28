import { fieldFooting } from "../surfaces";
import { fieldMask } from "../fieldMask";
import { exitGuide } from "./exits.js";

// One palette and landmark scheme per route, including repeated original maps.
const routes = {
  slope: ["#655544", 8, 2],
  plain: ["#80662d", 9, 1],
  bend: ["#535636", 8, 3],
  lane: ["#435835", 2, 8],
  turn: ["#755128", 1, 9],
  outskirts: ["#89662d", 1, 3],
  south: ["#4f692c", 2, 1],
  ford: ["#175449", 2, 9],
  fork: ["#18453d", 8, 2],
  eastRoad: ["#9d5933", 1, 0],
  eastBend: ["#995332", 1, 3],
  eastLane: ["#725129", 3, 9],
  eastTurn: ["#806038", 2, 1],
  approach: ["#74543c", 9, 8],
  cityBend: ["#4f5864", 8, 9],
  cityRoad: ["#435361", 9, 3],
  foolRetreat: ["#766646", 1, 8],
  wangyouGraves: ["#465358", 3, 8],
};
const waters = {
  bend: [[5, 11, 4.1, 5]],
  eastBend: [[5, 10, 3.8, 3.1]],
  cityBend: [[-3, 4, 11.5, 6.4]],
  ford: [
    [-2, 14, 4.8, 24],
    [11, 15, 4.7, 22],
  ],
  south: [[-3, 8, 5, 18]],
  outskirts: [[15, 10, 10, 3.9]],
  eastRoad: [[16, -3, 18, 4]],
};
const axes = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
export function fieldPlan(map, data) {
  const id = data.sceneId;
  if (!Object.hasOwn(routes, id)) return;
  const seed = Object.keys(routes).indexOf(id) + 1;
  const padX = Math.max(0, Math.ceil((32 - map.width) / 2)),
    padY = Math.max(
      id === "cityRoad" ? 3 : 0,
      Math.ceil((18 - map.height) / 2),
    );
  const key = (x, y) => x + "," + y;
  const road = new Set();
  fieldMask(map, data.spawn).forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (row[x] === "0") road.add(key(x, y));
  });
  for (const e of [...data.exits, ...data.triggers]) {
    const { dir } = exitGuide(data, e);
    const [dx, dy] = axes[dir];
    for (let j = 0; j <= Math.max(padX, padY) + 5; j++)
      road.add(key(e.x + j * dx, e.y + j * dy));
  }
  const tiles = [...road].map((s) => s.split(",").map(Number));
  return {
    id,
    seed,
    padX,
    padY,
    tiles,
    contains: (x, y) => road.has(key(x, y)),
    theme: routes[id],
  };
}

// Paint beyond the logical map so the camera can frame a narrow trail
// without exposing canvas edges. No extra world coordinates are selectable.
export function fieldGround(map, plan, material, noise) {
  const { id, seed, padX, padY, theme, tiles, contains } = plan;
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d");
  const w = map.width + 2 * padX,
    h = map.height + 2 * padY,
    unit = 64;
  canvas.width = w * unit;
  canvas.height = h * unit;
  g.scale(unit, unit);
  for (let y = 0; y < h; y += 8)
    for (let x = 0; x < w; x += 8) {
      g.save();
      g.translate(x + 4, y + 4);
      g.scale(x % 16 ? -1 : 1, y % 16 ? -1 : 1);
      g.drawImage(material, 0, 0, 627, 627, -4, -4, 8, 8);
      g.restore();
    }
  g.fillStyle = theme[0] + "59";
  g.fillRect(0, 0, w, h);
  g.translate(padX + 0.5, padY + 0.5);
  for (let i = 0; i < 110; i++) {
    const x = noise(seed, i, 3) * w - padX,
      y = noise(i, seed, 5) * h - padY;
    const pool = g.createRadialGradient(
      x,
      y,
      0,
      x,
      y,
      1 + noise(i, seed, 1) * 3,
    );
    pool.addColorStop(0, i % 4 ? "#062f2f90" : "#f4ca6a66");
    pool.addColorStop(1, "#22462500");
    g.fillStyle = pool;
    g.fillRect(x - 4, y - 4, 8, 8);
  }
  // Water lies on the outside of the bend or beside the causeway.
  for (const [x, y, rx, ry] of waters[id] ?? []) {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    g.beginPath();
    for (let i = 0; i <= 100; i++) {
      const a = (i * Math.PI) / 50,
        r = 1 + 0.03 * Math.sin(7 * a) + 0.015 * Math.sin(13 * a);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.lineWidth = 0.09;
    g.strokeStyle = "#afaf7277";
    g.stroke();
    g.clip();
    const water = g.createRadialGradient(0, 0, 0.15, 0, 0, 1);
    water.addColorStop(0, "#164554");
    water.addColorStop(0.86, "#347577");
    water.addColorStop(1, "#719787");
    g.fillStyle = water;
    g.fillRect(-1.1, -1.1, 2.2, 2.2);
    for (let i = 0; i < rx * ry * 11; i++) {
      g.fillStyle = i % 2 ? "#b6e7ce40" : "#112f4133";
      g.fillRect(
        noise(i, seed, 13) * 2 - 1,
        noise(seed, i, 7) * 2 - 1,
        (0.12 + noise(i, seed, 14) * 0.59) / rx,
        0.028 / ry,
      );
    }
    g.restore();
  }
  // Low rocky islands support the landmarks, with broken rings of reeds.
  for (const [x, y, rx, ry] of waters[id] ?? []) {
    if (rx > 6 || ry > 6) continue;
    for (let i = 0; i < 54; i++) {
      const angle = noise(seed, i, 6) * Math.PI * 2,
        d = 0.75 + noise(seed, i, 11) * 0.22;
      const a = x + Math.cos(angle) * rx * d,
        b = y + Math.sin(angle) * ry * d;
      g.fillStyle = i % 3 ? "#536f3a" : "#82974e";
      g.beginPath();
      g.ellipse(a, b, 0.12, 0.065, 0, 0, Math.PI * 2);
      g.fill();
      if (i % 7 === 0) {
        g.fillStyle = "#ffd6b9";
        g.fillRect(a, b - 0.06, 0.072, 0.072);
      }
    }
    for (const [r, c] of [
      [1.72, "#8bada080"],
      [1.52, "#524e3c"],
      [1.41, "#968353"],
      [1.26, "#687342"],
    ]) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.56, -0.13, 0, Math.PI * 2);
      g.fill();
    }
  }
  const paths = new Path2D();
  for (const [x, y] of tiles)
    paths.roundRect(x - 0.54, y - 0.54, 1.08, 1.08, 0.21);
  g.save();
  g.shadowColor = "#20190fba";
  g.shadowBlur = 16;
  g.fillStyle = "#785434a0";
  g.fill(paths);
  g.restore();
  g.save();
  g.clip(paths);
  const paved = id !== "slope" && fieldFooting(id, 0, 0) === "stone";
  g.globalAlpha = paved ? 0.85 : 0.16;
  for (let x = -padX - 1; x < w - padX; x += 8)
    for (let y = -padY - 1; y < h - padY; y += 8)
      g.drawImage(material, 0, 627, 627, 627, x + 0.5, y + 0.5, 8, 8);
  g.globalAlpha = 1;
  g.fillStyle = paved ? "#55555424" : id === "fork" ? "#8476497d" : "#c796547d";
  g.fillRect(-padX - 1, -padY - 1, w + 1, h + 1);
  for (const [x, y] of tiles) {
    const surface = fieldFooting(id, x, y);
    if (surface === "planks") {
      for (let j = 0; j < 3; j++) {
        const top = y - 0.5 + j / 3;
        g.drawImage(
          material,
          650 + (y % 6) * 71,
          670 + j * 60,
          73,
          31,
          x - 0.5,
          top,
          1,
          0.34,
        );
        g.fillStyle = "#40291dbb";
        g.fillRect(x - 0.5, top, 1, 0.026);
      }
    }
    if (!paved && surface === "stone") {
      g.drawImage(
        material,
        15 + (x % 6) * 80,
        640,
        78,
        78,
        x - 0.5,
        y - 0.5,
        1,
        1,
      );
      g.fillStyle = "#30291fc4";
      g.fillRect(x + 0.38, y - 0.5, 0.12, 1);
      g.fillStyle = "#ffdf98a6";
      g.fillRect(x + 0.33, y - 0.5, 0.05, 1);
    }
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 3 ? "#52351b40" : "#fff0ae65";
      g.fillRect(
        x + noise(x + i, seed, y) - 0.5,
        y + noise(y - i, x, seed) - 0.5,
        0.02 + noise(i, x, y) * 0.08,
        0.025,
      );
    }
  }
  g.restore();
  // Irregular grass tufts soften the path edge, keeping its centre clear.
  for (const [x, y] of tiles)
    for (const [dx, dy] of Object.values(axes)) {
      if (contains(x + dx, y + dy)) continue;
      for (let i = 0; i < 17; i++) {
        const t = noise(i + x, y, seed) - 0.5,
          d = 0.46 + noise(y + i, x, seed) * 0.21;
        g.fillStyle = ["#445526", "#80903a", "#b0a54c", "#293c23"][i % 4];
        g.beginPath();
        g.ellipse(
          x + dx * d + dy * t,
          y + dy * d + dx * t,
          0.025,
          0.075,
          i,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
    }
  return canvas;
}

export function fieldProps(map, data, plan, prop, detail, place, beam, noise) {
  const { id, seed, theme, contains, padX, padY } = plan;
  const reserved = [...data.objects];
  // Reserve the basket even before its story flag makes it visible.
  if (id === "outskirts") reserved.push({ x: 21, y: 2 });
  function plant(x, y, index, h) {
    if (
      contains(x, y) ||
      reserved.some((o) => Math.abs(o.x - x) < 1.4 && Math.abs(o.y - y) < 1.8)
    )
      return;
    for (let j = 1; j <= Math.ceil(h); j++) {
      if (
        contains(x, y - j) ||
        contains(x - 1, y - j) ||
        contains(x + 1, y - j)
      ) {
        h = Math.min(h, j - 0.15);
        break;
      }
    }
    prop(x, y, index, h, h > 1.1);
  }
  for (let y = -padY; y < map.height + padY + 2; y++)
    for (let x = -padX; x < map.width + padX; x++) {
      if (contains(x, y)) continue;
      if (
        waters[id]?.some(
          ([a, b, rx, ry]) => Math.hypot((x - a) / rx, (y - b) / ry) < 1.06,
        )
      )
        continue;
      const r = noise(x, y, seed),
        s = noise(y, x, seed + 9);
      const edge =
        contains(x - 1, y) ||
        contains(x + 1, y) ||
        contains(x, y + 1) ||
        contains(x, y - 1);
      if (id === "cityRoad" && y <= 3 && x >= -1 && x <= 10) continue;
      if (id === "fork" && (x === 3 || x === 21) && y >= 9 && y <= 12) continue;
      if (id === "foolRetreat" && x >= 6 && x <= 11 && y >= 4 && y <= 6)
        continue;
      if (id === "wangyouGraves" && x >= 13 && x <= 16 && y >= 4 && y <= 5)
        continue;
      if (edge) {
        // Every edge of a reachable meadow gets a physical boundary. Keep
        // the foreground low, and group the taller shrubs behind the path.
        const front = contains(x, y - 1);
        const rear = contains(x, y + 1);
        const grove = noise(Math.floor(x / 3), Math.floor(y / 3), seed);
        const height = front
          ? 0.78 + s * 0.16
          : rear && grove > 0.54
            ? 1.4 + s * 0.65
            : 1.04 + s * 0.35;
        const sprite = height > 1.39 ? 3 : grove < 0.36 ? 9 : r < 0.25 ? 1 : 0;
        plant(x, y, sprite, height);
        continue;
      }
      if (id === "ford") continue;
      if (
        ["bend", "eastBend", "turn", "eastTurn", "cityBend"].includes(id) &&
        x >= 2 &&
        x <= 13 &&
        y >= 3 &&
        y <= 12
      )
        continue;
      if (r < 0.115) plant(x, y, s > 0.6 ? theme[1] : theme[2], 1.1 + s * 1.7);
      else if (r > 0.95) plant(x, y, 0, 0.71);
    }
  // Connect the stretches beside the village with a low split rail.
  // The milestone and the herb basket keep their own clearings.
  if (id === "outskirts" || id === "eastRoad") {
    const runs =
      id === "outskirts"
        ? [
            [4, 8, 2],
            [12, 19, 2],
            [23, 26, 2],
            [5, 13, 5],
            [17, 27, 5],
          ]
        : [
            [6, 13, 2],
            [19, 26, 2],
            [5, 11, 5],
            [16, 25, 5],
          ];
    for (const [left, right, y] of runs) {
      for (const height of [0.22, 0.56])
        beam((left + right) / 2, y, right - left, 0.095, 0.1, height);
      const posts = Math.ceil((right - left) / 2.3);
      for (let i = 0; i <= posts; i++)
        beam(left + ((right - left) * i) / posts, y, 0.16, 0.88, 0.16, 0);
    }
  }
  const vertical = map.mapId === "1-22";
  if (vertical) {
    for (const x of [3, 6])
      for (let y = 2; y < 31; y += 3) {
        if ((y + seed + x) % 5 === 0 || (id === "cityRoad" && y < 5)) continue;
        beam(x, y, 0.1, 0.55, 0.1, 0);
        beam(x, y + 1.5, 0.08, 0.09, 3, 0.38);
      }
    for (let y = 5; y < 30; y += 7)
      prop((y + seed) % 2 ? 3 : 6, y, 6, 1.45, true);
  }
  if (id === "slope") {
    for (let x = 5; x <= 26; x += 3)
      prop(x, 12, x % 2 ? 8 : 9, 1.2 + noise(seed, x, 9) * 0.58, true);
    for (const x of [8, 11, 20, 23]) {
      beam(x, 10.2, 0.13, 0.67, 0.13, 0);
      prop(x, 1, 8, 2.1, true);
    }
    for (const x of [9.5, 21.5]) beam(x, 10.2, 3, 0.085, 0.08, 0.47);
    for (const x of [4, 27]) prop(x, 7, 6, 1.65, true);
  }
  if (id === "plain" || id === "approach")
    for (const x of [2, 8, 19, 26]) detail(2, x, 1, 2.35 + noise(x, seed, 3));
  if (id === "approach")
    for (const x of [5, 15, 25])
      for (const y of [2, 5]) prop(x, y, 6, 1.38, true);
  if (id === "lane") for (const y of [8, 22]) detail(2, 1, y, 3);
  if (id === "ford")
    for (const y of [6, 13, 20, 27]) {
      prop(2.7, y, 0, 1.14);
      prop(6.4, y + 2, 9, 1.24);
    }
  if (id === "outskirts" || id === "eastRoad")
    prop(id === "outskirts" ? 27 : 4, 1.65, 5, 2.6, true);
  if (id === "south") prop(8, 6, 7, 2.1, true);
  if (id === "fork") {
    for (const x of [3.25, 20.75]) {
      for (const y of [8.8, 12.2]) {
        beam(x, y, 0.22, 0.82, 0.22, 0);
        prop(x, y, 8, 0.7, true);
      }
    }
    for (const x of [10, 13])
      for (const y of [4, 17]) prop(x, y, 6, 1.55, true);
  }
  if (id === "wangyouGraves") {
    for (const [x, y] of [[13, 4.6], [14.55, 4.9], [16, 4.6], [11.8, 8]])
      detail(1, x, y, 1.04);
    for (const x of [12.2, 16.8]) prop(x, 4.7, 3, 1.52, true);
  }
  if (id === "bend" || id === "eastBend") {
    prop(9, 5, 6, 1.5, true);
    const [a, b] = waters[id][0];
    if (id === "bend") detail(2, a, b, 3.4);
    else prop(a, b, 4, 3.2, true);
  }
  if (id === "turn" || id === "eastTurn") {
    prop(6, 11, 6, 1.5, true);
    if (id === "turn") {
      for (const [x, y] of [
        [8, 6],
        [10, 5],
        [12, 7],
        [9, 9],
        [13, 10],
      ])
        prop(x, y, 2, 2.2 + noise(x, y, seed), true);
      prop(10.8, 9.5, 7, 1.95, true);
    } else {
      for (const [x, y, h] of [
        [9, 7, 2.65],
        [11, 7, 3.8],
        [12, 9, 2.25],
      ])
        prop(x, y, 8, h, true);
      detail(2, 10, 9.2, 3.28);
      for (const x of [8, 10, 12]) prop(x, 10, 1, 1.32, true);
    }
  }
  if (id === "cityBend") {
    for (const x of [4, 7, 9]) prop(x, 11, 6, 1.65, true);
    for (let y = 2; y <= 10; y += 2) beam(9, y, 0.13, 0.6, 0.13, 0);
    beam(9, 6, 0.08, 0.09, 8, 0.42);
  }
  if (id === "cityRoad") {
    for (const x of [1, 8]) prop(x, 1.75, 5, 3.2, true);
    place(14, 4.5, 2, 3.7, 4.15);
    for (const x of [3, 6]) prop(x, 3, 6, 1.85, true);
  }
}
