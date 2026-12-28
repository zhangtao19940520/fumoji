import maps from "./maps.json";
import type { Point } from "./types";

// Apply the desktop footprint without modifying the imported map archive.
const source = maps["1-1"];
export const courtMap = { ...source, blocked: [...source.blocked], events: { ...source.events } };
export const residences = [
  ["master", 14, 25],
  ["west", 30, 25],
  ["senior", 14, 28],
  ["east", 30, 28],
  ["home", 14, 31],
  ["kitchen", 30, 31],
] as const;

residences.forEach(([, x, y], index) => {
  const events: Record<string, number[][]> = courtMap.events;
  events[index + 6] = [[x, y], [x + 1, y]];
  for (const row of [y - 1, y]) {
    const line = courtMap.blocked[row];
    courtMap.blocked[row] = line.slice(0, x - 2) + "111111" + line.slice(x + 4);
  }
  // Clear the old two-tile foundation across the approach.
  const front = courtMap.blocked[y + 1];
  courtMap.blocked[y + 1] = front.slice(0, x) + "00" + front.slice(x + 2);
});

export function restoreCourtPosition(position: Point) {
  const { x, y } = position;
  if (source.blocked[y]?.[x] === "0" && courtMap.blocked[y]?.[x] === "1") {
    const door = residences.find(([, col, row]) =>
      x >= col - 2 && x <= col + 3 && (y === row || y === row - 1),
    );
    if (door) return { x: door[1], y: door[2] + 1 };
  }
  return position;
}
