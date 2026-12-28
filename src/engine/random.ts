import type { World } from "./state";

export function random(w: World) {
  w.rng.state = (Math.imul(1664525, w.rng.state) + 1013904223) >>> 0;
  return w.rng.state / 4294967296;
}
