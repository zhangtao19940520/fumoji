import type { MapDef, Point } from "../content/types";

// Original meadow maps also contain disconnected patches. Keep geometry
// and the overview on the same component without changing the engine map.
export function fieldMask(map: MapDef, spawn: Point) {
  if (!/^1-(21|22|25|26|27|28|30|31|32)$/.test(map.mapId)) return map.blocked;
  const rows = map.blocked.map((row) => Array<string>(row.length).fill("1"));
  const queue = [spawn];
  for (const { x, y } of queue) {
    if (map.blocked[y]?.[x] !== "0" || rows[y][x] === "0") continue;
    rows[y][x] = "0";
    queue.push(
      { x: x - 1, y },
      { x: x + 1, y },
      { x, y: y - 1 },
      { x, y: y + 1 },
    );
  }
  return rows.map((row) => row.join(""));
}
