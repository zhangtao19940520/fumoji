import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { spells, heroes } from "../src/content/growth";
import { validate } from "../src/content/validate";
import { createGame } from "../src/engine/game";
import { beginBattle, battleView, takeTurn } from "../src/engine/battle";
import { profile } from "../src/engine/party";
import { snapshots } from "../src/platform/snapshot";

const c = validate(chapter);
const game = createGame(chapter);
function fixture(team = ["qing"], seed = 1, enemy = "lamp1") {
  const state = createGame({
    ...chapter,
    entry: { ...chapter.entry, party: team },
  }).start(seed);
  const w = state.world;
  w.actors.qing.extraSkills = spells.map((s) => s.skillId);
  const { battle } = beginBattle(c, state, enemy);
  state.flow = { mode: "battle", stack: [], battle };
  function current() {
    if (state.flow.mode !== "battle") throw Error();
    return state.flow.battle;
  }
  function act(actionId: string, ...targets: string[]) {
    const turnId = current().turnId;
    state.sequence++;
    return takeTurn(c, state, {
      type: "battleAction",
      turnId,
      actionId,
      targets,
    });
  }
  const view = () => battleView(c, current(), w);
  return { state, w, act, current, view };
}
it("初始木剑只计一次，三人从实际初始等级起算，60级保留常规与传授法术", () => {
  const s = game.start();
  expect(game.project(s).view.party[0]).toMatchObject({
    level: 1,
    attack: 35,
    defense: 32,
    speed: 28,
    spirit: 20,
    luck: 24,
    hp: 150,
    mp: 100,
    skills: ["培元术"],
  });
  expect(s.world.bag.blade).toBeUndefined();
  heroes.forEach((a, i) => {
    const first = a.levels[0],
      last = a.levels.at(-1)!;
    expect([first.level, first.learn.length, last.minXp]).toEqual(
      [
        [1, 1, 805136],
        [4, 4, 833886],
        [9, 5, 802916],
      ][i],
    );
    expect(
      profile(c, a.actorId, {
        ...s.world.actors.qing,
        gear: {},
        xp: last.minXp,
        level: 60,
        extraSkills: ["mrs-3-8"],
      }).skills.length,
    ).toBe([19, 31, 17][i]);
  });
});
it("撤退判定在首击前且只判一次，成功无奖励，失败按身法行动", () => {
  const f = fixture(undefined, 1, "guardian");
  expect(f.view().actions.map((a) => a.id)).toEqual(["engage", "flee"]);
  expect(() => f.act("basic", "enemy:0")).toThrow();
  expect(f.act("flee").outcome).toBe("flee");
  expect(f.w.money).toBe(500);
  expect(f.w.actors.qing.xp).toBe(0);
  const g = fixture(undefined, 1000, "guardian");
  const result = g.act("flee");
  expect(result.beats[0]).toMatchObject({
    action: "engage",
    retreatFailed: true,
    label: "撤退失败，进入战斗",
  });
  expect(fixture().act("engage").beats[0].retreatFailed).toBe(false);
  expect(result.beats[1].actor).toBe("enemy:0");
  expect(() => g.act("flee")).toThrow();
});
it("存活队员各得全额，满级不中断，倒地不结算", () => {
  const f = fixture(["qing", "mei", "zhi"]);
  Object.assign(f.w.actors.qing, { level: 60, xp: 805136 });
  f.current().units[2].hp = 0;
  f.current().units.at(-1)!.hp = 1;
  f.act("engage");
  expect(f.act("basic", "enemy:0").beats).toHaveLength(0);
  expect(f.act("guard").outcome).toBe("win");
  expect(f.w.actors.qing.xp).toBe(805136);
  expect(f.w.actors.mei).toMatchObject({ level: 5, xp: 180, hp: 140, mp: 190 });
  expect(f.w.actors.zhi).toMatchObject({ hp: 0, xp: 0 });
});
it("经验跨过多级也只升一级，读档保留余量，升级回满并提示新法术", () => {
  const f = fixture();
  f.w.actors.qing.extraSkills = [];
  f.current().units[1].hp = 1;
  f.act("engage");
  const r = f.act("basic", "enemy:0");
  expect(r.rewards?.growth.join()).toContain("柳清风习得飞剑斩");
  f.state.flow = { mode: "explore" };
  const saved = snapshots(chapter).capture(f.state, 1, 1);
  expect(saved.world.actors.qing).toMatchObject({
    level: 2,
    xp: 180,
    hp: 160,
    mp: 110,
  });
  expect(saved.summary.level).toBe(2);
});
it("群攻按灵力差分别计算，少选一个也拒绝，单次扣费", () => {
  const f = fixture(undefined, 1, "guardian");
  f.act("engage");
  const a = f.view().actions.find((a) => a.id === "skill:mrs-1-4")!;
  expect(a.pick).toBe(false);
  expect(() => f.act(a.id, "enemy:0")).toThrow();
  const beat = f.act(a.id, ...a.targetIds).beats[0];
  expect(beat.mp).toBe(70);
  expect(beat.changes.map((d) => d.delta)).toEqual([-160, -212, -212]);
});
it("佛光普照按人扣费并按队伍顺序部分治疗，招魂仅选倒地者", () => {
  const f = fixture(["qing", "mei", "zhi"]);
  f.current().units.forEach((u, i) => {
    if (i < 3) {
      u.hp = 1;
      u.stats = { ...u.stats, speed: i === 0 ? 50 : 25 };
    }
  });
  f.current().units[0].mp = 65;
  f.act("engage");
  const a = f.view().actions.find((a) => a.id === "skill:mrs-3-7")!;
  expect(a.pick).toBe(false);
  expect(a.targetIds).toEqual(["party:qing"]);
  f.act(a.id, ...a.targetIds);
  f.act("guard");
  expect(f.act("guard").beats[0]).toMatchObject({
    mp: 25,
    changes: [{ delta: 149 }],
  });
  const g = fixture(["qing", "mei"]);
  g.current().units[1].hp = 0;
  g.act("engage");
  expect(() => g.act("skill:mrs-4-1", "party:qing")).toThrow();
  expect(g.act("skill:mrs-4-1", "party:mei").beats[0]).toMatchObject({
    mp: 84,
    changes: [{ delta: 18 }],
  });
});
it("战斗外回复不超上限，不重复扣费", () => {
  const s = game.start();
  s.world.actors.qing.hp = 100;
  const cmd = {
    type: "cast" as const,
    actorId: "qing",
    targetId: "qing",
    skillId: "mrs-3-1",
  };
  const result = game.step(s, cmd);
  if (!result.ok) throw Error(result.reason);
  expect(result.state.world.actors.qing).toMatchObject({ mp: 64, hp: 150 });
  expect(game.step(result.state, cmd).ok).toBe(false);
  expect(s.world.actors.qing.mp).toBe(100);
});
it("逐一执行全部去重法术，检查扣费、目标和行动记录", () => {
  expect(spells).toHaveLength(66);
  for (const s of spells) {
    const f = fixture(["qing", "mei"]);
    const [qing, mei] = f.current().units;
    qing.stats = { ...qing.stats, speed: 80, maxMp: 800 };
    qing.mp = 800;
    mei.hp = s.revive ? 0 : 20;
    f.act("engage");
    const a = f.view().actions.find((a) => a.id === "skill:" + s.skillId)!;
    expect(a.disabled, s.name).toBe(false);
    const selected = f.act(a.id, ...a.targetIds);
    const beat = (s.revive ? selected : f.act("guard")).beats[0];
    expect(beat.mp, s.name).toBe(800 - s.mpCost * (s.perAlly ? 2 : 1));
    expect(
      beat.changes.map((x) => x.target),
      s.name,
    ).toEqual(a.targetIds);
  }
});
it("6.6旧档按进度迁移，保留装备、背包、血量比例和地图", () => {
  const saves = snapshots(chapter),
    s = saves.capture(game.start(), 1, 1);
  s.contentVersion = "mountain.pc.1";
  Object.assign(s.world.actors.qing, {
    level: undefined,
    hp: 16,
    mp: 4,
    xp: 360,
    gear: {},
  });
  s.world.bag.blade = 1;
  s.summary.level = 2;
  s.world.flags = ["lamp1", "lamp2"];
  const next = saves.decode(s, 1);
  expect(next.world.actors.qing).toMatchObject({
    level: 3,
    xp: 360,
    hp: 85,
    mp: 60,
    gear: { weapon: "blade" },
  });
  expect(next.world.bag.blade).toBeUndefined();
  expect(next.world.position).toEqual(s.world.position);
  expect(s.world.bag.blade).toBe(1);
});
it("八洞护灯兽同一属性，1级木剑伤害1至10，钨龙剑伤害101至110", () => {
  for (let i = 1; i <= 8; i++)
    for (const sword of ["blade", "钨龙剑"]) {
      const state = game.start();
      state.world.actors.qing.gear.weapon = sword;
      const { battle } = beginBattle(c, state, "lamp" + i, true);
      expect(battle.units[1]).toMatchObject({
        name: "护灯兽",
        hp: 420,
        mp: 360,
        stats: { attack: 56, defense: 40, speed: 22, spirit: 14, luck: 25 },
      });
      state.flow = { mode: "battle", stack: [], battle };
      state.sequence++;
      takeTurn(c, state, {
        type: "battleAction",
        turnId: battle.turnId,
        actionId: "engage",
        targets: [],
      });
      state.sequence++;
      const result = takeTurn(c, state, {
        type: "battleAction",
        turnId: state.flow.battle.turnId,
        actionId: "basic",
        targets: ["enemy:0"],
      });
      const amount = -result.beats[0].changes[0].delta;
      expect(amount).toBeGreaterThanOrEqual(sword === "blade" ? 1 : 101);
      expect(amount).toBeLessThanOrEqual(sword === "blade" ? 10 : 110);
    }
});
it("同一次怪物攻击防御减半，中毒在行动后扣当前生命四分之一", () => {
  const f = fixture(),
    g = fixture();
  f.act("engage");
  g.act("engage");
  const guarded = f.act("guard").beats[1].changes[0].delta;
  const full = g.act("skill:mrs-3-1", "party:qing").beats[1].changes[0].delta;
  expect(guarded).toBe(Math.ceil(full / 2));
  const h = fixture();
  h.w.bag.青蛇卵 = 1;
  h.act("engage");
  const beat = h.act("item:青蛇卵", "enemy:0").beats;
  expect(beat[1].actor).toBe("enemy:0");
  expect(beat[2]).toMatchObject({
    action: "poison",
    changes: [{ delta: -105 }],
  });
  expect(h.current().units[1].effects).toMatchObject([
    { effectId: "毒", turnsLeft: 2 },
  ]);
});

