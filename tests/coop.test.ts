import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { validate } from "../src/content/validate";
import { beginBattle } from "../src/engine/battle";
import { createGame } from "../src/engine/game";
import { initialActor } from "../src/engine/party";
import { snapshots } from "../src/platform/snapshot";

const game = createGame(chapter);
const catalog = validate(chapter);

function partyBattle(qingAccessory?: string, meiAccessory?: string) {
  let state = game.start(1);
  const { world } = state;
  world.sceneId = "outskirts";
  world.position = { ...catalog.scenes.get(world.sceneId)!.spawn };
  world.flags = ["complete", "descended", "F202"];
  world.party.push("mei");
  world.actors.mei = initialActor(catalog, "mei");
  if (qingAccessory) world.actors.qing.gear.accessory = qingAccessory;
  if (meiAccessory) world.actors.mei.gear.accessory = meiAccessory;
  world.actors.qing.mp = 2;
  world.actors.mei.mp = 0;
  // Use a real return-to-exploration battle event so settlement and saves
  // pass through the same path as an encounter in the field.
  const battleId = "wild.plain.R06";
  const { battle } = beginBattle(catalog, state, battleId);
  for (const unit of battle.units) unit.stats = { ...unit.stats };
  state.flow = {
    mode: "battle",
    stack: [{ eventId: battleId, nodeId: "start" }],
    battle,
  };
  const live = () => {
    if (state.flow.mode !== "battle") throw Error("已离开战斗");
    return state.flow.battle;
  };
  const panel = () => {
    const { panel } = game.project(state).view;
    if (panel.mode !== "battle") throw Error("已离开战斗");
    return panel;
  };
  const send = (actionId: string, targets: string[] = []) => {
    const result = game.step(state, {
      type: "battleAction",
      turnId: live().turnId,
      actionId,
      targets,
    });
    if (!result.ok) throw Error(result.reason);
    state = result.state;
    return result.replay!;
  };
  return { live, panel, send, state: () => state };
}

it("点战斗后首位直接选合击，饰品只读发起者，双方各用自己的灵力和真气", () => {
  const r = partyBattle("香袋", "平安符");
  const [qing, mei, foe] = r.live().units;
  qing.mp = 8;
  mei.mp = 10;
  Object.assign(foe.stats, { maxHp: 65, spirit: 20, speed: 1 });
  foe.hp = 65;
  for (const other of r.live().units.slice(3)) other.hp = 0;
  r.live().units[0].effects.push({ effectId: "封", turnsLeft: 2 });
  r.live().units[1].effects.push({ effectId: "乱", turnsLeft: 2 });
  const opening = r.send("engage");
  expect(opening.beats.map((b) => b.action)).toEqual(["engage"]);
  expect(r.panel().activeUnitId).toBe("party:qing");
  expect(r.panel().actions).toContainEqual(
    expect.objectContaining({
      id: "coop",
      label: "合击·风咒",
      disabled: false,
    }),
  );
  const replay = r.send("coop", [foe.unitId]);
  expect(
    replay.beats.map(({ actor, action, mp }) => [actor, action, mp]),
  ).toEqual([
    ["party:qing", "skill:mrs-1-31", 0],
    ["party:mei", "skill:mrs-1-31", 2],
  ]);
  expect(replay.beats.map((beat) => beat.coop)).toEqual([
    { participants: ["party:qing", "party:mei"], opening: true },
    { participants: ["party:qing", "party:mei"], opening: false },
  ]);
  expect(replay.outcome).toBe("win");
  const saves = snapshots(chapter);
  const record = saves.capture(r.state(), 1, 1);
  const restored = saves.decode(JSON.parse(JSON.stringify(record)), 1).world;
  expect(restored).toEqual(r.state().world);
  expect(restored.actors.qing).toMatchObject({
    gear: { accessory: "香袋" },
    mp: 0,
  });
});

