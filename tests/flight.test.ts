import { expect, it } from "vitest";
import { flight } from "../src/render/depth/flight";
import { impact, hitStopEnd, release } from "../src/render/depth/replay";

it.each([1.4, 2, 2.55])(
  "宽高比 %s 下投掷从同一手位出发，命中后停在目标中心",
  (aspect) => {
    const from = [27, 56];
    for (const target of [
      [67, 78],
      [84, 62],
      [68, 38],
    ]) {
      for (const arc of [0.04, 0.27]) {
        const at = (t: number) => flight(t, from, target, 46, aspect, arc);
        const start = at(release);
        expect((start.left - 27) * aspect).toBeCloseTo(46 * 0.12);
        expect(start.top).toBeCloseTo(57.38);
        const mid = at((release + impact) / 2);
        expect(mid.top).toBeCloseTo((start.top + target[1]) / 2 - arc * 46);
        expect(mid.angle).toBeCloseTo(
          Math.atan2(target[1] - start.top, (target[0] - start.left) * aspect),
        );
        expect(at(impact).left).toBeCloseTo(target[0]);
        expect(at(impact).top).toBeCloseTo(target[1]);
        expect(at(hitStopEnd)).toEqual(at(impact));
      }
    }
  },
);
