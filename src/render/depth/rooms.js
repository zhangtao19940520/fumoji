import { roomShell } from "./villageInterior";
import { villageRooms } from "../../content/villageRooms";
export { villageRooms };
// Inclusive side posts and the last floor row on each interior map.
export const roomWalls = {
  "2-10": [3, 20, 19],
  "2-11": [3, 21, 17],
  "2-12": [3, 20, 20],
  "2-13": [3, 21, 18],
  "2-14": [3, 17, 8],
  "2-15": [3, 20, 21],
  "2-16": [3, 14, 11],
  "2-17": [3, 16, 13],
  "2-1": [3, 17, 18],
  "2-2": [3, 17, 18],
  "2-3": [3, 17, 18],
  "2-4": [3, 15, 16],
  "2-5": [4, 18, 18],
  "2-6": [3, 16, 18],
  "2-7": [3, 23, 21],
  "2-9": [1, 18, 13],
};

// Coordinates are the bottom centre of each prop on the original tile grid.
const bed = 0,
  desk = 1,
  books = 2,
  plum = 3,
  herbs = 4,
  furnace = 5,
  stove = 6,
  vegetables = 7,
  meal = 8,
  cushion = 9,
  screen = 10,
  jars = 11,
  brazier = 15;

export function furnish(k, sceneId, place, prop, beam, fire, detail) {
  if (/^2-1[0-7]$/.test(k)) {
    for (const [index, x, y, h, w] of villageRooms[sceneId].items)
      place(index, x, y, h, w);
    // Keep the shop counters on their original service rows.
    if (sceneId === "market") place(43, 10.43, 9.15, 1.22, 5.9);
    if (sceneId === "smith") {
      place(44, 11, 10.85, 1.56, 1.65);
      fire(6.7, 7);
    }
    if (sceneId === "stove") fire(5, 7);
    if (sceneId === "mad") fire(11, 5);
    return;
  }
  function onCounter(index, x, y, h) {
    const item = place(index, x, y, h);
    item.body.position.y = item.caster.position.y = 0.82;
    item.body.material.depthTest = false;
    item.shade.visible = false;
  }
  function counter(x, y, w) {
    beam(x, y, w, 0.61, 0.72, 0);
    beam(x, y, w + 0.1, 0.12, k === "2-9" ? 0.95 : 0.85, 0.61);
    for (let i = 0.15; i < w; i += 1)
      beam(x - w / 2 + i, y + 0.36, 0.08, 0.6, 0.09, 0);
  }
  if (["2-1", "2-2", "2-3"].includes(k)) {
    place(bed, k === "2-2" ? 14.5 : 5.6, k === "2-2" ? 3 : 4, 3.4);
    place(books, 5.25, 12, 3.5, 4.25);
    if (sceneId === "master") place(books, 8.75, 12, 3.5, 4.25);
    else detail(sceneId === "home" ? 14 : 8, 9, 12, 2.65, 4.2);

    if (sceneId === "master") detail(10, 6.5, 14.4, 2.35, 3.65);
    else place(desk, 6.5, 14.25, 2.15, 4.45);
    place(cushion, 6.5, 15, 1.05, 2);
    // Column 14 starts with a resident or note at row 8.
    for (const y of [10, 12])
      place(screen, 14, y, y === 10 ? 1.98 : 2.35, 1.12);
    if (k === "2-1") {
      place(screen, 11.5, 2.25, 2.7, 4.8);
      detail(10, 11.5, 5, 2.3, 3.72);
      place(cushion, 11.5, 4, 0.83);
      place(plum, 15, 3, 1.5);
    } else if (k === "2-2") {
      place(books, 5.5, 3, 3.05);
      detail(9, 14.3, 6, 2.85, 3.65);
      place(screen, 14.3, 15, 2.45, 4.7);
      place(plum, 4, 9, 1.8);
      place(jars, 4, 6, 1.28);
    } else {
      place(books, 11.5, 6, 3.15);
      detail(8, 14.8, 6, 2.6, 3.1);
      place(plum, 16, 17, 1.6);
      place(jars, 4, 9, 1.32);
    }
  }
  if (k === "2-4") {
    for (const y of [2, 5, 12, 14])
      for (const x of [5, 9, 13]) {
        if (x === 5 && y === (sceneId === "east" ? 12 : 5)) {
          place(plum, 4, y, 1.4);
          place(jars, 6, y, 1.16);
          continue;
        }
        if (x === 9 && y === 12) {
          detail(
            sceneId === "east" ? 11 : 14,
            x,
            y,
            sceneId === "east" ? 2.24 : 1.7,
            2.6,
          );
          continue;
        }
        const bunk = place(bed, x, y, 2.24, 3.25);
        if (sceneId === "east") bunk.body.material.color.setHex(0xffd7bf);
      }
    place(books, 13.55, 7, 2.2, 2.25);
    counter(13.55, 9, 1.84);
    onCounter(sceneId === "east" ? plum : brazier, 13.55, 9, 1.35);
    for (const x of [7, 11]) prop(x, 2, 15, 1.14);
  }
  if (k === "2-5") {
    detail(12, 6.5, 3, 2.1, 3.12);
    detail(13, 16, 6, 1.85, 2.5);
    place(jars, 10.5, 3, 1.85);
    place(stove, 15.5, 3, 2.95);
    place(stove, 16, 10, 3.4, 3.5);
    fire(16, 10);
    fire(15, 3);
    place(meal, 16, 14, 2.1, 3.3);
    place(meal, 16, 17, 1.48, 3.2);
    place(jars, 5, 7, 1.1);
    place(vegetables, 5, 11, 1.1);
    detail(12, 5, 6, 1.38);
    place(vegetables, 6.5, 17, 1.5, 4);
    place(jars, 4.8, 15, 1.35);
  }
  if (k === "2-6") {
    place(furnace, 9.5, 9, 4.8);
    fire(9.5, 9);
    for (const x of [4.5, 14.5]) {
      place(herbs, x, 5, 2.32, 2.45);
      detail(7, x < 10 ? 5 : 14, 11, 2.45, 3.35);
      const edge = x < 10 ? 4 : 15;
      place(brazier, edge, 15, 1.35);
      fire(edge, 15);
    }
    for (const x of [7, 12]) prop(x, 2.25, 15, 1.55);
  }
  if (k === "2-9") {
    // The visible cabinet occupies about 82% of its atlas cell.
    function cabinet(x, y, width, height) {
      place(herbs, x, y, height, width / 0.82);
    }
    for (const x of [6, 9, 12, 15]) cabinet(x, 2.3, 3, 2.55);
    for (const x of [7, 10]) cabinet(x, 5.1, 3, 2.35);
    cabinet(14.5, 5.1, 2, 2.35);
    place(jars, 6, 3, 1.15);
    for (const y of [4, 6]) place(jars, 2.8, y, 1.68);
    for (const x of [5.5, 13.5]) {
      counter(x, 12, 5.9);
      onCounter(jars, x - 1.65, 12.05, 1.15);
      onCounter(vegetables, x + 1.65, 12.05, 0.93);
    }
    // Leave the middle of row 8 for the two attendants behind the till.
    counter(11, 9.05, 10.9);
    counter(7.5, 8.1, 3.9);
    counter(14.5, 8.1, 3.9);
    place(jars, 11, 8, 1.08);
    for (const x of [6, 10, 13]) place(jars, x, 7, 1.12);
    for (const x of [7, 14.5]) onCounter(vegetables, x, 8.1, 1.1);
    for (const x of [8.5, 15.5]) onCounter(jars, x, 9.15, 1.15);
    place(plum, 16.2, 7, 1.9);
    detail(6, 3, 7, 2.3);
    detail(5, 3, 10.15, 1.68);
  }
  if (k === "2-7") {
    for (const x of [6, 20]) {
      fire(x, 10);
      detail(4, x, 8, 2.3);
      for (const y of [5, 14, 18]) prop(x < 10 ? 3 : 23, y, 15, 1.45);
    }
    for (const x of [9, 16])
      for (let y = 11; y <= 14; y++) place(cushion, x, y, 0.57);
  }
}

