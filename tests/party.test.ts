import { expect, it } from "vitest";
import raw from "../content/demo.json";
import type { ContentPack } from "../src/content/types";
import { createGame, type Command } from "../src/engine/game";
const actorId = "demo.scout";
const equip = (itemId: string) => ({ type: "equip", actorId, itemId }) as const;
const drink = { type: "useItem", actorId, itemId: "demo.tea" } as const;
function setup(edit?: (p: ContentPack) => void) {
  const data = structuredClone(raw) as unknown as ContentPack;
  data.entry.sceneId = "demo.beacon";
  edit?.(data);
  const game = createGame(data);
  let state = game.start();
  function send(cmd: Command) {
    const result = game.step(state, cmd);
    if (!result.ok) throw Error(result.reason);
    state = result.state;
    return result.message;
  }
  const act = (actionId: string, targets = ["enemy:0"]) =>
    send({
      type: "battleAction",
      actionId,
      turnId: String(state.sequence),
      targets,
    });
  const enter = () => send({ type: "move", direction: "right" });
  return {
    send,
    enter,
    act,
    read: () => state,
    view: () => game.project(state).view,
  };
}
it("applies gear to initiative and damage, upgrades and returns replaced gear", () => {
  const g = setup();
  const previous = g.read();
  g.send(equip("demo.saber"));
  g.send(equip("demo.coat"));
  expect(previous.world.actors[actorId].gear).toEqual({});
  expect(g.read().world.bag["demo.saber"]).toBeUndefined();
  g.enter();
  expect(() => g.send(equip("demo.charm"))).toThrow();
  g.act("basic");
  expect(g.view().panel).toMatchObject({ units: [{ hp: 10 }, { hp: 9 }] });
  expect(g.act("skill:demo.wave")).toContain("习得回春术");
  expect(g.view().party[0]).toMatchObject({
    level: 2,
    xp: 2,
    attack: 7,
    defense: 4,
    hp: 10,
    maxHp: 16,
    skills: ["破浪斩", "回春术"],
  });
  for (let i = 0; i < 2; i++)
    g.send({ type: "advance", promptId: String(g.read().sequence) });
  g.send(equip("demo.blade"));
  expect(g.read().world.bag["demo.saber"]).toBe(1);
  expect(g.view().party[0]).toMatchObject({ attack: 9, speed: 7 });
});
it("caps HP and MP after removing an accessory", () => {
  const g = setup();
  g.send(equip("demo.charm"));
  g.enter();
  g.act("flee", []);
  g.send({ type: "advance", promptId: String(g.read().sequence) });
  expect(g.view().party[0]).toMatchObject({ hp: 15, mp: 4 });
  g.send({ type: "unequip", actorId, slot: "accessory" });
  expect(g.view().party[0]).toMatchObject({ hp: 12, mp: 3 });
  expect(g.read().world.bag["demo.charm"]).toBe(1);
});
it("rolls back a swap if the old stack is full", () => {
  const g = setup((p) => (p.entry.bag!["demo.blade"] = 1));
  g.send(equip("demo.saber"));
  g.read().world.bag["demo.saber"] = 1;
  const before = structuredClone(g.read());
  expect(() => g.send(equip("demo.blade"))).toThrow("已满");
  expect(g.read()).toEqual(before);
});
it("rejects unusable items and caps healing without leaving a zero stack", () => {
  const g = setup((p) => {
    p.entry.bag!["demo.tea"] = 1;
    const coat = p.items.find((i) => i.itemId === "demo.coat")!;
    if (coat.kind === "gear") coat.allowedActors = [];
  });
  expect(() => g.send(equip("demo.coat"))).toThrow();
  expect(() => g.send(drink)).toThrow();
  expect(() => g.send({ ...drink, actorId: "unknown" })).toThrow();
  g.read().world.bag["demo.shell"] = 1;
  g.read().world.actors[actorId].hp = 11;
  expect(() => g.send({ ...drink, itemId: "demo.shell" })).toThrow();
  expect(g.send(drink)).toContain("恢复 1 HP");
  expect(g.read().world.bag).not.toHaveProperty(["demo.tea"]);
  expect(g.view().party[0].hp).toBe(12);
});
it("charges one potion and one turn, validates targets and stale commands", () => {
  const g = setup();
  g.enter();
  const targets = ["party:" + actorId],
    actionId = "item:demo.tea";
  expect(() => g.act(actionId, targets)).toThrow();
  g.act("basic");
  expect(() => g.act(actionId)).toThrow();
  const before = g.read();
  const cmd = {
    type: "battleAction",
    actionId,
    targets,
    turnId: String(before.sequence),
  } as const;
  g.send(cmd);
  expect(() => g.send(cmd)).toThrow();
  expect(g.view().panel).toMatchObject({
    round: 3,
    units: [{ hp: 9 }, { hp: 10 }],
  });
  expect(g.read().world.bag["demo.tea"]).toBe(2);
  expect(before.world.bag["demo.tea"]).toBe(3);
});
it("respects use contexts and consumes offensive items on victory", () => {
  const g = setup((p) => {
    p.items.push({
      kind: "consumable",
      name: "火弹",
      useIn: "battle",
      itemId: "bomb",
      stackLimit: 1,
      effects: [{ kind: "damage", power: 20 }],
    });
    p.entry.bag!.bomb = 1;
    const tea = p.items.find((i) => i.itemId === "demo.tea")!;
    if (tea.kind === "consumable") tea.useIn = "field";
  });
  expect(() => g.send({ ...drink, itemId: "bomb" })).toThrow();
  g.enter();
  g.act("basic");
  expect(() => g.act("item:demo.tea", ["party:" + actorId])).toThrow();
  expect(g.act("item:bomb")).toContain("胜利");
  expect(g.read().world.bag.bomb).toBeUndefined();
});
it("rejects invalid progression, starting stacks and actor references", () => {
  expect(() => setup((p) => (p.actors[0].levels[1].level = 3))).toThrow(
    "demo.scout",
  );
  expect(() => setup((p) => (p.entry.bag!["demo.tea"] = 10))).toThrow(
    "entry/bag",
  );
  expect(() =>
    setup((p) => {
      const gear = p.items.find((i) => i.kind === "gear")!;
      gear.allowedActors.push("unknown");
    }),
  ).toThrow();
});
