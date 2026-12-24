import { it, expect } from "vitest";
import raw from "../content/demo.json";
import type { ContentPack } from "../src/content/types";
import {
  camera,
  foot,
  cell,
  isPier,
  isTower,
  towerCell,
  pathTo,
  width,
  height,
} from "../src/render/pier";
import { createGame } from "../src/engine/game";
const pack = raw as unknown as ContentPack;
const [map] = pack.maps,
  [scene] = pack.scenes;
it("潮港投影在横竖屏下保持脚底坐标与点击格一致", () => {
  for (let x = 1; x <= 7; x++)
    for (let y = 1; y <= 3; y++) {
      const p = foot({ x, y });
      expect(cell(p)).toEqual({ x, y });
      for (const ratio of [1.02, 1.68, width / height]) {
        const { left, span } = camera(p.x, ratio);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + span).toBeLessThanOrEqual(width);
        expect(p.x - left).toBeGreaterThan(90);
        expect(left + span - p.x).toBeGreaterThan(90);
      }
    }
  expect(isPier(map)).toBe(true);
  expect(
    isPier({ ...map, blocked: map.blocked.map((r) => r.replace("0", "1")) }),
  ).toBe(false);
});
it("点击出口绕开守塔人，通行标记仍由引擎检查", () => {
  const game = createGame(pack);
  const path = pathTo(map, scene, scene.spawn, scene.exits[0]);
  expect(path).toHaveLength(7);
  for (const allowed of [false, true]) {
    let s = game.start();
    if (allowed) s.world.flags.push("demo.pass");
    for (const direction of path) {
      const result = game.step(s, { type: "move", direction });
      if (!result.ok) throw Error(result.reason);
      s = result.state;
    }
    expect(s.world.sceneId).toBe(allowed ? "demo.beacon" : "demo.harbor");
  }
});
it("点击角色可从相邻格转身，途中不穿过触发器", () => {
  expect(pathTo(map, scene, scene.spawn, scene.objects[0])).toEqual(["right"]);
  const block = {
    ...scene,
    triggers: [{ x: 2, y: 2, id: "test", eventId: "test" }],
  };
  expect(pathTo(map, block, scene.spawn, scene.exits[0])).toEqual([]);
});

it("灯塔在横竖屏下都可点选出口、中间位置和木偶", () => {
  const tower = pack.maps[1],
    scene = pack.scenes[1];
  expect(isTower(tower, scene)).toBe(true);
  expect(isTower(tower, { ...scene, triggers: [] })).toBe(false);
  for (const span of [960, 1581]) {
    expect([0.235, 0.5, 0.765].map((x) => towerCell(x * span, span))).toEqual([
      1, 2, 3,
    ]);
  }
  expect(pathTo(tower, scene, scene.triggers[0], scene.exits[0])).toEqual([
    "left",
    "left",
  ]);
});
