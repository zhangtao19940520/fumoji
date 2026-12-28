import { impact, release } from "./replay";

// Arena coordinates are percentages. Convert sprite offsets and slope using
// the measured width/height ratio so the tip stays on the trajectory.
export function flight(
  t: number,
  [x, y]: number[],
  [tx, ty]: number[],
  height: number,
  aspect: number,
  arc: number,
  grip = 0,
) {
  const draw = Math.min(1, t / release);
  const progress = Math.max(0, Math.min(1, (t - release) / (impact - release)));
  const handX = x + (height * (0.24 - 0.12 * draw)) / aspect;
  const handY = y + height * (0.13 - 0.1 * draw);
  const lift = arc * height * 4;
  const launch = Math.atan2(ty - handY - lift, (tx - handX) * aspect);
  const sx = handX + (Math.cos(launch) * height * grip) / aspect;
  const sy = handY + Math.sin(launch) * height * grip;
  return {
    progress,
    left: sx + (tx - sx) * progress,
    top: sy + (ty - sy) * progress - lift * progress * (1 - progress),
    angle: Math.atan2(ty - sy - lift * (1 - 2 * progress), (tx - sx) * aspect),
  };
}
