import type { Point, SceneDef, MapDef, Facing } from "../content/types";
import { open } from "../content/validate";
import { offsets } from "../engine/explore";

export const width = 1672,
  height = 941;
export const foot = ({ x, y }: Point) => ({
  x: 245 + 192 * (x - 1),
  y: 544 + 116 * (y - 1),
});
export const cell = ({ x, y }: Point) => ({
  x: 1 + Math.round((x - 245) / 192),
  y: 1 + Math.round((y - 508) / 116),
});
export function camera(x: number, aspect: number) {
  const span = Math.min(width, height * aspect);
  return { span, left: Math.max(0, Math.min(width - span, x - span / 2)) };
}
export function isPier(m: MapDef) {
  return (
    m.mapId === "demo.coast" &&
    m.width === 9 &&
    m.height === 5 &&
    m.blocked.join("") === "111111111" + "100000001".repeat(3) + "111111111"
  );
}
// Never cross a portal or a scripted tile en route. The engine checks flags on arrival.
export function pathTo(m: MapDef, s: SceneDef, from: Point, to: Point) {
  const queue = [{ ...from, path: [] as Facing[] }];
  const seen = new Set([from.x + "," + from.y]);
  for (const current of queue) {
    if (current.x === to.x && current.y === to.y) return current.path;
    for (const dir of Object.keys(offsets) as Facing[]) {
      const [dx, dy] = offsets[dir],
        x = current.x + dx,
        y = current.y + dy,
        key = x + "," + y;
      if (seen.has(key)) continue;
      const match = (p: Point) => p.x === x && p.y === y;
      if (
        !open(m, { x, y }) &&
        !(
          match(to) &&
          (s.objects.some(
            (o) => match(o) || o.interactionPoints?.some(match),
          ) ||
            s.exits.some(match))
        )
      )
        continue;
      if (
        !match(to) &&
        (s.objects.some((o) => o.solid && match(o)) ||
          s.exits.some(match) ||
          s.triggers.some(match))
      )
        continue;
      seen.add(key);
      queue.push({ x, y, path: [...current.path, dir] });
    }
  }
  return [];
}

export function isTower(m: MapDef, s: SceneDef) {
  return (
    m.mapId === "demo.tower" &&
    m.width === 5 &&
    m.height === 3 &&
    m.blocked.join("/") === "11111/10001/11111" &&
    s.sceneId === "demo.beacon" &&
    !s.objects.length &&
    s.exits.length === 1 &&
    s.exits[0].x === 1 &&
    s.exits[0].to === "demo.harbor" &&
    s.triggers.length === 1 &&
    s.triggers[0].x === 3 &&
    s.triggers[0].eventId === "demo.training"
  );
}
export function towerCell(x: number, span: number) {
  return x < span * 0.34 ? 1 : x > span * 0.66 ? 3 : 2;
}
