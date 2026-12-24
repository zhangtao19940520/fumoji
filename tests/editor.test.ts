import { expect, it } from "vitest";
import demo from "../content/demo.json";
import { checkPack, blank, paint } from "../src/editor/model";
import { createGame } from "../src/engine/game";
const fresh = () => checkPack(structuredClone(demo));
it("新建场景导出再导入后从出口走到潮港落点", () => {
  const p = fresh();
  blank(p, "new", "岛", 9, 5);
  const s = p.scenes.at(-1)!,
    m = p.maps.at(-1)!;
  p.entry.sceneId = s.sceneId;
  paint(p, s, m, { x: 5, y: 2 }, "出口", "");
  const game = createGame(checkPack(JSON.parse(JSON.stringify(p))));
  const result = game.step(game.start(), { type: "move", direction: "right" });
  expect(result).toMatchObject({
    ok: true,
    state: { world: { sceneId: "demo.harbor", position: { x: 6, y: 3 } } },
  });
});
it("擦除被引用落点后必须修复", () => {
  const p = fresh(),
    s = p.scenes[0],
    m = p.maps[0];
  paint(p, s, m, s.spawns.pier, "擦除", "");
  expect(() => checkPack(p)).toThrow(/spawn/);
  paint(p, s, m, { x: 4, y: 2 }, "落点", "pier");
  expect(checkPack(p)).toBe(p);
});
it("阻止碰撞冲突、事件重叠、缺失资源与错误结构", () => {
  const p = fresh(),
    s = p.scenes[0],
    m = p.maps[0];
  paint(p, s, m, s.spawn, "阻挡", "");
  expect(() => checkPack(p)).toThrow(/spawn/);
  paint(p, s, m, s.spawn, "通行", "");
  paint(p, s, m, { x: 7, y: 3 }, "触发", "");
  expect(() => checkPack(p)).toThrow(/重叠/);
  s.triggers = [];
  s.objects[0].spriteKey = "absent";
  expect(() => checkPack(p)).toThrow(/spriteKey/);
  expect(() => checkPack({ ...p, maps: 5 })).toThrow(/maps/);
});
