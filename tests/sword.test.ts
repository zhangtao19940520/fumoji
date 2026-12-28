import { expect, it } from "vitest";
import { rollStrike, impact, hitStopEnd } from "../src/render/depth/replay";
import { duoStance, swordLunge } from "../src/render/depth/sword";

it("普攻等分抽取三种剑招", () => {
  expect([0, 1 / 3, 2 / 3, 0.999].map((n) => rollStrike(() => n))).toEqual([
    "thrust",
    "cleave",
    "rising",
    "rising",
  ]);
});
it.each(["thrust", "cleave", "rising"] as const)(
  "%s 命中不同高度的目标、停顿并归位",
  (strike) => {
    for (const target of [
      [74, 56],
      [61, 36],
      [55, 77],
    ]) {
      const hit = swordLunge(impact, target, strike);
      expect(hit).toEqual(swordLunge(hitStopEnd, target, strike));
      const angle = parseFloat(hit.tilt!);
      expect(hit.left).toBe(target[0]);
      expect(hit.offset + 74 * Math.cos(angle)).toBeCloseTo(0);
      expect(hit.top - 30 + 0.74 * 53 * Math.sin(angle)).toBeCloseTo(target[1]);
      const end = swordLunge(1, target, strike);
      expect(end).toMatchObject({ left: 22, top: 78, pose: "ready" });
      expect(end.offset).toBeCloseTo(0);
    }
  },
);

it.each(["thrust", "cleave", "rising"] as const)(
  "双人战 %s 随站位缩放剑尖落点并返回原位",
  (strike) => {
    for (const scale of [1, 0.75]) {
      const height = duoStance.height * scale;
      const stance = { ...duoStance, height };
      for (const target of [
        [68, 39],
        [67, 79],
      ]) {
        const hit = swordLunge(impact, target, strike, stance);
        const angle = parseFloat(hit.tilt!);
        expect(hit.left).toBe(target[0]);
        expect(hit.offset + 74 * Math.cos(angle)).toBeCloseTo(0);
        expect(
          hit.top - (30 / 53) * height + 0.74 * height * Math.sin(angle),
        ).toBeCloseTo(target[1]);
        for (const t of [0, 1]) {
          expect(swordLunge(t, target, strike, stance)).toMatchObject({
            left: stance.x,
            top: stance.y,
          });
        }
      }
    }
  },
);
