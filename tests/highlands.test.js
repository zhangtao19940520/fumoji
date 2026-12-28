import { it, expect } from "vitest";
import { chapter, objective } from "../src/content/chapter";
import { highland, approaches } from "../src/render/depth/highlands";
import { exitGuide } from "../src/render/depth/exits";

const rooms = chapter.scenes.filter((s) => highland.test(s.mapId));
it("下山每个接桥的桥心、宽度及方向与事件格一致", () => {
  expect(rooms).toHaveLength(55);
  for (const room of rooms) {
    if (["1-10", "1-11"].includes(room.mapId)) continue;
    const decks = [];
    approaches(room, (x, y, w, h, d, alt) => {
      if (alt < 0) decks.push({ x, y, w, d });
    });
    const exits = new Map(room.exits.map((e) => [e.to, e]));
    expect(decks.length).toBe(exits.size);
    for (const e of exits.values()) {
      const { x, y, dir, cells } = exitGuide(room, e);
      const width = Math.min(2, cells.length);
      expect(
        decks.some(
          (b) =>
            ({
              north: b.x === x && b.y < y && b.w === width,
              south: b.x === x && b.y > y && b.w === width,
              east: b.y === y && b.x > x && b.d === width,
              west: b.y === y && b.x < x && b.d === width,
            })[dir],
        ),
        room.sceneId + " " + dir,
      ).toBe(true);
    }
  }
});
it("连续桥段提示按实际出口倒数，直到落台", () => {
  const bridges = rooms.filter((s) => ["1-10", "1-11"].includes(s.mapId));
  expect(bridges.length).toBe(24);
  for (const start of bridges) {
    let room = start;
    const match = objective(room.sceneId, ["complete"]).match(
      /^向(.)过 (\d+) 段桥到(.+)$/,
    );
    expect(match).toBeTruthy();
    const dir = { 东: "east", 南: "south", 西: "west", 北: "north" }[match[1]];
    for (let left = Number(match[2]); left > 0; left--) {
      expect(objective(room.sceneId, ["complete"])).toBe(
        "向" + match[1] + "过 " + left + " 段桥到" + match[3],
      );
      const exit = room.exits.find((e) => exitGuide(room, e).dir === dir);
      room = rooms.find((s) => s.sceneId === exit.to);
    }
    expect(room.name).toBe(match[3]);
  }
});