// Join neighbouring blocked tiles into wooden plinths. Only their exposed
// edges get trim, so beds and shelves share a continuous base.
export function drawRoomBases(g, map, data, size) {
  const room = villageRooms[data.sceneId];
  if (room)
    return roomShell(g, map, data, size, roomWalls[map.mapId], room.rug);
  const bounds = {
    "2-1": [4, 16, 3, 17],
    "2-2": [4, 16, 3, 17],
    "2-3": [4, 16, 3, 17],
    "2-4": [4, 14, 3, 14],
    "2-5": [5, 17, 3, 17],
    "2-6": [4, 15, 3, 16],
    "2-7": [4, 22, 3, 20],
  }[map.mapId];
  if (!bounds) return;
  const [left, right, top, bottom] = bounds;
  const reserved = new Set(
    data.objects
      .filter((o) => !o.presentation && !o.hideWhen)
      .map((o) => o.y * map.width + o.x),
  );
  function base(x, y) {
    return (
      x >= left &&
      x <= right &&
      y >= top &&
      y <= bottom &&
      map.blocked[y][x] === "1" &&
      !reserved.has(y * map.width + x)
    );
  }
  g.save();
  g.scale(size, size);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      if (!base(x, y)) continue;
      g.fillStyle = "#692d1c88";
      g.fillRect(x, y, 1, 1);
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        if (base(x + dx, y + dy)) continue;
        const depth = dy === 1 ? 0.22 : 0.09;
        const a = x + (dx === 1 ? 1 - depth : 0),
          b = y + (dy === 1 ? 1 - depth : 0);
        g.fillStyle = "#31170f";
        g.fillRect(a, b, dx ? depth : 1, dy ? depth : 1);
        g.fillStyle = "#b27442";
        g.fillRect(
          a + (dx ? 0.03 : 0),
          b + (dy ? 0.03 : 0),
          dx ? 0.03 : 1,
          dy ? 0.03 : 1,
        );
      }
    }
  g.restore();
}
