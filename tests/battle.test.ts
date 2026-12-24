import { timeline, beatMs } from "../src/render/depth/replay";
import { it, expect } from "vitest";
import raw from "../content/demo.json";
import type { ContentPack } from "../src/content/types";
import { createGame, type Command, type Replay } from "../src/engine/game";

function setup(edit?: (p: ContentPack) => void) {
  const pack = structuredClone(raw) as unknown as ContentPack;
  pack.entry.sceneId = "demo.beacon";
  edit?.(pack);
  const game = createGame(pack);
  let state = game.start(42);
  let replay: Replay | undefined;
  function send(cmd: Command) {
    const r = game.step(state, cmd);
    if (!r.ok) throw Error(r.reason);
    replay = r.replay;
    state = r.state;
    return r.message;
  }
  const right = () => send({ type: "move", direction: "right" });
  const next = () =>
    send({ type: "advance", promptId: String(state.sequence) });
  const act = (actionId: string, targets = ["enemy:0"]) =>
    send({
      type: "battleAction",
      turnId: String(state.sequence),
      actionId,
      targets,
    });
  right();
  return {
    act,
    replay: () => replay!,
    right,
    next,
    send,
    state: () => state,
    view: () => game.project(state).view,
  };
}
it("validates turn, target, MP and movement and keeps battle HP local", () => {
  const g = setup();
  const before = g.state(),
    snapshot = structuredClone(before);
  expect(g.view().canSave).toBe(false);
  expect(() => g.right()).toThrow();
  expect(() => g.act("basic", ["party:demo.scout"])).toThrow();
  g.act("skill:demo.wave");
  expect(before).toEqual(snapshot);
  expect(g.view().party[0]).toMatchObject({ hp: 9, mp: 1 });
  expect(g.state().world.actors["demo.scout"]).toMatchObject({ hp: 12, mp: 3 });
  expect(() => g.act("skill:demo.wave")).toThrow();
  expect(() =>
    g.send({
      type: "battleAction",
      turnId: "1",
      actionId: "basic",
      targets: ["enemy:0"],
    }),
  ).toThrow("回合");
  g.act("guard", []);
  expect(g.view().party[0].hp).toBe(8);
  g.act("basic");
  expect(g.view().party[0].hp).toBe(5);
});
it.each(["lose", "flee"])(
  "%s gives no rewards and allows retry from gate",
  (result) => {
    const g = setup();
    if (result === "lose") {
      for (let i = 0; i < 4; i++) g.act("basic");
      expect(g.view().party[0].hp).toBe(1);
    } else g.act("flee", []);
    expect(g.view().panel).toMatchObject({
      mode: "dialogue",
      text: expect.stringContaining(result === "lose" ? "拳头" : "先退"),
    });
    g.next();
    expect(g.state().world).toMatchObject({
      money: raw.entry.money,
      flags: [],
      actors: { "demo.scout": { xp: 0 } },
      position: { x: 2, y: 1 },
    });
    expect(g.view().canSave).toBe(true);
    g.right();
    expect(g.view().panel.mode).toBe("battle");
    expect(g.view().party[0]).toMatchObject({ hp: 12, mp: 3 });
  },
);
it("replays a seed, limits drops and commits one win", () => {
  function replay() {
    const g = setup((p) => {
      p.items.push({
        kind: "consumable",
        itemId: "tea",
        name: "茶",
        stackLimit: 2,
        useIn: "field",
        effects: [{ kind: "heal", amount: 1 }],
      });
      p.battles[0].reward.drops = [{ itemId: "tea", chance: 1, count: 3 }];
    });
    g.act("skill:demo.wave");
    g.act("basic");
    expect(g.act("basic")).toContain("未拾取茶 ×1");
    expect(g.replay().rewards).toMatchObject({
      money: 5,
      xpEach: 2,
      items: [{ id: "tea", count: 2, missed: 1 }],
    });
    expect(() => g.act("basic")).toThrow();
    expect(g.state().world).toMatchObject({
      money: raw.entry.money + 5,
      actors: { "demo.scout": { xp: 2, hp: 6, mp: 1 } },
      bag: { tea: 2 },
      flags: ["demo.done"],
    });
    expect(g.state().world.rng.state).not.toBe(42);
    return g.state();
  }
  expect(replay()).toEqual(replay());
});
it("rolls back rewards on failed event continuation", () => {
  const g = setup((p) => {
    const event = p.events.find((e) => e.eventId === "demo.training")!;
    event.nodes.done = {
      op: "flag",
      key: "demo.done",
      value: true,
      next: "done",
    };
  });
  g.act("skill:demo.wave");
  g.act("basic");
  const snapshot = structuredClone(g.state());
  expect(() => g.act("basic")).toThrow("超限");
  expect(g.state()).toEqual(snapshot);
});
it("handles enemy initiative, duplicate enemy IDs and group targets", () => {
  const g = setup((p) => {
    p.battles[0].canFlee = false;
    p.battles[0].enemies.push("demo.dummy");
    p.enemies[0].stats.speed = 7;
    p.enemies[0].stats.maxHp = 7;
    p.skills[0].target = "allEnemies";
  });
  expect(g.view().party[0].hp).toBe(6);
  expect(() => g.act("flee", [])).toThrow();
  expect(() => g.act("skill:demo.wave")).toThrow();
  expect(g.act("skill:demo.wave", ["enemy:0", "enemy:1"])).toContain("胜利");
});
it("resumes defeat even if a faster opponent kills the party before input", () => {
  const g = setup((p) =>
    Object.assign(p.enemies[0].stats, { speed: 9, attack: 99 }),
  );
  expect(g.view().panel).toMatchObject({
    mode: "dialogue",
    text: expect.stringContaining("拳头"),
  });
  expect(g.view().party[0].hp).toBe(1);
});
it("rejects missing fallback attacks, invalid skills and empty encounters", () => {
  expect(() => setup((p) => (p.enemies[0].actions = []))).toThrow("demo.dummy");
  expect(() => setup((p) => (p.skills = []))).toThrow("demo.scout");
  expect(() => setup((p) => (p.battles[0].enemies = []))).toThrow("demo.drill");
});

