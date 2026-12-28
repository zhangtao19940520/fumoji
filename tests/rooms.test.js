import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { furnish, drawRoomBases, roomWalls } from "../src/render/depth/rooms";
import { residents } from "../src/render/depth/residents";

for (const scene of chapter.scenes.filter((s) => s.mapId.startsWith("2-"))) {
  it(scene.name + "的家具底座避开通道，人物与陈设不共用落脚点", () => {
    const map = chapter.maps.find((m) => m.mapId === scene.mapId);
    const people = scene.objects.filter((o) => residents.has(o.id));
    const noop = () => {};
    const check = (x, y) => {
      expect(map.blocked[y][x], x + "," + y).toBe("1");
      expect(people.filter((o) => o.x === x && o.y === y)).toEqual([]);
    };
    const place = (index, x, y) => {
      // The disciples deliberately sit on cushions in the hall.
      if (scene.mapId !== "2-7" || index !== 9)
        check(Math.round(x), Math.round(y));
      return {
        body: { position: {}, material: { color: { setHex: noop } } },
        caster: { position: {} },
        shade: {},
      };
    };
    function beam(x, y, width, height, depth) {
      for (let row = Math.ceil(y - depth / 2); row <= y + depth / 2; row++)
        for (let col = Math.ceil(x - width / 2); col <= x + width / 2; col++)
          expect(map.blocked[row][col], "柜台 " + col + "," + row).toBe("1");
    }
    furnish(scene.mapId, scene.sceneId, place, noop, beam, noop, place);
    drawRoomBases(
      {
        save: noop,
        restore: noop,
        scale: noop,
        translate: noop,
        rotate: noop,
        strokeRect: noop,
        createLinearGradient: () => ({ addColorStop: noop }),
        beginPath: noop,
        moveTo: noop,
        lineTo: noop,
        fill: noop,
        ellipse: noop,
        stroke: noop,
        fillRect(x, y, w, h) {
          if (w === 1 && h === 1) check(x, y);
        },
      },
      map,
      scene,
      80,
    );
    const [left, right] = roomWalls[scene.mapId];
    for (const o of people) {
      expect(o.x).toBeGreaterThan(left);
      expect(o.x).toBeLessThan(right);
    }
  });
}

it("共用底图的三户没有其他家庭遗留的隐形家具", () => {
  for (const id of ["dong", "meng", "hunter"]) {
    const scene = chapter.scenes.find((s) => s.sceneId === id);
    const map = chapter.maps.find((m) => m.mapId === scene.mapId);
    const [left, right, bottom] = roomWalls[map.mapId];
    const furniture = [];
    furnish(map.mapId, id, (_, x, y, h, w) => furniture.push({ x, y, h, w }));
    for (let y = 3; y <= bottom; y++)
      for (let x = left + 1; x < right; x++) {
        if (map.blocked[y][x] === "0") continue;
        expect(
          furniture.some(
            (p) => Math.abs(p.x - x) <= p.w / 2 && y <= p.y && p.y - y <= 1,
          ),
          id + " " + x + "," + y,
        ).toBe(true);
      }
  }
});
