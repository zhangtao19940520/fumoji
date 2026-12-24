import { open } from "../content/validate";
import type { Facing, Point, MapDef, SceneDef } from "../content/types";
export const offsets = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
} as const;
export function move(
  map: MapDef,
  scene: SceneDef,
  from: Point,
  direction: Facing,
  flags: readonly string[],
) {
  const [dx, dy] = offsets[direction];
  const next = { x: from.x + dx, y: from.y + dy };
  const matches = (p: Point) => p.x === next.x && p.y === next.y;
  if (!open(map, next) || scene.objects.some((o) => o.solid && matches(o)))
    return { position: from, reason: "前方有阻挡" };
  const exit = scene.exits.find(matches);
  if (exit?.requiresFlag && !flags.includes(exit.requiresFlag))
    return { position: from, reason: "通道尚未开放" };
  return { position: next, exit };
}
