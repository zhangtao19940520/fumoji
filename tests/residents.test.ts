import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { residents, portraitOf } from "../src/render/depth/residents";
import { obscures } from "../src/render/depth/motion";

it("首章人物均有独立场景图和对应头像，调查点不占人物格", () => {
  const cells = new Set<string>();
  for (const scene of chapter.scenes)
    for (const o of scene.objects) {
      if (o.presentation) {
        expect(residents.has(o.id)).toBe(false);
        continue;
      }
      if (!/^(local\.|弟子|游人|无机子|药商)/.test(o.interact)) continue;
      const cell = residents.get(o.id);
      expect(cell, o.id).toBeDefined();
      expect(portraitOf(o.id)?.backgroundImage).toBeTruthy();
      expect(cells.has(String(cell))).toBe(false);
      cells.add(String(cell));
    }
  expect(cells.size).toBe(31);
});
it("按实际宽度判断屏风与门楼遮挡", () => {
  const hero = { x: 4, y: 4 },
    prop = { x: 5, y: 5 };
  expect(obscures(hero, prop, 3, 0.95)).toBe(false);
  expect(obscures(hero, prop, 3, 4)).toBe(true);
});
