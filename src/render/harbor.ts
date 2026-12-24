import { Graphics } from "pixi.js";
import type { SceneDef, MapDef, Point } from "../content/types";

const hero = [
  "    kk kk   ",
  "   khhhhhk  ",
  "  khhhhhhhk ",
  "  khhkkhhhhk",
  "  khpsppkhk ",
  "  kppkppkpk ",
  "   kpppppk  ",
  " rrkrrrrrk  ",
  "r kkbbbbkkk ",
  " kpkbwwbkkpk",
  "  kbbbbbbkk ",
  "   kk  kk   ",
];
const colors: Record<string, string> = {
  k: "#192030",
  h: "#384053",
  s: "#e59962",
  p: "#ffdda0",
  w: "#fff1c2",
};
export function draw(
  g: Graphics,
  map: MapDef,
  scene: SceneDef,
  pos: Point,
  duel = false,
) {
  g.clear();
  const rect = (x: number, y: number, w: number, h: number, color: string) =>
    g.rect(x, y, w, h).fill(color);
  let seed = 123;
  function rand(n: number) {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  }
  const tower = map.mapId === "demo.tower";
  for (let y = 0; y < 120; y += 4) {
    rect(
      0,
      y,
      216,
      4,
      ["#164965", "#14516c", "#155976", "#10617c", "#126781"][
        Math.floor(y / 24)
      ],
    );
    for (let i = 0; i < 9; i++)
      rect(
        rand(214),
        y + rand(4),
        rand(8) + 1,
        1,
        ["#227c92", "#114762", "#369198"][rand(3)],
      );
  }
  const ox = (9 - map.width) * 12,
    oy = (5 - map.height) * 12;
  const left = ox + 24,
    top = oy + 24,
    width = 216 - left * 2,
    bottom = 120 - top;
  rect(left - 2, bottom - 1, width + 4, 8, "#102f42");
  for (let x = left; x < left + width; x += 12)
    rect(x, bottom, 10, 4, "#593638");
  map.blocked.forEach((row, j) =>
    [...row].forEach((cell, i) => {
      if (cell === "1") return;
      const x = ox + i * 24,
        y = oy + j * 24;
      rect(x, y, 24, 24, "#673e38");
      for (let k = 0; k < 24; k += 6) {
        rect(
          x,
          y + k,
          23,
          5,
          tower ? "#888288" : ["#bf7950", "#cd8755", "#b87047"][rand(3)],
        );
        rect(x, y + k, 23, 1, tower ? "#c4b8a1" : "#eaa766");
        rect(
          x + rand(12),
          y + k + 3,
          rand(9) + 2,
          1,
          tower ? "#69636a" : "#a56145",
        );
        rect(x + 1, y + k + 2, 1, 1, "#684545");
      }
    }),
  );
  for (const x of [left, left + width - 6])
    for (const y of [top - 6, bottom - 2]) {
      rect(x - 1, y, 8, 11, "#402f34");
      rect(x, y, 6, 8, "#875042");
      rect(x, y, 6, 3, "#ffcd86");
      rect(x + 1, y + 4, 4, 1, "#deb26b");
      if (y < top) {
        rect(x + 2, y - 12, 2, 12, "#372937");
        rect(x - 1, y - 11, 8, 8, "#a7412e");
        rect(x, y - 10, 6, 6, "#ff983e");
        rect(x + 1, y - 9, 4, 4, "#ffe991");
        for (let k = 0; k < 14; k++)
          rect(
            x - 3 + rand(10),
            bottom + 11 + rand(10),
            rand(5) + 1,
            1,
            "#efaf60",
          );
      }
    }
  const spot = (p: Point) => [ox + p.x * 24 + 12, oy + p.y * 24 + 12];
  for (const e of [...scene.exits, ...scene.triggers]) {
    const [x, y] = spot(e);
    rect(x - 9, y - 9, 18, 18, "#704434");
    rect(x - 8, y - 8, 16, 16, "#976042");
    for (let i = -4; i <= 4; i++)
      rect(
        x +
          ("to" in e
            ? (e.x === 1 ? -1 : 1) * (3 - Math.abs(i))
            : Math.abs(i) - 2),
        y + i,
        2,
        2,
        "#ffeb95",
      );
  }
  function actor(p: Point, player: boolean) {
    const [x, y] = spot(p);
    rect(x - 9, y + 7, 18, 4, "#643f37");
    hero.forEach((line, j) =>
      [...line].forEach((v, i) => {
        if (v !== " ")
          rect(
            x - 12 + i * 2,
            y - 14 + j * 2,
            2,
            2,
            colors[v] ??
              (v === "b" ? (player ? "#55dacc" : "#ee9c42") : "#de4742"),
          );
      }),
    );
    if (player) {
      for (let i = 0; i < 4; i++)
        rect(x - 4 + i, y - 21 + i, 8 - 2 * i, 1, "#fff6ae");
    } else {
      rect(x - 10, y - 10, 22, 3, "#603a28");
      rect(x - 8, y - 13, 18, 4, "#e6ac54");
      rect(x - 4, y - 15, 10, 2, "#ffe88f");
    }
  }
  if (duel) {
    actor({ x: 1, y: 1 }, true);
    const [x, y] = spot({ x: 3, y: 1 });
    const wood: Record<string, string> = {
      k: "#292135",
      w: "#c06a38",
      l: "#ffce7a",
      s: "#813c2e",
      r: "#ee5036",
      b: "#5dcfbe",
    };
    const puppet = [
      "    kkkk    ",
      "   kllllk   ",
      "  klwwwwsk  ",
      "  kwkkwkkk  ",
      "  kwwwwssk  ",
      "   kkkkkk   ",
      " kkkrrrrkkk ",
      "klwklwwsklwk",
      "kwskwllskwsk",
      " kkksbbskkk ",
      "   klkkwk   ",
      "  kwskkwsk  ",
      "  kkk  kkk  ",
    ];
    rect(x - 10, y + 8, 20, 4, "#643f37");
    puppet.forEach((row, j) =>
      [...row].forEach((v, i) => {
        if (wood[v]) rect(x - 12 + 2 * i, y - 15 + 2 * j, 2, 2, wood[v]);
      }),
    );
    return;
  }
  for (const o of scene.objects) {
    actor(o, false);
    if (o.id === "merchant") {
      const [x, y] = spot(o);
      rect(x - 10, y - 10, 22, 3, "#274752");
      rect(x - 8, y - 13, 18, 4, "#369982");
      rect(x - 4, y - 15, 10, 2, "#89e3bd");
      rect(x - 2, y - 11, 5, 4, "#ffe88f");
    }
  }
  actor(pos, true);
}
