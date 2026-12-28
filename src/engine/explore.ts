import { open } from "../content/validate";
import type { Facing, Point, MapDef, SceneDef } from "../content/types";
export const offsets = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
} as const;
export function objectVisible(
  object: SceneDef["objects"][number],
  flags: readonly string[],
) {
  return (
    (!object.showWhen || flags.includes(object.showWhen)) &&
    (!object.unlessFlag || !flags.includes(object.unlessFlag)) &&
    !object.hideWhen?.every((flag) => flags.includes(flag))
  );
}
export function exitLocked(
  exit: SceneDef["exits"][number],
  flags: readonly string[],
) {
  return (
    (exit.requiresFlag && !flags.includes(exit.requiresFlag)) ||
    (exit.unlessFlag && flags.includes(exit.unlessFlag))
  );
}
export function facingTarget(scene: SceneDef, from: Point, facing: Facing) {
  const [dx, dy] = offsets[facing];
  const matches = (target: Point) =>
    target.x === from.x + dx && target.y === from.y + dy;
  const ahead = scene.objects.find((o) =>
    o.interactionPoints ? o.interactionPoints.some(matches) : matches(o),
  );
  // The hall's third transparent cache is on walkable floor.
  return (
    ahead ??
    scene.objects.find(
      (o) =>
        o.presentation === "hidden" &&
        !o.interactionPoints &&
        o.x === from.x &&
        o.y === from.y,
    )
  );
}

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
  const exit = scene.exits.find(matches);
  if (
    (!exit && !open(map, next)) ||
    scene.objects.some((o) => o.solid && matches(o))
  )
    return { position: from, reason: "前方有阻挡" };
  if (exit && exitLocked(exit, flags))
    return { position: from, reason: "通道尚未开放" };
  return { position: next, exit };
}
