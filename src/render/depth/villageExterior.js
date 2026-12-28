import { folkRect } from "./residents";
import { exitGuide } from "./exits";
import { villageWater } from "./villageWater";

// The first row of the sheet contains back walls. North entrances have
// a stone landing above the roof and no door painted on the near wall.
const rear = { market: 0, xia: 1, mad: 2 };
const front = { smith: 3, cai: 4, meng: 5, hunter: 6, stove: 7, dong: 8 };
export const houseRects = [
  [16, 10, 500, 310],
  [524, 10, 486, 310],
  [1019, 10, 496, 310],
  [14, 345, 502, 321],
  [520, 345, 495, 321],
  [1020, 345, 502, 321],
  [5, 691, 510, 307],
  [519, 677, 499, 321],
  [1021, 691, 502, 307],
];

export function villagePlan(map, scene) {
  const town = scene.sceneId === "wangyou";
  const yard = scene.sceneId === "murong";
  const forest = scene.sceneId === "miasma";
  if (!town && !yard && !forest) return;
  const buildings = [];
  const cover = [],
    rails = [],
    wells = [];
  const reserved = new Set();
  const key = (x, y) => y * map.width + x;
  function reserve(x, y, w, h) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) reserved.add(key(i, j));
  }
  for (const e of scene.exits) {
    if (buildings.some((b) => b.to === e.to)) continue;
    const { x, y, dir } = exitGuide(scene, e);
    const back = dir === "south";
    const sprite = (back ? rear : front)[e.to];
    const hall = e.to === "bedroom";
    if (sprite == null && !hall) {
      // Keep paths through the outer fence clear beyond each gate.
      if (dir === "east") reserve(e.x, e.y, map.width - e.x, 1);
      if (dir === "west") reserve(0, e.y, e.x + 1, 1);
      if (dir === "south") reserve(e.x, e.y, 1, map.height - e.y);
      if (dir === "north") reserve(e.x, 0, 1, e.y + 1);
      continue;
    }
    const foot = back ? y + 2 : y;
    buildings.push({ x, y, foot, back, hall, sprite, to: e.to });
    reserve(x - (hall ? 2 : 1), foot - 2, hall ? 5 : 3, 3);
  }
  if (town) {
    reserve(12, 20, 8, 7);
    reserve(5, 5, 3, 2);
  }
  if (yard) {
    reserve(5, 0, 15, 2);
    reserve(9, 8, 2, 1);
    reserve(16, 7, 4, 2);
  }
  for (const e of [...scene.exits, ...scene.triggers]) reserve(e.x, e.y, 1, 1);
  if (forest) reserve(19, 16, 5, 2);
  for (const [y, tiles] of map.tiles.entries())
    for (const [x, id] of tiles.entries()) {
      if (id === 70) {
        wells.push({ x: x + 0.5, y });
        reserve(x, y - 1, 2, 2);
      }
      if ([22, 23, 51].includes(id) && map.blocked[y][x] === "1") {
        rails.push({ x, y, horizontal: id === 22 });
        reserve(x, y, 1, 1);
      }
    }
  // An empty meadow tile can still be blocked. Only the contact line needs
  // a solid silhouette. Keep the foliage low immediately below a walkable tile.
  const open = (x, y) => map.blocked[y]?.[x] === "0";
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      if (open(x, y) || reserved.has(key(x, y))) continue;
      const low = open(x, y - 1) || open(x - 1, y - 1) || open(x + 1, y - 1);
      const edge = low || open(x - 1, y) || open(x + 1, y) || open(x, y + 1);
      const trunk = [8, 48, 24].includes(map.tiles[y][x]);
      if (edge || trunk || (x + 2 * y) % 5 === 0)
        cover.push({ x, y, edge, low, trunk });
    }
  return { town, yard, forest, buildings, cover, rails, wells };
}