it("治疗和反击分别更新画面，播放不修改战斗状态", () => {
  const g = setup();
  g.act("skill:demo.wave");
  const before = g.view();
  g.act("item:demo.tea", ["party:demo.scout"]);
  const play = timeline(before, g.replay(), 0);
  expect(play(0)?.frame.view.party[0].hp).toBe(9);
  expect(play(beatMs * 0.5)?.frame.view.party[0].hp).toBe(12);
  expect(play(beatMs * 1.5)?.frame.view.party[0].hp).toBe(9);
  expect(play(beatMs * 2)).toBeUndefined();
  expect(before.party[0].hp).toBe(9);
  expect(g.view().party[0].hp).toBe(9);
});
it.each(["win", "lose", "flee"])("结算后保留最后一击与结果 %s", (outcome) => {
  const g = setup();
  if (outcome === "win") {
    g.act("skill:demo.wave");
    g.act("basic");
  }
  if (outcome === "lose") for (let i = 0; i < 3; i++) g.act("basic");
  const before = g.view();
  if (outcome === "flee") g.act("flee", []);
  else g.act("basic");
  const replay = g.replay(),
    play = timeline(before, replay, 42);
  if (outcome === "win")
    expect(replay.rewards?.items).toEqual([
      { id: "demo.blade", name: "潮汐刃", count: 1, missed: 0 },
    ]);
  else expect(replay.rewards).toBeUndefined();
  const end = 42 + beatMs * replay.beats.length;
  expect(g.view().panel.mode).toBe("dialogue");
  const last = play(end - 1)?.frame.view.panel;
  if (last?.mode !== "battle") throw Error("缺少战斗画面");
  if (outcome !== "flee")
    expect(last.units[outcome === "win" ? 1 : 0].hp).toBe(0);
  expect(play(end)?.outcome).toBe(outcome);
  expect(play(end + beatMs)).toBeUndefined();
});
