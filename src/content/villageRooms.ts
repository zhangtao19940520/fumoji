import type { MapDef, SceneDef } from "./types";
// Coordinates are the bottom centre of each prop on the original tile grid.
const bed = 0,
  desk = 1,
  books = 2,
  plum = 3,
  herbs = 4,
  forge = 16,
  stove = 6,
  vegetables = 7,
  meal = 8,
  cushion = 9,
  screen = 10,
  jars = 11,
  brazier = 15,
  // The second atlas holds the village trades and household objects.
  anvil = 17,
  blades = 18,
  ore = 19,
  cloth = 20,
  bows = 21,
  hides = 22,
  cot = 23,
  toys = 24,
  painting = 25,
  needlework = 26,
  tea = 27,
  bundles = 29,
  basin = 30,
  mortar = 31,
  woodpile = 47;

// Each set uses the original obstacle islands, even when families share a map.
// Rug bounds are floor coordinates, items use the same foot anchors as chapter one.
type Room = {
  rug: [number, number, number, number, string];
  items: [number, number, number, number, number][];
};
export const villageRooms: Record<string, Room> = {
  dong: {
    rug: [8, 8, 6.1, 4.5, "#295959"],
    items: [
      [cot, 6.6, 2.45, 2.8, 3.7],
      [screen, 9.5, 2.4, 2.5, 2.3],
      [bundles, 4, 11, 1.2, 1.2],
      [books, 5, 8, 2.5, 1.7],
      [toys, 10.5, 10, 2.2, 3],
      [meal, 6.5, 15, 1.45, 3],
      [basin, 19, 14, 1.75, 1.45],
      [cushion, 13.5, 6, 0.6, 1.4],
      [plum, 12, 5, 1.55, 1.6],
      [bundles, 15, 8, 1.25, 1.5],
    ],
  },
  meng: {
    rug: [8.3, 8.3, 5.5, 5, "#7a392b"],
    items: [
      [bed, 17.9, 2.45, 2.75, 3.9],
      [books, 7, 2.45, 2.5, 3],
      [screen, 10.35, 2.45, 2.4, 4],
      [bundles, 4, 11, 1.2, 1.2],
      [books, 5, 8, 2.8, 1.8],
      [desk, 10.5, 10, 1.8, 3],
      [plum, 12, 5, 1.8, 1.6],
      [cushion, 13.5, 6, 0.6, 1.4],
      [tea, 15, 8, 1.25, 1.5],
      [cloth, 19, 14, 2.45, 1.65],
      [meal, 6.5, 15, 1.5, 3],
    ],
  },
  hunter: {
    rug: [8.3, 9, 5.3, 4, "#664828"],
    items: [
      [cot, 17.6, 2.45, 2.8, 3.7],
      [hides, 7.2, 2.45, 2.4, 3.6],
      [bundles, 4, 11, 1.2, 1.2],
      [bows, 5, 8, 1.7, 1.8],
      [hides, 10.5, 10, 2.2, 3],
      [basin, 12, 5, 1.6, 1.6],
      [cushion, 13.5, 6, 0.6, 1.4],
      [meal, 6.5, 15, 1.5, 3],
      [bows, 19, 14, 2, 1.65],
      [woodpile, 15, 8, 1.3, 1.6],
    ],
  },
  cai: {
    rug: [11.6, 13.8, 6.3, 4.1, "#534362"],
    items: [
      [cot, 6.4, 2.45, 2.75, 4.2],
      [cloth, 9.5, 2.45, 2.65, 2.65],
      [bundles, 15, 3, 1.4, 1.4],
      [meal, 13, 9, 2.45, 4],
      [screen, 5.5, 9, 2.6, 3],
      [painting, 15, 16, 1.8, 3],
      [basin, 5, 12, 1.3, 1.7],
      [plum, 18, 12, 1.6, 1.6],
    ],
  },
  mad: {
    rug: [9.5, 4.8, 4.2, 3.5, "#59402c"],
    items: [
      [books, 6.3, 2.45, 2.6, 2.8],
      [bundles, 8.5, 2.45, 1.5, 2.1],
      [screen, 10, 10, 2.7, 3],
      [jars, 7, 11, 1.35, 2],
      [cot, 19, 7, 2, 2.9],
      [brazier, 11, 5, 1.3, 1.2],
      [tea, 10, 16, 1.35, 2],
    ],
  },
  xia: {
    rug: [4.5, 10, 5.3, 4.4, "#783439"],
    items: [
      [bed, 6.5, 2.45, 2.7, 4.1],
      [cloth, 10.2, 2.45, 2.7, 3.1],
      [bundles, 13, 12, 1.2, 1.2],
      [books, 5, 6, 2, 2],
      [plum, 10, 5, 1.65, 1.7],
      [screen, 15.5, 11, 2.2, 3.6],
      [needlework, 6, 12, 1.6, 2.7],
      [bundles, 16, 17, 1.5, 2],
    ],
  },
  stove: {
    rug: [4, 5, 3, 3, "#533527"],
    items: [
      [woodpile, 5.5, 2.45, 1.45, 2.4],
      [jars, 7.5, 2.45, 1.26, 1.6],
      [stove, 5, 7, 2.35, 2.3],
      [vegetables, 15.5, 6, 1.85, 2.4],
      [meal, 10, 3, 1.6, 2.7],
      [basin, 14, 3, 1.25, 1.7],
    ],
  },
  bedroom: {
    rug: [10.25, 5, 3.5, 14.5, "#842f29"],
    items: [
      [herbs, 16.4, 2.4, 2.5, 3.4],
      [herbs, 13.5, 2.4, 2.5, 3.4],
      [bed, 6.5, 7, 2.65, 4.4],
      [books, 5.75, 2.45, 2.55, 3.4],
      [plum, 8, 2.45, 1.8, 1.4],
      [screen, 16.5, 7, 2.7, 4.6],
      [plum, 9, 10, 1.6, 1.6],
      [mortar, 16, 12, 1.65, 3],
      [books, 6, 12, 2.25, 3],
      [screen, 6, 16, 2, 4.4],
      [herbs, 17, 16, 2, 4.3],
      [bundles, 4, 21, 1.35, 1.2],
      [basin, 8, 18, 1.4, 1.5],
      [plum, 15, 18, 1.9, 1.6],
    ],
  },
  market: {
    rug: [8.05, 4.45, 4.65, 4.12, "#28574d"],
    items: [
      [bundles, 6.2, 4, 1.1, 1.8],
      [herbs, 11, 4, 1.65, 1.55],
      [cloth, 5.65, 10, 2.45, 2.55],
      [bundles, 13.25, 10.3, 1, 1.35],
    ],
  },
  smith: {
    rug: [5.4, 5.4, 4.2, 3.7, "#443938"],
    items: [
      [blades, 9, 2.4, 2.3, 3.1],
      [ore, 5, 5, 1.35, 1.3],
      [forge, 7, 7, 2.9, 2.9],
      [blades, 13.5, 5, 2.35, 3.5],
      [woodpile, 5.5, 12, 1.3, 1.8],
      [anvil, 11, 6, 1.6, 1.35],
    ],
  },
};

