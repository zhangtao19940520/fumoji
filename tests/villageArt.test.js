import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { villagePlan } from "../src/render/depth/villageExterior";
import { villageRooms } from "../src/content/villageRooms";
import { roomWalls } from "../src/render/depth/rooms";
import { pathTo } from "../src/render/pier";

function room(id) {
  const scene = chapter.scenes.find((s) => s.sceneId === id);
  const map = chapter.maps.find((m) => m.mapId === scene.mapId);
  return { scene, map };
}

it("忘忧村十栋房屋的门面与进屋、出屋方向一致，背面屋顶不占来路", () => {
  const seen = [];
  for (const id of ["wangyou", "murong", "miasma"]) {
    const { map, scene } = room(id);
    for (const b of villagePlan(map, scene).buildings) {
      const inside = room(b.to).scene;
      const back = ["market", "xia", "mad"].includes(b.to);
      const step = back ? 1 : -1;
      expect(b.back, b.to).toBe(back);
      if (!b.hall) expect(b.sprite < 3, b.to).toBe(back);
      expect(b.foot, b.to).toBe(b.y + (back ? 2 : 0));
      expect(
        inside.exits.every((e) => e.y === inside.spawn.y - step),
        b.to,
      ).toBe(true);
      const landing = scene.spawns[inside.exits[0].spawn];
      expect(landing, b.to).toEqual({ x: b.x, y: b.y - step });
      expect(pathTo(map, scene, landing, b), b.to).toEqual([
        back ? "down" : "up",
      ]);
      seen.push(b.to);
    }
  }
  expect(seen.sort()).toEqual(Object.keys(villageRooms).sort());
});

it.each(["wangyou", "murong", "miasma"])(
  "%s 的树篱不占空地、出口、出生点或剧情触发格",
  (id) => {
    const { map, scene } = room(id);
    const { rails, cover } = villagePlan(map, scene);
    const reserved = [
      ...Object.values(scene.spawns),
      ...scene.exits,
      ...scene.triggers,
    ];
    const occupied = new Set([...rails, ...cover].map((p) => p.x + "," + p.y));
    for (const { x, y } of [...rails, ...cover])
      expect(map.blocked[y][x], x + "," + y).toBe("1");
    for (const { x, y } of reserved)
      expect(occupied.has(x + "," + y), x + "," + y).toBe(false);
    // Bare grass islands next to a walkable cell must have a physical landmark.
    for (const [y, line] of map.tiles.entries())
      for (const [x, tile] of line.entries()) {
        if (tile !== 1 || map.blocked[y][x] !== "1") continue;
        const edge = [
          [x, y - 1],
          [x, y + 1],
          [x - 1, y],
          [x + 1, y],
        ].some(([u, v]) => map.blocked[v]?.[u] === "0");
        if (
          !edge ||
          [...scene.exits, ...scene.triggers].some(
            (p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1,
          )
        )
          continue;
        expect(occupied.has(x + "," + y), x + "," + y).toBe(true);
      }
  },
);

it("十间屋的墙柱与地板边界对齐，家具中心落在阻挡格", () => {
  for (const id of Object.keys(villageRooms)) {
    const { scene, map } = room(id);
    const [l, r, last] = roomWalls[scene.mapId];
    for (const [y, line] of map.blocked.entries())
      for (const [x, cell] of [...line].entries())
        if (cell === "0")
          expect(
            x > l && x < r && y >= 3 && y <= last,
            id + " " + x + "," + y,
          ).toBe(true);
    for (const [, x, y] of villageRooms[id].items) {
      const p = { x: Math.round(x), y: Math.round(y) };
      expect(map.blocked[p.y][p.x], id + " " + x + "," + y).toBe("1");
    }
  }
});
