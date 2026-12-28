import { hitStopEnd, impact, release, type TwinStrike } from "./replay";

// Blade intersection or midpoint of both tips in the 768 × 512 atlas cells.
const contacts = { cross: [618, 175], rush: [752, 243], dive: [630, 466] };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function twinLunge(
  t: number,
  [tx, ty]: number[],
  move: TwinStrike,
  { x, y, height }: { x: number; y: number; height: number },
) {
  const [px, py] = contacts[move];
  const wind = clamp(t / release);
  const advance = clamp((t - release) / (impact - release));
  const retreat = clamp((t - 0.57) / 0.38);
  const back = retreat * retreat * (3 - 2 * retreat);
  const dive = move === "dive";
  const travel =
    (move === "rush" ? advance ** 2 : advance * (2 - advance)) * (1 - back);
  const jump = Math.sin(Math.PI * advance);
  const pose =
    t < 0.04 || t >= 0.89
      ? "ready"
      : t < (dive ? 0.24 : 0.29) || t > 0.68
        ? "coil"
        : move;
  // Tilt into low targets, leaving the leading foot inside the arena.
  const low = clamp((ty + (1 - py / 512) * height - 97) / 11);
  const angle = low * (move === "rush" ? 0.33 : 0.56);
  const dx = (px - 384) / 512,
    dy = (py - 256) / 512;
  const reach = dx * Math.cos(angle) - dy * Math.sin(angle);
  const rise = 0.5 - dx * Math.sin(angle) - dy * Math.cos(angle);
  // The right boot extends past the crossing point of the two swords.
  const size = dive
    ? Math.min(height, ((ty - 2) * 512) / py)
    : move === "cross"
      ? Math.min(
          height,
          (99 - ty) / (0.62 * Math.cos(angle) + 0.05 * Math.sin(angle)),
        )
      : height;
  const landing = ty + size * rise;
  const lift = dive
    ? Math.min(27, y - size - 3, Math.max(0, landing - size - 1))
    : move === "cross"
      ? 5
      : 0;
  const currentHeight = height + (size - height) * travel;
  const follow = clamp((t - hitStopEnd) / 0.16);
  return {
    pose,
    height: currentHeight,
    left: x + (tx - x) * travel,
    top: Math.max(
      currentHeight + 1,
      y +
        (landing - y) * travel -
        lift * jump -
        6 * Math.sin(Math.PI * retreat),
    ),
    offset: -100 * reach * travel - 5 * wind * (1 - advance),
    tilt:
      (pose === move ? angle + follow * (move === "rush" ? 0 : 0.09) : 0) +
      "rad",
    contact: [px - 128, py],
  };
}
