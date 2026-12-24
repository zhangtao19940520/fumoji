import { it, expect } from "vitest";
import raw from "../content/demo.json";
import { validate } from "../src/content/validate";
import type { ContentPack } from "../src/content/types";
import { move } from "../src/engine/explore";

const pack = raw as unknown as ContentPack;
const { maps, scenes } = validate(pack);
const scene = scenes.get(pack.entry.sceneId)!,
  map = maps.get(scene.mapId)!;
it("respects walls and NPCs", () => {
  for (const dir of ["right", "down"] as const)
    expect(move(map, scene, scene.spawn, dir, []).position).toEqual(
      scene.spawn,
    );
});
it("checks required flags", () => {
  const point = { x: 6, y: 3 };
  expect(move(map, scene, point, "right", []).position).toEqual(point);
  expect(move(map, scene, point, "right", ["demo.pass"]).exit?.to).toBe(
    "demo.beacon",
  );
});
it("rejects a broken portal or event", () => {
  const bad = structuredClone(pack);
  bad.scenes[0].exits[0].spawn = "missing";
  expect(() => validate(bad)).toThrow("/exits/0/spawn");
  const event = structuredClone(pack);
  delete event.events[0].nodes.grant;
  expect(() => validate(event)).toThrow("grant");
});
