import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chapter } from "../src/content/chapter";
import { monsters, monsterSpells, pools } from "../src/content/mountainCombat";
import { highPass, highPassSpells } from "../src/content/villageGoods";
import { highPassFrame } from "../src/render/highPassArt";
import { validate } from "../src/content/validate";
import { beginBattle, takeTurn } from "../src/engine/battle";
import { createGame } from "../src/engine/game";
import { applyMagic, attribute } from "../src/engine/magic";
import { snapshots } from "../src/platform/snapshot";
import type { GameState } from "../src/engine/state";
const g = createGame(chapter),
  c = validate(chapter);

it("三清山和 R05 怪物逐列比对图鉴，包括智商、法术顺序、普攻附加、可偷物和奖励", () => {
  const lines = readFileSync(
    "docs/原版资料/伏魔记原版场景/资料/怪物图鉴.md",
    "utf8",
  ).split("\n");
  expect(monsters).toHaveLength(6);
  expect(highPass).toHaveLength(6);
  const bestiary = [...monsters, ...highPass];
  [1, 2, 3, 4, 10, 11, 55, 56, 28, 29, 30, 33].forEach((n, i) => {
    const m = bestiary[i],
      s = m.stats;
    const row = lines
      .find((l) => l.includes('id="mob-' + n + '"'))!
      .split("|")
      .map((x) => x.trim());
    expect(m.name).toBe(row[3]);
    expect([
      m.level,
      s.maxHp,
      s.maxMp,
      s.attack,
      s.defense,
      s.speed,
      s.spirit,
      s.luck,
      m.iq,
      m.xp,
      m.money,
    ]).toEqual(row.slice(4, 15).map((x) => parseInt(x)));
    expect(m.drop ?? "—").toBe(row[15]);
    const skill = lines
      .find((l) => l.startsWith("| " + n + " | " + m.name + " |"))!
      .split("|")
      .map((x) => x.trim());
    expect(skill[3]).toBe("—");
    expect(m.strike ? m.strike.id + "（" + m.strike.turns + "）" : "—").toBe(
      skill[4],
    );
    expect(m.skills.map((id) => c.skills.get(id)!.name)).toEqual(
      skill[5]
        .split("<br>")
        .filter((x) => x && x !== "—" && !x.startsWith("[")),
    );
    expect(m.loot ?? "—").toBe(skill[6].split("（")[0]);
  });
});

it("R05 六只怪按原版 ACP 图组显示，怪妖坛子只有一帧", () => {
  const portraits = highPass.map(({ name }) => highPassFrame(name, false));
  expect(portraits.every(Boolean)).toBe(true);
  expect(new Set(portraits).size).toBe(6);
  for (const { name } of highPass) {
    const attacking = highPassFrame(name, true);
    expect(attacking).toBeTruthy();
    expect(attacking === highPassFrame(name, false)).toBe(name === "怪妖坛子");
  }
});