it.each([
  [7, 8, "柳清风"],
  [8, 7, "慕容小梅"],
  [-83, 0, "柳清风、慕容小梅"],
])("风咒在真气为 %i、%i 时禁用并提示 %s，拒绝直接提交", (qingMp, meiMp, names) => {
  const r = partyBattle("香袋");
  const [qing, mei, foe] = r.live().units;
  qing.mp = qingMp;
  mei.mp = meiMp;
  r.send("engage");
  const hint = names + "真气不足（每人需 8 真气）";
  expect(r.panel().actions.find((a) => a.id === "coop")).toMatchObject({
    disabled: true,
    hint,
  });
  const before = r.state();
  expect(() => r.send("coop", [foe.unitId])).toThrow(hint);
  expect(r.state()).toBe(before);
  expect(r.live().units.slice(0, 2).map((u) => u.mp)).toEqual([qingMp, meiMp]);
});

it("次位发动合击替换首位投掷指令，不消耗排队的物品", () => {
  const r = partyBattle("香袋", "平安符");
  r.state().world.bag.飞蝗石 = 1;
  const [qing, mei, foe] = r.live().units;
  qing.mp = 8;
  mei.mp = 6;
  foe.hp = 500;
  foe.stats.speed = 1;
  r.send("engage");
  expect(r.send("item:飞蝗石", [foe.unitId]).beats).toHaveLength(0);
  expect(r.panel().activeUnitId).toBe("party:mei");
  expect(r.panel().actions.find((a) => a.id === "item:飞蝗石")).toBeUndefined();
  const replay = r.send("coop", [foe.unitId]);
  expect(
    replay.beats
      .slice(0, 2)
      .map(({ actor, action, mp }) => [actor, action, mp]),
  ).toEqual([
    ["party:mei", "skill:mrs-1-26", 0],
    ["party:qing", "skill:mrs-1-26", 2],
  ]);
  expect(r.state().world.bag.飞蝗石).toBe(1);
});

it("无绑定饰品时物理合击逐人结算 1.6 倍，以发起人防御排位", () => {
  const r = partyBattle(undefined, "香袋");
  const [qing, mei, foe] = r.live().units;
  qing.mp = -83;
  Object.assign(qing.stats, { attack: 100, defense: 60, speed: 20 });
  Object.assign(mei.stats, { attack: 90, speed: 15 });
  Object.assign(foe.stats, { attack: 1, defense: 60, speed: 50 });
  foe.hp = 500;
  for (const other of r.live().units.slice(3)) other.hp = 0;
  r.send("engage");
  expect(r.panel().actions.find((a) => a.id === "coop")?.disabled).toBe(false);
  const { beats } = r.send("coop", [foe.unitId]);
  expect(beats.slice(0, 2).map((beat) => beat.mp)).toEqual([-83, 0]);
  expect(beats.slice(0, 3).map((b) => b.actor)).toEqual([
    "party:qing",
    "party:mei",
    foe.unitId,
  ]);
  expect(beats.slice(0, 3).map((b) => b.coop)).toEqual([
    { participants: ["party:qing", "party:mei"], opening: true },
    { participants: ["party:qing", "party:mei"], opening: false },
    undefined,
  ]);
  const [a, b] = beats.map((beat) => -beat.changes[0]?.delta);
  expect(a).toBeGreaterThanOrEqual(64);
  expect(a).toBeLessThanOrEqual(73);
  expect(b).toBeGreaterThanOrEqual(48);
  expect(b).toBeLessThanOrEqual(57);
});

it("不足两名清醒队员时禁用合击，排队后队友先倒下也无法执行", () => {
  const r = partyBattle();
  r.send("engage");
  const [, mei, foe] = r.live().units;
  mei.effects = [{ effectId: "眠", turnsLeft: 2 }];
  expect(r.panel().actions.find((a) => a.id === "coop")?.disabled).toBe(true);
  mei.effects = [];
  r.live().units[0].hp = 1;
  mei.hp = 1;
  // Only one monster attacks before the cooperative command.
  for (const other of r.live().units.slice(3)) other.hp = 0;
  foe.skills = [];
  Object.assign(foe.stats, { speed: 99, attack: 999 });
  const failed = r.send("coop", [foe.unitId]).beats.find((b) => b.action === "coop");
  expect(failed).toMatchObject({ label: "合击未能发动", changes: [] });
  expect(failed?.coop).toBeUndefined();
});
