import { footing } from "../src/render/surfaces";
import { it, expect } from "vitest";
import { chapter } from "../src/content/chapter";
import { fieldPlan, fieldProps } from "../src/render/depth/fields";
import { fieldMask } from "../src/render/fieldMask";
import { pathTo } from "../src/render/pier";

it("18 个原野场景的路面与可达格、入口和事件格一致", () => {
  const ids = [];
  for (const s of chapter.scenes) {
    const map = chapter.maps.find((m) => m.mapId === s.mapId);
    const plan = fieldPlan(map, s);
    if (!plan) continue;
    ids.push(s.sceneId);
    const overview = fieldMask(map, s.spawn);
    for (const p of [...Object.values(s.spawns), ...s.exits, ...s.triggers])
      expect(plan.contains(p.x, p.y), s.sceneId + " " + p.x + "," + p.y).toBe(
        true,
      );
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++) {
        if (map.blocked[y][x] !== "0") continue;
        const reachable =
          (x === s.spawn.x && y === s.spawn.y) ||
          pathTo(map, s, s.spawn, { x, y }).length > 0;
        expect(overview[y][x] === "0", s.sceneId + " " + x + "," + y).toBe(
          reachable,
        );
        expect(plan.contains(x, y)).toBe(reachable);
      }
  }
  expect(ids).toHaveLength(18);
});

it("同一张原野陌底图按场景区分木栈道、草地和石路", () => {
  const map = chapter.maps.find((m) => m.mapId === "1-22");
  const p = { x: 4, y: 12 };
  expect(footing(map, p, "ford")).toBe("planks");
  expect(footing(map, p, "south")).toBe("grass");
  expect(footing(map, p, "cityRoad")).toBe("stone");
  const slope = chapter.maps.find((m) => m.mapId === "1-25");
  expect(footing(slope, { x: 6, y: 8 }, "slope")).toBe("stone");
  expect(footing(slope, { x: 6, y: 4 }, "slope")).toBe("grass");
});

it.each(["outskirts", "eastRoad"])(
  "%s 的边栏在实际通道外，并留出调查位置",
  (id) => {
    const s = chapter.scenes.find((s) => s.sceneId === id);
    const map = chapter.maps.find((m) => m.mapId === s.mapId);
    const plan = fieldPlan(map, s);
    const noop = () => {};
    const covered = new Set();
    fieldProps(
      map,
      s,
      plan,
      noop,
      noop,
      noop,
      (x, y, width) => {
        for (let u = Math.ceil(x - width / 2); u <= x + width / 2; u++) {
          expect(map.blocked[y][u]).toBe("1");
          expect(plan.contains(u, y)).toBe(false);
          expect(
            s.objects.some((o) => o.y === y && Math.abs(o.x - u) <= 1),
          ).toBe(false);
          covered.add(u + "," + y);
        }
      },
      () => 0.3,
    );
    expect(covered.size).toBeGreaterThan(20);
  },
);
