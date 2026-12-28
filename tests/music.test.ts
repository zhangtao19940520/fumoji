import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { createGame } from "../src/engine/game";
import { validate } from "../src/content/validate";
import { beginBattle } from "../src/engine/battle";
import { footing } from "../src/render/surfaces";
import { landscapes, chapterMusic } from "../src/render/audio/music";

it("首章地图均有曲目，所有配乐均已导出", () => {
  expect(Object.keys(landscapes).sort()).toEqual(
    chapter.scenes.map((s) => s.sceneId).sort(),
  );
  for (const key of new Set([
    "title",
    "battle",
    "guardian",
    ...Object.values(landscapes),
  ])) {
    expect(
      readFileSync("public/music/" + key + ".ogg")
        .subarray(0, 4)
        .toString(),
    ).toBe("OggS");
  }
});
it.each([
  ["1-2", 19, 3, "grass"],
  ["1-1", 5, 6, "stone"],
  ["1-3", 4, 3, "stone"],
  ["1-3", 4, 5, "grass"],
  ["1-4", 9, 6, "planks"],
  ["1-4", 9, 7, "grass"],
  ["1-4", 25, 8, "stone"],
  ["1-8", 4, 4, "planks"],
  ["2-7", 12, 20, "carpet"],
  ["2-7", 9, 15, "planks"],
  ["2-7", 12, 6, "planks"],
  ["2-7", 12, 21, "planks"],
  ["3-1", 17, 28, "cavern"],
])("脚下材质 %s (%i,%i) 为 %s", (id, x, y, expected) => {
  const map = chapter.maps.find((m) => m.mapId === id)!;
  expect(footing(map, { x, y })).toBe(expected);
});
it.each([
  ["guardian", "guardian"],
  ["lamp1", "battle"],
])("遇敌保留探索音乐，开战切换 %s", (id, music) => {
  const game = createGame(chapter);
  const state = game.start(1);
  const { battle } = beginBattle(validate(chapter), state, id, true);
  state.flow = { mode: "battle", stack: [], battle };
  const track = () => chapterMusic("vault", game.project(state).view.panel);
  expect(track()).toBe("vault");
  battle.encounter = false;
  expect(track()).toBe(music);
});