// Release empty floor left behind by the source tiles. Never close a cell
// where an existing save could have placed a player.
export function furnishMap(map: MapDef, scenes: SceneDef[]): MapDef {
  const rooms = scenes.filter(
    (s) => s.mapId === map.mapId && villageRooms[s.sceneId],
  );
  if (!rooms.length) return map;
  const items = rooms.flatMap((s) => villageRooms[s.sceneId].items);
  const blocked = map.blocked.map((line, y) => {
    if (y < 3 || y >= map.height - 2) return line;
    return [...line]
      .map((value, x) => {
        if (value === "0" || x < 4 || x >= map.width - 4) return value;
        if (rooms.some((s) => s.objects.some((o) => o.x === x && o.y === y)))
          return value;
        // The display counter is on row 9 and the keeper stands on row 10.
        if (
          map.mapId === "2-16" &&
          ((y === 9 && x >= 8 && x <= 13) ||
            (y === 10 && x >= 11 && x <= 13))
        )
          return value;
        if (map.mapId === "2-17" && x === 11 && (y === 10 || y === 11))
          return value;
        return items.some(
          ([, u, v, h, w]) =>
            Math.abs(x - u) <= w / 2 && y <= v && y > v - h * 0.65,
        )
          ? "1"
          : "0";
      })
      .join("");
  });
  return { ...map, blocked };
}