// These are centre lines on the walkable ground, in engine coordinates.
const lanes = {
  wangyou: [
    [
      [0, 8.5],
      [8, 8.5],
      [14, 9],
      [18, 9.5],
      [28, 9.5],
    ],
    [
      [15.5, 9],
      [15, 12],
      [14.7, 16],
      [15.5, 19.6],
    ],
    [
      [15.5, 17],
      [11.8, 17],
      [9, 18.3],
      [8, 21],
      [5, 25],
      [5, 30],
    ],
    [
      [6, 8.5],
      [6, 11],
    ],
    [
      [6, 13.6],
      [6, 15],
    ],
    [
      [10, 8.6],
      [10, 7],
    ],
    [
      [20, 9.3],
      [20, 6],
    ],
    [
      [15, 16],
      [17, 15.5],
      [21, 15.5],
      [21, 20],
    ],
    [
      [17, 15.5],
      [17, 14],
    ],
    [
      [21, 15.5],
      [21, 14],
    ],
  ],
  murong: [
    [
      [11.5, 2.5],
      [12, 5],
      [12, 8],
    ],
    [
      [12, 8],
      [11, 10],
      [10.5, 13.5],
      [9.5, 14.6],
      [7, 14.6],
      [7, 13],
    ],
    [
      [12, 6],
      [5, 6],
      [5, 5],
    ],
    [
      [12, 6],
      [17.5, 5.3],
    ],
  ],
  miasma: [
    [
      [4.5, 0],
      [5, 7],
      [7, 11.5],
      [12, 13],
      [15, 15.5],
      [21, 16.5],
    ],
    [
      [15, 15.5],
      [15, 10],
      [15, 7],
      [13, 6.5],
      [13, 5],
    ],
  ],
};

