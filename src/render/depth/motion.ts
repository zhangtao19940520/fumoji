import type { Point, Facing } from "../../content/types";
import { offsets } from "../../engine/explore";

// Orthographic projection scales depth by sin(pitch). Correct it so each
// logical tile projects to a square, including on portrait screens.
export const pitch = (54 * Math.PI) / 180;
export const unit = 1.54;
export const row = unit / Math.sin(pitch);
export const deck = ({ x, y }: Point) => ({
  x: (x - 4) * unit,
  z: (y - 2) * row,
});
export function tile(x: number, z: number) {
  const p = { x: Math.round(x / unit) + 4, y: Math.round(z / row) + 2 };
  return p.x >= 1 && p.x <= 7 && p.y >= 1 && p.y <= 3 ? p : undefined;
}

// Retain each engine-approved corner even when several inputs arrive in one frame.
export function stride(start: Point) {
  let foot = start,
    tail = start,
    elapsed = 0,
    index = 0;
  const steps: { to: Point; dir: Facing }[] = [];
  function reset(p: Point) {
    foot = tail = p;
    steps.length = 0;
    elapsed = 0;
  }
  function enqueue(to: Point, dir: Facing) {
    if (to.x === tail.x && to.y === tail.y) return;
    const [dx, dy] = offsets[dir];
    if (tail.x + dx !== to.x || tail.y + dy !== to.y) return reset(to);
    steps.push({ to, dir });
    tail = to;
  }
  function advance(ms: number, instant = false) {
    if (instant) reset(tail);
    elapsed += ms;
    while (steps.length) {
      const duration = 170 / Math.min(2.6, 1 + 0.55 * (steps.length - 1));
      if (elapsed < duration) {
        const t = elapsed / duration,
          next = steps[0];
        const blend = t - 0.075 * Math.sin(2 * Math.PI * t);
        return {
          x: foot.x + (next.to.x - foot.x) * blend,
          y: foot.y + (next.to.y - foot.y) * blend,
          t,
          index,
          facing: next.dir,
        };
      }
      foot = steps.shift()!.to;
      index++;
      elapsed -= duration;
    }
    elapsed = 0;
    return { ...foot, t: 1, index, facing: undefined };
  }
  return { enqueue, reset, advance };
}

export function follow(aspect: number, x: number, z: number) {
  const height = unit * 5.12,
    width = height * aspect;
  const limit = Math.max(0, 7.1 - width / 2);
  return {
    x: Math.max(-limit, Math.min(limit, x)),
    z: -0.44 + z * 0.12,
    width,
    height,
  };
}
export function obscures(
  player: Point,
  front: Point,
  height: number,
  width = height,
) {
  return (
    front.y > player.y &&
    front.y - player.y < height * 1.13 &&
    Math.abs(front.x - player.x) < width * 0.6
  );
}