it("补录的攻击法术与本地 MRS 资源的耗气、伤害、状态一致", () => {
  const buf = Buffer.from(
    readFileSync("docs/原版/FuMoJi/js/rom.js", "utf8").match(
      /"DAT.LIB"\]\s*=\s*"([\dA-F]+)"/,
    )![1],
    "hex",
  );
  for (const spell of [...monsterSpells, ...highPassSpells]) {
    const index = Number(spell.skillId.split("-")[2]);
    let i = 16,
      j = 8192;
    while (
      i < 8192 &&
      !(buf[i] === 4 && buf[i + 1] === 1 && buf[i + 2] === index)
    ) {
      i += 3;
      j += 3;
    }
    expect(i).toBeLessThan(8192);
    const pos = buf[j] * 16384 + buf.readUInt16LE(j + 1);
    expect(spell.mpCost).toBe(buf[pos + 4]);
    expect(spell.target).toBe(buf[pos + 3] & 128 ? "allEnemies" : "enemy");
    const damage = buf.readInt16LE(pos + 18);
    expect(spell.effects).toEqual(
      damage ? [{ kind: "damage", power: damage }] : [],
    );
    const attr = buf[pos + 22];
    expect(spell.modifiers ?? []).toEqual(
      attr ? [{ stat: "defense", percent: -attr, turns: 0 }] : [],
    );
    expect(
      spell.status
        ? { 眠: 1, 封: 2, 乱: 4, 毒: 8 }[spell.status.id]
        : 0,
    ).toBe(buf[pos + 24] & 15);
    if (spell.status) expect(spell.status.turns).toBe(buf[pos + 24] >> 4);
  }
});
function roll(seed: number, scene = "garden", flags = ["sent", "awake"]) {
  const state = g.start(seed);
  state.world.flags = flags;
  state.world.sceneId = scene;
  state.world.position = chapter.scenes.find((s) => s.sceneId === scene)!.spawn;
  const r = g.step(state, { type: "move", direction: "left" });
  if (!r.ok) throw Error(r.reason);
  expect(r.state.world.position).toEqual({ x: 18, y: 3 });
  return r.state;
}
it("初见师父后百草地走入普通格触发，2.5%，独立抽取1至3只，允许重复，事件优先", () => {
  expect(roll(1972, "garden", []).flow.mode).toBe("explore");
  expect(roll(1972, "garden", ["metMaster"]).flow.mode).toBe("battle");
  expect(roll(2036).flow.mode).toBe("explore");
  expect(roll(2035).flow.mode).toBe("battle");
  const sizes = new Set<number>(),
    ids = new Set<string>();
  for (let seed = 1972; seed <= 2035; seed++) {
    const { flow } = roll(seed);
    if (flow.mode !== "battle") throw Error("应触发");
    const enemies = flow.battle.units.slice(1);
    sizes.add(enemies.length);
    enemies.forEach((u) => ids.add(u.name.split(" ")[0]));
  }
  expect([...sizes].sort()).toEqual([1, 2, 3]);
  expect(ids).toEqual(new Set(pools.R03));
  const s = g.start(1972);
  s.world.flags = ["sent"];
  s.world.facing = "down";
  const r = g.step(s, { type: "interact" });
  expect(r.ok && r.state.flow.mode).toBe("dialogue");
  expect(r.ok && r.state.world.rng.state).toBe(1972);
});
it("重复怪物经验、金钱逐只累加，随机战后仍可存档", () => {
  let s = roll(1990);
  if (s.flow.mode !== "battle") throw Error();
  expect(s.flow.battle.units.slice(1).map((u) => u.name)).toEqual([
    "小蜜蜂 1",
    "小蜜蜂 2",
    "风草堆",
  ]);
  s.flow.battle.units[0].stats.attack = 141;
  for (let i = 0; i < 4; i++) {
    const p = g.project(s).view.panel;
    if (p.mode !== "battle") throw Error();
    const a = p.actions[0];
    const r = g.step(s, {
      type: "battleAction",
      turnId: p.turnId,
      actionId: a.id,
      targets: a.targetIds,
    });
    if (!r.ok) throw Error(r.reason);
    s = r.state;
  }
  expect(s.world.money).toBe(506);
  expect(s.world.actors.qing.xp).toBe(6);
  expect(snapshots(chapter).capture(s, 1, 1).world.money).toBe(506);
});
function setup(s: GameState, id: string) {
  const { battle } = beginBattle(c, s, id, true);
  s.flow = { mode: "battle", stack: [], battle };
  const current = () => {
    if (s.flow.mode !== "battle") throw Error();
    return s.flow.battle;
  };
  const act = (actionId: string, target?: string) => {
    const turnId = current().turnId;
    s.sequence++;
    return takeTurn(c, s, {
      type: "battleAction",
      turnId,
      actionId,
      targets: target ? [target] : [],
    });
  };
  return { current, act, battle };
}
it("怪物预选时濒危优先回复，恰好够用时不施法，封招改为普攻", () => {
  for (const [mp, expected] of [
    [360, "skill:mrs-3-1"],
    [8, "basic"],
  ] as const) {
    const f = setup(g.start(1), "lamp1");
    Object.assign(f.battle.units[1], { hp: 105, mp });
    f.act("engage");
    expect(f.current().plans?.["enemy:0"].id).toBe(expected);
    const r = f.act("guard");
    expect(r.beats[1].action).toBe(expected);
    if (mp === 360)
      expect(r.beats[1].changes).toMatchObject([
        { target: "enemy:0", delta: 75 },
      ]);
  }
  const f = setup(g.start(1), "guardian");
  f.battle.units[1].effects = [{ effectId: "封", turnsLeft: 2 }];
  expect(f.act("engage").beats[1].action).toBe("basic");
});
it("异常抵抗只查目标，重复保持更长时间，混乱自伤，负百分比截断", () => {
  const s = g.start(1),
    f = setup(s, "lamp1"),
    m = f.battle.units[1];
  const status = { id: "乱", turns: 4 } as const;
  applyMagic(c, s.world, m, { status });
  expect(m.effects).toHaveLength(0);
  s.world.rng.state = 1000;
  applyMagic(c, s.world, m, { status });
  applyMagic(c, s.world, m, { status: { ...status, turns: 2 } }, true);
  expect(m.effects[0].turnsLeft).toBe(4);
  f.act("engage");
  expect(f.act("guard").beats[1].changes[0].target).toBe("enemy:0");
  expect(
    attribute(
      {
        ...m,
        stats: { ...m.stats, defense: 81 },
        effects: [{ effectId: "defense", percent: -50, turnsLeft: 1 }],
      },
      "defense",
    ),
  ).toBe(41);
});
it("木剑普通装备护剑战，毒伤、铁剑投掷、玉蓝草和解封可取胜", () => {
  const s = g.start(1),
    w = s.world;
  Object.assign(w.actors.qing, {
    level: 7,
    xp: 1440,
    gear: { weapon: "blade", armor: "coat", accessory: "平安符" },
  });
  Object.assign(w.bag, {
    铁剑: 2,
    青蛇卵: 1,
    毒铁菱: 1,
    召雷符: 1,
    玉蓝草: 5,
    定心符: 2,
  });
  const f = setup(s, "guardian");
  expect(f.act("engage").beats[1]).toMatchObject({
    action: "skill:mrs-1-44",
    mp: 784,
    changes: [{ delta: -94 }],
  });
  const sequence = [
    "青蛇卵",
    "玉蓝草",
    "铁剑",
    "铁剑",
    "玉蓝草",
    "玉蓝草",
    "召雷符",
    "玉蓝草",
    "符法",
    "玉蓝草",
    "毒铁菱",
    "定心符",
    "符法",
    "符法",
    "符法",
    "符法",
  ];
  let last;
  for (const name of sequence) {
    const target = ["玉蓝草", "定心符"].includes(name)
      ? "party:qing"
      : f
          .current()
          .units.slice(1)
          .find((u) => u.hp)!.unitId;
    last = f.act(name === "符法" ? "skill:mrs-1-8" : "item:" + name, target);
  }
  expect(last?.rewards).toMatchObject({ xpEach: 840, money: 900 });
  expect(w.bag.铁剑).toBeUndefined();
  expect(w.actors.qing.level).toBe(8);
});
it("护灯兽掉落只判一次，满包报告未拾取，空包可用魔王甲补气", () => {
  for (const count of [0, 99]) {
    const s = g.start(2);
    s.world.actors.qing.gear.weapon = "钨龙剑";
    if (count) s.world.bag.魔王甲 = count;
    const f = setup(s, "lamp1");
    f.act("engage");
    let result;
    for (let i = 0; i < 4; i++) result = f.act("basic", "enemy:0");
    expect(result?.rewards?.items).toEqual([
      {
        id: "魔王甲",
        name: "魔王甲",
        count: count ? 0 : 1,
        missed: count ? 1 : 0,
      },
    ]);
    expect(s.world.bag.魔王甲).toBe(count || 1);
    s.flow = { mode: "explore" };
    s.world.actors.qing.mp = 3;
    const used = g.step(s, {
      type: "useItem",
      actorId: "qing",
      itemId: "魔王甲",
    });
    expect(used.ok && used.state.world.actors.qing.mp).toBe(110);
  }
});
it("R04 洞内名单和返程继承，重复遇敌不依赖巡山任务", () => {
  for (const area of ["vault", "mouth", "lamp5", "trail", "ridge"]) {
    const scene = c.scenes.get(area)!;
    const table = scene.encounter!;
    expect(table.chance).toBe(0.025);
    const event = c.events.get(table.events.at(-1)!)!;
    const start = event.nodes[event.start];
    if (start.op !== "battle") throw Error();
    expect(c.battles.get(start.battleId)?.enemies).toEqual(pools.R04);
  }
  const s = g.start(1974);
  s.world.flags = ["sent", "awake"];
  const r = g.step(s, { type: "move", direction: "left" });
  expect(r.ok && r.state.flow.mode).toBe("battle");
});
it("撞墙和面向空处确认不遇敌，也不消耗遇敌随机数", () => {
  const s = g.start(1974);
  s.world.flags = ["sent", "awake"];
  s.world.facing = "left";
  expect(g.step(s, { type: "interact" }).ok).toBe(false);
  const wall = g.step(s, { type: "move", direction: "up" });
  if (!wall.ok) throw Error(wall.reason);
  expect(wall.message).toBe("前方有阻挡");
  expect(wall.state.flow.mode).toBe("explore");
  expect(wall.state.world.position).toEqual(s.world.position);
  expect(wall.state.world.rng.state).toBe(1974);
  const r = g.step(wall.state, { type: "move", direction: "left" });
  expect(r.ok && r.state.flow.mode).toBe("battle");
});
it("青仙果战斗内回气解毒，回放记录真实增量，混合效果不重复扣物品", () => {
  const s = g.start(),
    f = setup(s, "lamp1");
  s.world.bag.青仙果 = 1;
  f.battle.units[0].mp = 74;
  f.act("engage");
  f.current().units[0].effects = [{ effectId: "毒", turnsLeft: 2 }];
  const r = f.act("item:青仙果", "party:qing");
  expect(r.beats[0].changes[0]).toMatchObject({
    mp: 100,
    note: "真气 +26 净化",
    tags: [],
  });
  expect(r.beats.map((b) => b.action)).not.toContain("poison");
  expect(s.world.bag.青仙果).toBeUndefined();
});

