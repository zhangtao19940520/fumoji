import { release, impact, hitStopEnd, type Strike } from "./replay";
// The thrust frame has its tip at (762, 216) in a 768 × 512 cell.
// Travel in arena percentages, subtract the reach in sprite-height units.
export const soloStance = { x: 22, y: 78, height: 53 };
export const duoStance = { x: 27, y: 79, height: 46 };

export function swordLunge(
  t: number,
  [tx, ty]: number[],
  strike: Strike,
  { x, y, height } = soloStance,
) {
  const progress = Math.max(0, Math.min(1, (t - release) / (impact - release)));
  const back = Math.max(0, Math.min(1, (t - 0.59) / 0.34));
  const direction = strike === "cleave" ? 1 : strike === "rising" ? -1 : 0;
  const travel =
    progress ** (direction === 1 ? 1.3 : 2) *
    (1 - back * back * (3 - 2 * back));
  // Freeze the blade at contact, then finish the arc before stepping back.
  const prep = Math.sin(Math.PI * progress);
  const follow = Math.max(0, Math.min(1, (t - hitStopEnd) / 0.13));
  const arc =
    direction * (0.36 * follow - 0.58 * Math.min(1, (1 - progress) * 1.8));
  const pose =
    t < (direction ? 0.26 : 0.29)
      ? direction < 0
        ? "recover"
        : "draw"
      : t < (direction ? 0.62 : 0.59)
        ? "thrust"
        : t < 0.88
          ? "recover"
          : "ready";
  // Pivot at the sword arm, keeping low strikes inside the arena.
  const reach = 0.74 * height;
  const pivot = (30 / 53) * height;
  // Land above the thrust for the chop and below it for the upward cut.
  const top = Math.min(90, ty + pivot - direction * 8);
  const angle = Math.asin((ty + pivot - top) / reach);
  return {
    pose,
    direction,
    tilt:
      pose === "thrust"
        ? angle + arc + "rad"
        : pose === "recover" && direction < 0
          ? "-0.26rad"
          : undefined,
    left: x + (tx - x) * travel,
    top:
      y +
      (top - y) * travel +
      (direction === 1 ? -12 : direction === -1 ? 6 : 0) * prep -
      (direction === -1 ? 7 * Math.sin(Math.PI * back) : 0),
    offset:
      -74 * Math.cos(angle) * travel -
      3 * Math.sin(Math.PI * Math.min(1, t / release)),
  };
}
