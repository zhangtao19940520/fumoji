import type { MapDef, Point } from "../content/types";

// Texture coordinates refer to tile corners. Test the centre of the landing cell.
export const runnerBounds = { left: 10.5, top: 7, width: 5, height: 13.5 };

export function woodenDeck(mapId: string, x: number, y: number) {
  return (
    (mapId === "1-10" && y === 4) ||
    (mapId === "1-11" && (x === 4 || x === 5)) ||
    (mapId === "1-23" && (x === 15 || x === 16) && y >= 19 && y <= 27) ||
    (mapId === "1-24" && (x === 11 || x === 12) && y <= 2) ||
    (mapId === "1-4" && x >= 9 && x <= 22 && y >= 4 && y <= 6) ||
    (mapId === "1-8" && x >= 3 && x <= 6)
  );
}

export function stoneSteps(mapId: string, id: number) {
  return (
    (["1-3", "1-4"].includes(mapId) && [80, 81, 82].includes(id)) ||
    (["1-5", "1-6"].includes(mapId) && [21, 22].includes(id))
  );
}

export function fieldFooting(id: string, x: number, y: number) {
  if (id === "ford") return "planks";
  if (
    ["cityRoad", "cityBend", "approach"].includes(id) ||
    (id === "slope" && x >= 6 && x <= 25 && y >= 8 && y <= 9)
  )
    return "stone";
}

export function footing(map: MapDef, { x, y }: Point, sceneId?: string) {
  const field = sceneId && fieldFooting(sceneId, x, y);
  if (field) return field;
  const { mapId, tiles } = map;
  const { left, top, width, height } = runnerBounds;
  if (
    mapId === "2-7" &&
    x + 0.5 >= left &&
    x + 0.5 <= left + width &&
    y + 0.5 >= top &&
    y + 0.5 <= top + height
  )
    return "carpet";
  if (mapId.startsWith("3-")) return "cavern";
  if (mapId === "1-1" || stoneSteps(mapId, tiles?.[y]?.[x] ?? -1))
    return "stone";
  if (mapId.startsWith("2-") || woodenDeck(mapId, x, y)) return "planks";
  return "grass";
}