export function villageGround(g, size, scene, plan, noise, folkArt) {
  const { town, yard, forest, buildings, cover, rails } = plan;
  g.save();
  g.scale(size, size);
  g.translate(0.5, 0.5);
  function wash(x, y, rx, ry, color) {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const brush = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    brush.addColorStop(0, color);
    brush.addColorStop(1, color.slice(0, 7) + "00");
    g.fillStyle = brush;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  if (forest) {
    g.fillStyle = "#133c3d62";
    g.fillRect(-1, -1, 26, 26);
    wash(19.5, 16.5, 5.8, 3.2, "#93bf83cb");
    for (let i = 0; i < 56; i++)
      wash(
        17 + noise(i, 1, 4) * 6,
        15.5 + noise(i, 2, 4) * 2,
        1.4,
        0.22,
        "#cbe6a448",
      );
  }
  for (const [i, line] of lanes[scene.sceneId].entries()) {
    const width = i < 3 && !forest ? 1.2 : 0.85;
    for (let j = 1; j < line.length; j++) {
      const [x, y] = line[j - 1],
        dx = line[j][0] - x,
        dy = line[j][1] - y;
      const n = Math.ceil(Math.hypot(dx, dy) * 5);
      for (let l = 0; l < n; l++) {
        const a = x + (dx * l) / n + 0.09 * Math.sin(l * 0.45),
          b = y + (dy * l) / n + 0.08 * Math.sin(l * 0.6),
          r = width * (0.825 + 0.28 * noise(a, b, 5));
        wash(a, b, r, r, forest ? "#ae9c6c3a" : "#cca46e2c");
        for (let t = 0; t < 9; t++) {
          const u = a + (noise(l, t, i) - 0.5) * 1.9 * r,
            v = b + (noise(l, j, t) - 0.5) * 1.8 * r;
          g.fillStyle = t % 3 ? "#7052303d" : "#ffdf9f44";
          g.beginPath();
          g.ellipse(
            u,
            v,
            0.015 + noise(u, v, j) * 0.052,
            0.023,
            t,
            0,
            Math.PI * 2,
          );
          g.fill();
        }
      }
    }
  }
  for (const { x, y } of [...cover, ...rails])
    wash(x, y, 1.55, 1.35, forest ? "#0b2d2bad" : "#1f371e85");
  for (const { x, y, foot, back, hall } of buildings) {
    wash(x, foot + 0.23, hall ? 3.4 : 2.3, 0.64, "#211910dd");
    // The top of a north-facing doorway is just visible beyond the ridge.
    if (!hall)
      g.drawImage(
        folkArt,
        ...folkRect(13),
        x - 0.67,
        back ? y - 0.39 : y + 0.04,
        1.34,
        back ? 0.78 : 0.64,
      );
  }
  g.restore();
  if (town || yard) villageWater(g, size, town, noise);
}

export function dressVillage(
  plan,
  flags,
  { house, goods, prop, beam, noise, fence },
) {
  const { buildings, cover, rails, wells, town, yard, forest } = plan;
  for (const b of buildings) {
    const item = house(b);
    if (b.to === "cai" && !flags.includes("F206"))
      item.body.material.color.setHex(0xb4bbc7);
    item.shade.scale.set(b.hall ? 3.2 : 2.1, 1, 0.48);
    item.shade.material.opacity = 0.77;
  }
  for (const { x, y } of wells) prop(x, y, 7, 2.06, true);
  for (const { x, y, horizontal } of rails) {
    beam(x, y, 0.14, 0.87, 0.14, 0);
    for (const h of [0.23, 0.57])
      beam(x, y, horizontal ? 1.04 : 0.09, 0.11, horizontal ? 0.09 : 1.04, h);
    if (noise(x, y, 3) < 0.54)
      prop(x, y, noise(x, y, 1) < 0.22 ? 1 : 0, 0.55 + noise(x, y, 2) * 0.34);
  }
  for (const { x, y, edge, low, trunk } of cover) {
    const r = noise(x, y, 3);
    const small = low || (edge && !trunk);
    const bamboo = !small && (r < 0.22 || (forest && r < 0.4));
    const i = bamboo ? 2 : small && r < 0.4 ? 9 : r > 0.82 && small ? 1 : 3;
    const h = low
      ? 0.96 + r * 0.35
      : small
        ? 1.16 + r * 0.37
        : bamboo
          ? 2.8
          : 1.84 + r * 0.95;
    const tree = prop(x, y, i, h, !small && trunk);
    tree.body.material.color.setScalar(0.65 + noise(x, y, 1) * 0.32);
  }
  if (town) {
    for (const y of [4.55, 6.45]) beam(6, y, 3, 0.19, 0.1, 0);
    for (const x of [4.55, 7.45]) beam(x, 5.5, 0.11, 0.19, 1.9, 0);
    for (const x of [5, 6, 7]) {
      prop(x, 5, 1, 1.1);
      prop(x, 6, 0, 0.8);
    }
    for (const x of [11.65, 19.35])
      for (let y = 20; y <= 26; y++) {
        const r = noise(x, y, 4);
        if (r < 0.75) prop(x, y + r * 0.3, r > 0.4 ? 9 : 0, 0.46 + r * 0.82);
      }
    if (!flags.includes("F202")) fence(5, 27);
    for (const x of [14.52, 16.48]) {
      for (const y of [19, 27]) {
        beam(x, y, 0.24, 1.08, 0.24, 0);
        beam(x, y, 0.36, 0.13, 0.36, 1.08);
      }
      beam(x, 23, 0.09, 0.1, 8.9, 0.44);
      for (let y = 19; y <= 27; y += 2) beam(x, y, 0.16, 0.68, 0.16, 0);
    }
  }
  if (yard) {
    for (const x of [5, 9]) prop(x, 13, 6, 1.42, true);
    for (const x of [16, 19]) prop(x, 8, 6, 1.58, true);
    beam(9.6, 8, 1.72, 0.48, 0.74, 0);
    beam(9.6, 8, 1.9, 0.1, 0.88, 0.48);
    goods(12, 17.5, 8, 2.34, 2.8);
  }
}