it("头顶标签区分增减益、异常和防守，显示实际强度和剩余回合", () => {
  const s = g.start(),
    f = setup(s, "lamp1");
  const unit = f.current().units[1];
  unit.guarding = true;
  unit.effects = [
    { effectId: "attack", percent: 25, turnsLeft: 1 },
    { effectId: "speed", percent: 50, turnsLeft: 4 },
    { effectId: "defense", percent: -35, turnsLeft: 2 },
    { effectId: "毒", turnsLeft: 3 },
    { effectId: "封", turnsLeft: 2 },
  ];
  const view = g.project(s).view.panel;
  if (view.mode !== "battle") throw Error();
  expect(view.units[1].tags).toMatchObject([
    { label: "攻击↑", tone: "gold", description: "攻击提升 25%，剩余 1 回合" },
    { label: "身法↑", tone: "green" },
    { label: "防御↓", tone: "brown", description: "防御降低 35%，剩余 2 回合" },
    {
      label: "中毒",
      tone: "red",
      description: expect.stringContaining("剩余 3 回合"),
    },
    { label: "封法", tone: "brown" },
    { label: "防守", tone: "blue" },
  ]);
});

it("法术入口仅随当前行动者的封法状态锁定，解封后恢复", () => {
  const state = g.start();
  const { current, act } = setup(state, "lamp1");
  if (current().encounter) act("engage");
  const battle = current();
  const panel = () => {
    const p = g.project(state).view.panel;
    if (p.mode !== "battle") throw Error();
    return p;
  };
  const hero = battle.units[0];
  battle.units[1].effects = [{ effectId: "封", turnsLeft: 2 }];
  expect(panel().sealed).toBe(false);
  hero.effects = [{ effectId: "封", turnsLeft: 2 }];
  expect(panel().sealed).toBe(true);
  expect(panel().actions.find((a) => a.id.startsWith("skill:"))?.disabled).toBe(
    true,
  );
  hero.effects = [];
  expect(panel().sealed).toBe(false);
  expect(panel().actions.find((a) => a.id.startsWith("skill:"))?.disabled).toBe(
    false,
  );
});

it.each(["魔王须", "天山盐", "清凉油"])("%s 在战斗中只解除指定状态", (name) => {
  const s = g.start(),
    f = setup(s, "lamp1");
  s.world.bag[name] = 1;
  f.act("engage");
  const unit = f.current().units[0];
  unit.effects = (name === "清凉油" ? ["眠", "乱", "封"] : ["毒", "封"]).map(
    (effectId) => ({ effectId, turnsLeft: 4 }),
  );
  const hit = f.act("item:" + name, "party:qing").beats[0].changes[0];
  expect(hit.note).toBe("净化");
  expect(hit.tags).toHaveLength(1);
  expect(s.world.bag[name]).toBeUndefined();
});