it("可选敌人从三只变成一只后，普攻、法术和道具直接指向幸存者", () => {
  const f = fixture(undefined, 1, "guardian");
  f.w.bag.铁剑 = 1;
  f.w.bag.召雷符 = 1;
  f.act("engage");
  const actions = () =>
    f
      .view()
      .actions.filter((a) =>
        ["basic", "skill:mrs-1-1", "item:召雷符", "item:铁剑"].includes(a.id),
      );
  expect(actions()).toHaveLength(12);
  expect(actions().every((a) => a.pick)).toBe(true);
  f.current().units[1].hp = 0;
  f.current().units[3].hp = 0;
  expect(actions()).toHaveLength(4);
  for (const a of actions()) {
    expect(a.pick).toBe(false);
    expect(a.targetIds).toEqual(["enemy:1"]);
    expect(!!a.consumesWeapon).toBe(a.id === "item:铁剑");
  }
  expect(f.view().actions.find((a) => a.id === "skill:mrs-3-1")?.pick).toBe(
    false,
  );
});
it("药品按可用对象计数，排除满血和倒地队员", () => {
  const f = fixture(["qing", "mei", "zhi"]);
  f.w.bag.玉蓝草 = 2;
  f.current().units[0].stats.speed = 99;
  f.act("engage");
  const [qing, mei, zhi] = f.current().units;
  qing.hp = qing.stats.maxHp;
  mei.hp = 1;
  zhi.hp = 0;
  const usable = () =>
    f.view().actions.filter((a) => a.id === "item:玉蓝草" && !a.disabled);
  expect(usable()).toMatchObject([{ pick: false, targetIds: ["party:mei"] }]);
  qing.hp = 1;
  expect(usable()).toMatchObject([{ pick: true }, { pick: true }]);
});

