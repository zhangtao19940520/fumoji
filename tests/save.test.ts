import { progress } from "../src/app/progress";
import { expect, it } from "vitest";
import raw from "../content/demo.json";
import type { ContentPack } from "../src/content/types";
import { createSession } from "../src/app/session";
import { createGame } from "../src/engine/game";
import { snapshots } from "../src/platform/snapshot";
import type { StoragePort, SaveSlot, SaveRecord } from "../src/platform/save";
const pack = raw as unknown as ContentPack;
function memory() {
  const data = new Map<SaveSlot, SaveRecord>();
  const port: StoragePort = {
    async read(slot) {
      return structuredClone(data.get(slot));
    },
    async write(r) {
      data.set(r.slot, structuredClone(r));
    },
  };
  return { port, data };
}
const up = { type: "move", direction: "up" } as const;
it("round trips a snapshot including equipment, flags and next RNG result", () => {
  const game = createGame(pack),
    s = game.start(777),
    files = snapshots(pack);
  s.world.sceneId = "demo.beacon";
  s.world.position = { x: 2, y: 1 };
  s.world.flags = ["demo.pass"];
  s.world.actors["demo.scout"].gear.weapon = "demo.saber";
  delete s.world.bag["demo.saber"];
  const record = files.capture(s, 1, 1);
  const restored = { ...s, world: files.decode(record, 1).world };
  expect(restored.world).toEqual(s.world);
  expect(restored.world).not.toBe(s.world);
  const turn = (state: typeof s) => {
    const battle = game.step(state, { type: "move", direction: "right" });
    if (!battle.ok) throw Error(battle.reason);
    return game.step(battle.state, {
      type: "battleAction",
      turnId: "1",
      actionId: "basic",
      targets: ["enemy:0"],
    });
  };
  expect(turn(restored)).toEqual(turn(s));
});
it("rejects malformed snapshots and incompatible versions", () => {
  const files = snapshots(pack);
  const record = files.capture(createGame(pack).start(), 1, 1);
  const changes: ((r: SaveRecord) => void)[] = [
    (r) => r.saveVersion++,
    (r) => (r.rulesVersion = "bad"),
    (r) => (r.contentVersion = "old"),
    (r) => (r.world.position.x = 1),
    (r) => (r.world.money = -1),
    (r) => r.world.party.push("demo.scout"),
    (r) => (r.world.rng.state = -1),
    (r) => (r.world.bag["demo.tea"] = 99),
    (r) => r.world.flags.push("missing"),
    (r) => (r.world.actors["demo.scout"].hp = 1000),
    (r) => (r.world.actors["demo.scout"].gear.weapon = "demo.coat"),
  ];
  for (const change of changes) {
    const bad = structuredClone(record);
    change(bad);
    expect(() => files.decode(bad, 1)).toThrow();
  }
});
it("persists only exploration, keeps manual slots and reloads after shopping", async () => {
  const { port, data } = memory();
  const s = createSession(pack, port).getState;
  await s().boot();
  await s().save(1, 0);
  s().dispatch({ type: "move", direction: "left" });
  s().dispatch({ type: "interact" });
  s().dispatch({
    type: "trade",
    revision: 2,
    shopId: "demo.pier",
    side: "buy",
    itemId: "demo.tea",
    quantity: 2,
  });
  await expect(s().save(2, 0)).rejects.toThrow();
  await s().list();
  expect(data.get("auto")?.world.money).toBe(6);
  s().dispatch({ type: "closeShop", revision: 3, shopId: "demo.pier" });
  await s().list();
  const reload = createSession(pack, port).getState;
  await reload().boot();
  expect(reload().view.money).toBe(2);
  await reload().load(1, 1);
  expect(reload().view.money).toBe(6);
  await reload().save(1, 1);
  await expect(s().save(1, 1)).rejects.toThrow("变更");
  expect(data.get(1)?.revision).toBe(2);
});
it("preserves the original slot and current game on failures", async () => {
  const { port, data } = memory();
  const s = createSession(pack, port).getState;
  await s().boot();
  await s().save(2, 0);
  data.get(2)!.rulesVersion = "future";
  s().dispatch(up);
  await expect(s().load(2, 1)).rejects.toThrow("版本");
  expect(s().view.position.y).toBe(2);
  await expect(s().save(2, 1)).rejects.toThrow("版本");
  expect(data.get(2)?.rulesVersion).toBe("future");
  port.write = async () => {
    throw Error("quota");
  };
  await expect(s().save(3, 0)).rejects.toThrow("quota");
  expect(s().busy).toBe(false);
  s().dispatch(up);
  await s().list();
  expect(s().warning).toContain("失败");
  expect(s().view.position.y).toBe(1);
});
it("does not overwrite incompatible automatic saves", async () => {
  const { port, data } = memory();
  const old = snapshots(pack).capture(createGame(pack).start(), "auto", 4);
  old.saveVersion = 500;
  data.set("auto", old);
  const s = createSession(pack, port).getState;
  await s().boot();
  s().dispatch(up);
  await s().list();
  expect(data.get("auto")).toEqual(old);
  expect(s().warning).toContain("版本");
});

it("keeps slot previews independent and ignores invalid images in otherwise usable saves", async () => {
  const { port, data } = memory();
  const files = progress(pack, port);
  const state = createGame(pack).start();
  const image = "data:image/jpeg;base64,/9j/2Q==";
  await files.save(state, 1, 0, image);
  await files.save(state, 2, 0);
  const entries = await files.list();
  expect(entries[1].thumbnail).toBe(image);
  expect(entries[2].thumbnail).toBeUndefined();
  data.get(1)!.thumbnail = "https://invalid.example/image";
  expect((await files.list())[1].thumbnail).toBeUndefined();
  expect(await files.load(1, 1)).toEqual(state.world);
  await files.save(state, 1, 1);
  expect(data.get(1)?.thumbnail).toBeUndefined();
});
