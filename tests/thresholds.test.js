import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { thresholds } from "../src/render/depth/thresholds";

it("出口延伸只清理触发格外的阻挡区，不跨过其他通道或场景物件", () => {
  for (const scene of chapter.scenes) {
    const map = chapter.maps.find((m) => m.mapId === scene.mapId);
    for (const path of thresholds(scene, map)) {
      if (path.style === "sill") continue;
      for (let y = 0; y < map.height; y++)
        for (let x = 0; x < map.width; x++) {
          if (!path.contains(x, y)) continue;
          const label = scene.name + " " + x + "," + y;
          expect(map.blocked[y][x], label).toBe("1");
          expect(
            [...scene.exits, ...scene.objects].some(
              (p) => p.x === x && p.y === y,
            ),
            label,
          ).toBe(false);
        }
    }
  }
});