it("投掷铁剑回放指向选定敌人，消耗一把且不改变佩剑", () => {
  const f = fixture(undefined, 1, "guardian");
  f.w.bag.铁剑 = 2;
  f.act("engage");
  const target = f.current().units[2];
  const hp = target.hp;
  const beat = f.act("item:铁剑", target.unitId).beats[0];
  expect(beat.thrownWeapon).toBe("铁剑");
  expect(beat.changes).toMatchObject([
    { target: target.unitId, delta: -Math.min(hp, 400) },
  ]);
  expect(f.w.bag.铁剑).toBe(1);
  expect(f.w.actors.qing.gear.weapon).toBe("blade");
});

it("六毒蚀脏粉一次消耗覆盖三敌，生龙活虎丹增加攻击", () => {
  const h = fixture(undefined, 1, "guardian");
  h.w.bag.六毒蚀脏粉 = 1;
  h.act("engage");
  const a = h.view().actions.find((a) => a.id === "item:六毒蚀脏粉")!;
  expect(a.targetIds).toHaveLength(3);
  expect(a.pick).toBe(false);
  const beat = h.act(a.id, ...a.targetIds).beats[0];
  expect(beat.thrownItem).toBe("六毒蚀脏粉");
  expect(beat.changes.map((c) => c.note)).toEqual([
    "毒5回合",
    "毒5回合",
    "毒5回合",
  ]);
  expect(h.w.bag.六毒蚀脏粉).toBeUndefined();
  const f = fixture();
  f.w.bag.生龙活虎丹 = 1;
  f.act("engage");
  const pill = f.view().actions.find((a) => a.id === "item:生龙活虎丹")!;
  f.act(pill.id, ...pill.targetIds);
  expect(f.current().units[0].effects).toContainEqual(
    expect.objectContaining({ effectId: "attack", percent: 50 }),
  );
});
