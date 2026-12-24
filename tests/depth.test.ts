import { expect, it } from "vitest";
import {
  deck,
  tile,
  pitch,
  unit,
  stride,
  follow,
  obscures,
} from "../src/render/depth/motion";
import { createSession } from "../src/app/session";
import raw from "../content/demo.json";
import type { ContentPack } from "../src/content/types";

it("俯视横竖等距，所有落脚点反查原格，水面不可点", () => {
  expect(deck({ x: 4, y: 3 }).z * Math.sin(pitch)).toBeCloseTo(unit);
  for (let x = 1; x <= 7; x++)
    for (let y = 1; y <= 3; y++) {
      const foot = deck({ x, y });
      expect(tile(foot.x, foot.z)).toEqual({ x, y });
      for (const aspect of [1.02, 1.68]) {
        const lens = follow(aspect, foot.x, foot.z);
        expect(Math.abs(lens.x - foot.x) + unit / 2).toBeLessThan(
          lens.width / 2,
        );
        expect(Math.abs(lens.z - foot.z) * Math.sin(pitch) + unit).toBeLessThan(
          lens.height / 2,
        );
      }
    }
  for (const [x, z] of [
    [-6, 0],
    [6, 0],
    [0, 3.2],
    [0, -3.2],
  ])
    expect(tile(x, z)).toBeUndefined();
});
it("快速转弯按格行走，不斜穿守塔人，减少动态可直接落脚", () => {
  const m = stride({ x: 2, y: 3 });
  m.enqueue({ x: 2, y: 2 }, "up");
  m.enqueue({ x: 3, y: 2 }, "right");
  for (let t = 0; t < 32; t++) {
    const p = m.advance(10);
    expect(p.x === 2 || p.y === 2).toBe(true);
  }
  expect(m.advance(0)).toMatchObject({ x: 3, y: 2, t: 1 });
  m.enqueue({ x: 4, y: 2 }, "right");
  expect(m.advance(0, true)).toMatchObject({ x: 4, y: 2, t: 1 });
  m.enqueue({ x: 1, y: 1 }, "up");
  expect(m.advance(0)).toMatchObject({ x: 1, y: 1, t: 1 });
});
it("只淡化遮住主角的前排角色", () => {
  const p = { x: 200, y: 200 };
  expect(obscures(p, { x: 201, y: 300 }, 100)).toBe(true);
  expect(obscures(p, { x: 201, y: 100 }, 100)).toBe(false);
  expect(obscures(p, { x: 201, y: 400 }, 100)).toBe(false);
  expect(obscures(p, { x: 301, y: 300 }, 100)).toBe(false);
});
it("碰撞只改变朝向，下一次有效移动清除受阻提示", () => {
  const game = createSession(raw as unknown as ContentPack);
  game.getState().dispatch({ type: "move", direction: "left" });
  expect(game.getState().blocked).toBe(true);
  expect(game.getState().view).toMatchObject({
    position: { x: 2, y: 3 },
    facing: "left",
  });
  game.getState().dispatch({ type: "move", direction: "up" });
  expect(game.getState().blocked).toBe(false);
  expect(game.getState().view.position).toEqual({ x: 2, y: 2 });
});

import { quality } from "../src/render/depth/quality";
it("仅高亮正前方实际挡路的角色，切换方向和交谈时清除", () => {
  const game = createSession(raw as unknown as ContentPack);
  const { dispatch } = game.getState();
  dispatch({ type: "move", direction: "left" });
  expect(game.getState().blocker).toBe("merchant");
  dispatch({ type: "move", direction: "down" });
  expect(game.getState().blocker).toBeUndefined();
  dispatch({ type: "move", direction: "right" });
  expect(game.getState().blocker).toBe("keeper");
  dispatch({ type: "interact" });
  expect(game.getState().blocker).toBeUndefined();
});
it("手机旋转后保持相同的像素和反射预算", () => {
  const phone = quality(375, 812, 3, false);
  expect(quality(812, 375, 3, false)).toEqual(phone);
  expect(phone).toMatchObject({
    ratio: 1.4,
    shadow: 512,
    reflection: 256,
    interval: 32,
  });
  expect(quality(1280, 800, 1, false)).toMatchObject({
    ratio: 1,
    shadow: 1024,
    reflection: 512,
  });
});
