import { storyCue } from "../src/ui/StoryArt";
import { it, expect } from "vitest";
import {
  chapter,
  objective,
  inVillageChapter,
  villageCaches,
} from "../src/content/chapter";
import { createGame, type Command } from "../src/engine/game";
import { pathTo } from "../src/render/pier";
import { snapshots } from "../src/platform/snapshot";

function run(sceneId?: string, seed = 1) {
  const game = createGame(chapter);
  let state = game.start(seed);
  function place(id: string) {
    const scene = chapter.scenes.find((s) => s.sceneId === id)!;
    state.world.sceneId = id;
    state.world.position = { ...scene.spawn };
  }
  if (sceneId) place(sceneId);
  const current = () => game.project(state);
  function send(cmd: Command) {
    const r = game.step(state, cmd);
    if (!r.ok) throw Error(r.reason);
    state = r.state;
    return r.replay;
  }
  function visit(id: string) {
    const { scene, map, view } = current();
    const npc = scene.objects.find((o) => o.id === id);
    const target =
      npc ??
      scene.exits.find(
        (e) => e.to === id && pathTo(map, scene, view.position, e).length,
      ) ??
      scene.triggers.find((t) => t.eventId === id);
    if (!target) throw Error(scene.name + " 未找到 " + id);
    const route = pathTo(map, scene, view.position, target);
    expect(route.length, scene.name + " → " + id).toBeGreaterThan(0);
    // Keep navigation tests independent of encounters. Field rolls are tested separately.
    for (const direction of route) {
      state.world.rng.state = 1;
      send({ type: "move", direction });
    }
    if (npc) send({ type: "interact" });
  }
  const cues: string[] = [];
  function talk(option = "yes") {
    for (let i = 0; i < 12; i++) {
      const panel = current().view.panel;
      if (panel.mode !== "dialogue") return;
      const cue = storyCue(panel.eventId, panel.nodeId);
      if (cue) cues.push(cue);
      const { promptId } = panel;
      send(
        panel.options.length
          ? { type: "choose", promptId, optionId: option }
          : { type: "advance", promptId },
      );
    }
    throw Error("对话未结束");
  }
  function fight(strategy = "win") {
    for (let i = 0; i < 45; i++) {
      const panel = current().view.panel;
      if (panel.mode !== "battle") throw Error("未开战");
      const hero = panel.units[0],
        foe = panel.units.find((u) => u.enemy && u.hp)!;
      const available = panel.actions.filter((a) => !a.disabled);
      const find = (id: string) =>
        available.find(
          (a) =>
            a.id === id &&
            (!a.targetIds.length ||
              a.targetIds.includes(foe.unitId) ||
              a.targetIds.includes(hero.unitId)),
        );
      const action = panel.encounter
        ? find(strategy === "flee" ? "flee" : "engage")!
        : strategy === "lose"
          ? find("guard")!
          : foe.name === "护剑神"
            ? (find("item:青蛇卵") ?? find("item:铁剑") ?? find("basic")!)
            : ((hero.hp < 70 ? find("item:tea") : undefined) ??
              find("skill:mrs-1-8") ??
              find("basic")!);
      const replay = send({
        type: "battleAction",
        turnId: panel.turnId,
        actionId: action.id,
        targets: action.targetIds,
      });
      if (replay?.outcome) return replay.outcome;
    }
    throw Error("未结算");
  }
  function reload() {
    const saves = snapshots(chapter);
    const record = saves.capture(state, 1, 1);
    state = {
      ...game.start(),
      world: saves.decode(JSON.parse(JSON.stringify(record)), 1).world,
    };
  }
  return {
    cues,
    visit,
    talk,
    fight,
    reload,
    world: () => state.world,
    place,
    current,
    send,
  };
}
it("从追蝶到下山，验证门禁、拒绝、八灯乱序、失败重试、读档及一次性交剑", () => {
  const { cues, visit, talk, fight, reload, world, send, current } = run();
  const { scene, map, view } = current();
  for (const direction of pathTo(map, scene, view.position, { x: 5, y: 3 }))
    send({ type: "move", direction });
  send({ type: "move", direction: "up" });
  send({ type: "interact" });
  send({ type: "equip", actorId: "qing", itemId: "钨龙剑" });
  visit("court");
  expect(world().sceneId).toBe("garden");
  visit("青蝶");
  talk();
  visit("trail");
  expect(world().sceneId).toBe("garden");
  visit("court");
  visit("pass");
  expect(world().sceneId).toBe("court");
  visit("hall");
  visit("无机子");
  talk("no");
  expect(world().flags).not.toContain("sent");
  visit("无机子");
  talk();
  for (const id of [
    "court",
    "garden",
    "trail",
    "grave",
    "trail",
    "bridge",
    "ridge",

    "mouth",
    "vault",
    "机关门16",
  ]) {
    visit(id);
    talk();
  }

  expect(world().bag.seal).toBeUndefined();
  visit("lamp8");
  visit("灯兽");
  expect(fight("lose")).toBe("lose");
  talk();
  visit("灯兽");
  world().rng.state = 1;
  expect(fight("flee")).toBe("flee");
  talk();
  expect(world().money).toBe(500);
  for (const n of [8, 2, 6, 3, 1, 7, 4, 5]) {
    const id = "lamp" + n;
    if (n !== 8) visit(id);
    if (n === 2) {
      visit("宝箱6");
      visit("宝箱28");
      visit("宝箱7");
      send({ type: "equip", actorId: "qing", itemId: "平安符" });
    }
    if (n === 6) visit("宝箱6");
    visit("灯兽");
    world().rng.state = 1;
    expect(fight(), id).toBe("win");
    talk();
    reload();
    expect(world().flags).toContain(id);
    visit("灯兽");
    talk();
    if (n === 3 || n === 7) visit(id);
    visit("vault");
    if (n === 4) {
      visit("机关门16");
      talk();
      reload();
    }
  }
  expect(world().money).toBe(2500);
  expect(world().actors.qing.xp).toBe(1440);
  visit("伏魔剑");
  talk();
  world().rng.state = 1;
  expect(fight("flee")).toBe("flee");
  talk();
  visit("伏魔剑");
  talk();
  world().rng.state = 120001;
  expect(fight()).toBe("win");
  talk();
  reload();
  expect(world().bag.seal).toBe(1);
  expect(world().money).toBe(3400);
  expect(world().actors.qing).toMatchObject({
    xp: 2280,
    level: 8,
    hp: 240,
    mp: 171,
  });
  visit("落石7");
  talk();
  expect(world().sceneId).toBe("mouth");
  for (const id of [
    "ridge",
    "bridge",
    "trail",
    "garden",
    "court",
    "hall",
    "无机子",
    "无机子",
    "court",
    "pass",
    "final",
  ]) {
    visit(id);
    talk();
  }
  reload();
  expect(cues).toEqual([
    "dust",
    "stack",
    "bronze",
    "bronze",
    ...[8, 2, 6, 3, 1, 7, 4, 5].flatMap((n) =>
      Array(2).fill(n === 4 ? "lean" : "fire"),
    ),
    "flight",
    "ink",
  ]);
  expect(world().flags).toContain("complete");
  expect(world().bag.seal).toBeUndefined();
});

it("保留原版门口的不可站立属性，允许面向门确认", () => {
  const game = createGame(chapter),
    state = game.start();
  state.world.sceneId = "court";
  state.world.position = { x: 22, y: 9 };
  state.world.facing = "up";
  const { map } = game.project(state);
  expect(map.blocked[8][22]).toBe("1");
  const step = game.step(state, { type: "interact" });
  expect(step.ok && step.state.world.sceneId).toBe("hall");
  expect(step.ok && step.state.world.position).toEqual({ x: 12, y: 20 });
});
it("宫内各房间可达，出口坐标与原地图事件对应", () => {
  const court = chapter.scenes.find((s) => s.sceneId === "court")!;
  const map = chapter.maps.find((m) => m.mapId === court.mapId)!;
  expect([map.width, map.height]).toEqual([46, 46]);
  expect(court.exits).toHaveLength(Object.values(map.events!).flat().length);
  for (const s of chapter.scenes) {
    const m = chapter.maps.find((m) => m.mapId === s.mapId)!;
    for (const e of s.exits) {
      const group = e.spawn.split("_").at(-1)!;
      expect(m.events![group]).toContainEqual([e.x, e.y]);
    }
  }
  for (const e of court.exits) {
    const dest = chapter.scenes.find((s) => s.sceneId === e.to)!;
    const data = chapter.maps.find((m) => m.mapId === dest.mapId)!;
    expect(pathTo(map, court, court.spawn, e).length).toBeGreaterThan(0);
    expect(
      dest.exits.some(
        (r) =>
          r.to === "court" &&
          pathTo(data, dest, dest.spawns[e.spawn], r).length,
      ),
    ).toBe(true);
  }
});
it("灯洞六回程可存读，离开后不能走回阻挡格", () => {
  const game = createGame(chapter),
    state = game.start();
  state.world.sceneId = "lamp6";
  state.world.position = { x: 31, y: 14 };
  const out = game.step(state, { type: "move", direction: "down" });
  if (!out.ok) throw Error(out.reason);
  const saves = snapshots(chapter);
  const restored = saves.decode(saves.capture(out.state, 1, 1), 1);
  expect(restored.world.position).toEqual({ x: 6, y: 21 });
  const leave = game.step(
    { ...state, world: restored.world },
    { type: "move", direction: "left" },
  );
  if (!leave.ok) throw Error(leave.reason);
  expect(leave.state.world.position.x).toBe(5);
  const back = game.step(leave.state, { type: "move", direction: "right" });
  expect(back.ok && back.state.world.position.x).toBe(5);
});
it("灯洞宝箱独立结算一次，开启后不再挡路", () => {
  const game = createGame(chapter);
  for (const s of chapter.scenes.filter((s) => s.sceneId.startsWith("lamp"))) {
    for (const chest of s.objects.filter((o) => /^宝箱\d+$/.test(o.id))) {
      let state = game.start();
      state.world.sceneId = s.sceneId;
      state.world.position = s.spawn;
      const { map } = game.project(state);
      const route = pathTo(map, s, s.spawn, chest);
      expect(route.length).toBeGreaterThan(0);
      for (const direction of route) {
        state.world.rng.state = 1;
        const r = game.step(state, { type: "move", direction });
        if (!r.ok) throw Error(r.reason);
        state = r.state;
      }
      const result = game.step(state, { type: "interact" });
      if (!result.ok) throw Error(result.reason);
      expect(game.project(result.state).scene.objects).not.toContainEqual(
        chest,
      );
      expect(result.state.world.flags).toContain(chest.interact);
      if (s.sceneId === "lamp1") expect(result.state.world.money).toBe(600);
      else expect(Object.keys(result.state.world.bag).length).toBe(2);
    }
  }
});

it("各场景新增点均能从入口走到，且不占用通路、出口或既有事件格", () => {
  for (const scene of chapter.scenes) {
    const runAtScene = run(scene.sceneId);
    const { map } = runAtScene.current();
    const additions = scene.objects.filter((o) =>
      /^(local|supply)\./.test(o.interact),
    );
    if (
      inVillageChapter(scene.sceneId) &&
      !["murong", "wangyou", "outskirts"].includes(scene.sceneId)
    )
      continue;
    expect(
      additions.filter((o) => o.interact.startsWith("local.")),
    ).toHaveLength(1);
    for (const object of additions) {
      expect(map.blocked[object.y][object.x]).toBe("1");
      expect(Object.values(map.events!).flat()).not.toContainEqual([
        object.x,
        object.y,
      ]);
      runAtScene.place(scene.sceneId);
      runAtScene.visit(object.id);
      expect(runAtScene.current().view.panel.mode).toBe(
        object.interact.startsWith("supply.") ? "explore" : "dialogue",
      );
      runAtScene.talk("no");
    }
  }
});

it("桥灯与回声支线可跨地图交付，场景证据和奖励可续档且仅一次", () => {
  const r = run("west");
  r.visit("司灯阿榆");
  r.talk("no");
  expect(r.world().flags).not.toContain("bridgeLog.active");
  r.visit("司灯阿榆");
  r.talk();
  r.place("trail");
  r.visit("短桩");
  r.talk();
  r.place("bridge");
  r.visit("系绳处");
  r.talk();
  r.reload();
  r.place("west");
  r.visit("司灯阿榆");
  r.talk();
  r.visit("司灯阿榆");
  r.talk();
  expect(r.world().money).toBe(620);
  expect(r.world().flags).toContain("bridgeLog.done");
  r.place("hall");
  r.visit("抄录弟子闻墨");
  r.talk();
  for (const [scene, clue] of [
    ["lamp1", "刻砖"],
    ["lamp4", "试音板"],
    ["lamp7", "双孔石"],
  ]) {
    r.place(scene);
    r.visit(clue);
    r.talk();
  }
  r.place("hall");
  r.visit("抄录弟子闻墨");
  r.talk();
  expect(r.world().money).toBe(800);
  expect(r.world().flags).toContain("echoLog.done");
});

it("隐藏物可补领，满包不消耗拾取标记，新宝箱读档后不会重领", () => {
  const r = run("garden");
  r.world().bag.tea = 9;
  r.visit("花根微光");
  r.talk();
  expect(r.world().flags).not.toContain("supply.garden");
  r.world().bag.tea = 8;
  r.visit("花根微光");
  r.talk();
  expect(r.world().bag.tea).toBe(9);
  expect(r.world().flags).toContain("supply.garden");
  r.reload();
  expect(r.current().scene.objects.some((o) => o.id === "花根微光")).toBe(
    false,
  );
  r.place("mouth");
  r.visit("宝箱·山口");
  r.talk();
  r.reload();
  expect(r.world().money).toBe(580);
  expect(r.current().scene.objects.some((o) => o.id === "宝箱·山口")).toBe(
    false,
  );
});

it("巡山记录六区战果，巡清后仍可遇敌", () => {
  const r = run("senior");
  r.visit("巡山人岑禾");
  r.talk();
  expect(r.world().flags).toContain("patrol.active");
  for (const id of ["trail", "grave", "bridge", "ridge", "mouth", "vault"]) {
    r.place(id);
    const { map, scene, view } = r.current();
    const direction = pathTo(
      map,
      scene,
      view.position,
      scene.objects.find((o) => o.interact.startsWith("local."))!,
    )[0];
    for (let n = 0; n < 2; n++) {
      r.place(id);
      r.world().rng.state = 1974;
      r.world().actors.qing.hp = 150;
      r.send({ type: "move", direction });
      expect(r.current().view.panel.mode, id).toBe("battle");
      expect(r.fight()).toBe("win");
      r.talk();
      r.reload();
      expect(r.world().flags).toContain("cleared." + id);
    }
  }
  r.place("senior");
  r.visit("巡山人岑禾");
  r.talk();
  expect(r.world().flags).toContain("patrol.done");
  expect(r.world().flags).not.toContain("patrol.active");
});

it("背包按效果分类，武器卸下后才计入库存", () => {
  const r = run("garden");
  r.world().bag.梅花镖 = 1;
  r.world().bag.回神丹 = 1;
  r.world().bag.战狂石 = 1;
  r.world().bag.八仙石 = 1;
  r.world().bag.老孟情书 = 1;
  const { bag, party } = r.current().view;
  expect(Object.fromEntries(bag.map((i) => [i.itemId, i.category]))).toEqual({
    tea: "medicine",
    梅花镖: "dart",
    回神丹: "medicine",
    战狂石: "misc",
    八仙石: "misc",
    老孟情书: "quest",
  });
  expect(party[0].attack).toBe(party[0].baseStats.attack + 2);
  r.send({ type: "unequip", actorId: "qing", slot: "weapon" });
  expect(r.current().view.party[0].attack).toBe(party[0].baseStats.attack);
  expect(r.current().view.bag.find((i) => i.itemId === "blade")).toMatchObject({
    count: 1,
    category: "gear",
  });
  r.send({ type: "equip", actorId: "qing", itemId: "blade" });
  expect(r.current().view.bag.some((i) => i.itemId === "blade")).toBe(false);
});

it("百草地西口朝上取钨龙剑，保留出口且读档后不能再取", () => {
  const r = run("garden");
  const { map, scene, view } = r.current();
  const route = pathTo(map, scene, view.position, { x: 5, y: 3 });
  for (const direction of route) r.send({ type: "move", direction });
  expect(r.world().position).toEqual({ x: 5, y: 3 });
  r.send({ type: "move", direction: "left" });
  expect(r.world().bag.钨龙剑).toBeUndefined();
  r.send({ type: "move", direction: "up" });
  r.send({ type: "interact" });
  expect(r.world().bag.钨龙剑).toBe(1);
  expect(r.world().flags).toContain("F1021");
  expect(r.current().view.panel.mode).toBe("explore");
  const before = r.current().view.party[0];
  r.send({ type: "equip", actorId: "qing", itemId: "钨龙剑" });
  r.reload();
  expect(r.current().view.party[0]).toMatchObject({
    baseStats: before.baseStats,
    attack: before.baseStats.attack + 108,
    speed: before.speed + 6,
  });
  expect(r.current().scene.objects.some((o) => o.interact === "F1021")).toBe(
    false,
  );
  r.world().flags.push("sent");
  r.send({ type: "move", direction: "left" });
  expect(r.world().sceneId).toBe("trail");
});

import { sideJournal } from "../src/content/chapterExtras";

it("支线按待交差、进行中和已完成分组，统计非顺序目标", () => {
  expect(sideJournal([])).toEqual({ active: [], done: [] });
  const journal = sideJournal([
    "echoLog.active",
    "echoSeven",
    "patrol.active",
    "cleared.trail",
    "cleared.ridge",
    "bridgeLog.active",
    "bridgeLog.done",
  ]);
  expect(journal.active).toMatchObject([
    { id: "patrol", ready: true, hint: "回去找巡山人岑禾交差" },
    { id: "echoLog", ready: false, progress: 1, total: 3 },
  ]);
  expect(journal.done).toEqual([{ id: "bridgeLog", name: "桥灯的借条" }]);
});

it("六栋厢房仅门下两格可进，旧档墙内位置回到门前", () => {
  const game = createGame(chapter);
  const saves = snapshots(chapter);
  const court = chapter.scenes.find((s) => s.sceneId === "court")!;
  const map = chapter.maps.find((m) => m.mapId === court.mapId)!;
  for (const [id, col, row] of [
    ["master", 14, 25],
    ["west", 30, 25],
    ["senior", 14, 28],
    ["east", 30, 28],
    ["home", 14, 31],
    ["kitchen", 30, 31],
  ] as const) {
    const front = { x: col, y: row + 1 };
    expect(court.spawns[id + "_1"]).toEqual(front);
    for (const y of [row - 1, row])
      expect(map.blocked[y].slice(col - 2, col + 4)).toBe("111111");
    for (let x = col - 2; x <= col + 3; x++) {
      const state = game.start();
      state.world.sceneId = "court";
      state.world.position = { x, y: row + 1 };
      const result = game.step(state, { type: "move", direction: "up" });
      if (x === col || x === col + 1)
        expect(result.ok && result.state.world.sceneId).toBe(id);
      else
        expect(result.ok && result.state.world.position).toEqual({
          x,
          y: row + 1,
        });
    }
    const state = game.start();
    state.world.sceneId = "court";
    state.world.position = front;
    const record = saves.capture(state, 1, 1);
    record.world.position = { x: col - 1, y: row };
    expect(saves.decode(record, 1).world.position).toEqual(front);
  }
});

it("原版透明宝箱从各入口逐格走到，独立拾取并跨存档消失", () => {
  const r = run();
  const expected: Record<string, [number, number, string | number][]> = {
    hall: [
      [4, 2, "七步蛇毒"],
      [10, 2, "勾魂散"],
      [16, 3, "六毒蚀脏粉"],
    ],
    alchemy: [
      [4, 2, "无忧仙丹"],
      [12, 2, "无忧仙丹"],
    ],
    master: [
      [15, 3, "降魔符"],
      [4, 12, "定心符"],
      [7, 12, "回神丹"],
    ],
    west: [
      [7, 2, "天山盐"],
      [14, 3, 50],
    ],
    senior: [
      [7, 3, "白衣"],
      [7, 12, 150],
    ],
    east: [
      [4, 13, 80],
      [14, 13, "金鍪"],
    ],
    home: [
      [8, 3, "发带"],
      [11, 6, "草鞋"],
      [5, 12, 200],
    ],
    kitchen: [
      [6, 3, "茶叶蛋"],
      [6, 6, "玉蓝草"],
      [15, 14, "天山盐"],
    ],
    garden: [
      [17, 2, "金鍪"],
      [7, 9, "珠仙草"],
    ],
  };
  for (const [id, points] of Object.entries(expected))
    for (const [x, y, loot] of points) {
      r.place(id);
      const o = r.current().scene.objects.find((o) => o.x === x && o.y === y)!;
      expect(o.presentation).toBe("hidden");
      const count = () =>
        typeof loot === "number" ? r.world().money : (r.world().bag[loot] ?? 0);
      const before = count();
      r.visit(o.id);
      expect(count(), o.id).toBe(
        before + (typeof loot === "number" ? loot : 1),
      );
      r.reload();
      expect(r.current().scene.objects.some((p) => p.id === o.id)).toBe(false);
    }
  expect(r.world().money).toBe(980);
  expect(r.world().flags.filter((f) => /^F1/.test(f))).toHaveLength(22);
});

it("满包不消耗暗藏物，换装、卸下和永久提升可存取", () => {
  const r = run("home"),
    actorId = "qing";
  r.world().bag.发带 = 1;
  r.visit("F1010");
  r.talk();
  expect(r.world().flags).not.toContain("F1010");
  delete r.world().bag.发带;
  r.place("home");
  r.visit("F1010");
  r.place("home");
  r.visit("F1011");
  r.place("senior");
  r.visit("F1008.robe");
  const stats = () => r.current().view.party[0];
  const def = stats().defense,
    spirit = stats().spirit!;
  for (const itemId of ["发带", "白衣", "草鞋"])
    r.send({ type: "equip", itemId, actorId });
  expect(stats().defense).toBe(def + 5);
  expect(stats().equipment).toHaveLength(5);
  r.world().bag.coat = 1;
  r.send({ type: "equip", itemId: "coat", actorId });
  expect(r.world().bag.白衣).toBe(1);
  expect(stats().defense).toBe(def + 10);
  for (const itemId of ["金鍪", "珠仙草", "无忧仙丹", "无忧仙丹"]) {
    r.world().bag[itemId] = 1;
    r.send({ type: "useItem", itemId, actorId });
  }
  r.reload();
  expect(stats()).toMatchObject({
    maxHp: 158,
    maxMp: 108,
    spirit: spirit + 5,
    defense: def + 10,
  });
  r.send({ type: "unequip", slot: "feet", actorId });
  expect(stats().defense).toBe(def + 9);
  expect(r.world().bag.草鞋).toBe(1);
});

it("清风居床铺两格共用一次休息，受 F252 限制，生命恢复到实际上限", () => {
  for (const x of [5, 6]) {
    const r = run("home");
    Object.assign(r.world().actors.qing, {
      hp: 1,
      mp: 17,
      permanent: { maxHp: 4 },
    });
    r.visit("床铺" + x);
    r.talk();
    r.reload();
    expect(r.world().actors.qing).toMatchObject({ hp: 154, mp: 17 });
    r.world().actors.qing.hp = 20;
    r.place("home");
    r.visit("床铺" + (11 - x));
    r.talk();
    expect(r.world().actors.qing.hp).toBe(20);
  }
  const r = run("home");
  r.world().flags.push("F252");
  expect(
    r.current().scene.objects.some((o) => o.interact === "home.rest"),
  ).toBe(false);
});

it("药商出售十五种原版商品和两种桌面商品，新药可以买卖", () => {
  const r = run("shop");
  r.world().money = 10000;
  r.visit("药商");
  function shop() {
    const p = r.current().view.panel;
    if (p.mode !== "shop") throw Error();
    return p;
  }
  expect(shop().offers.filter((o) => o.buy !== undefined)).toHaveLength(17);
  for (const [itemId, buy, sell] of [
    ["菊花酒", 4800, 240],
    ["魔王须", 140, 72],
    ["清凉油", 100, 20],
    ["灵芝草", 222, 111],
    ["生龙活虎丹", 750, 375],
  ] as const) {
    const before = r.world().money;
    for (const side of ["buy", "sell"] as const) {
      r.send({
        type: "trade",
        shopId: "herbs",
        revision: shop().revision,
        itemId,
        quantity: 1,
        side,
      });
      expect(r.world().money).toBe(before - buy + (side === "sell" ? sell : 0));
    }
  }
});

it("茶叶蛋按缺口双补，灵芝草只恢复真气，菊花酒不溢出", () => {
  const r = run("home");
  const use = (itemId: string) => {
    r.world().bag[itemId] = 1;
    r.send({ type: "useItem", itemId, actorId: "qing" });
  };
  Object.assign(r.world().actors.qing, { hp: 100, mp: 2 });
  use("茶叶蛋");
  expect(r.world().actors.qing).toMatchObject({ hp: 110, mp: 12 });
  use("灵芝草");
  expect(r.world().actors.qing).toMatchObject({ hp: 110, mp: 27 });
  use("菊花酒");
  use("茶叶蛋");
  expect(r.world().actors.qing).toMatchObject({ hp: 120, mp: 100 });
});

it("进洞指引按装备线索切换，封洞后逐段指路", () => {
  const flags = ["awake", "sent"];
  expect(objective("vault", flags)).toContain("铁剑");
  for (const found of ["F1021", "chest1", "chest2", "lamp2"])
    expect(objective("vault", [...flags, found])).not.toContain("铁剑");
  const back = [...flags, "sword"];
  expect(objective("mouth", back)).toContain("向南");
  for (const scene of ["ridge", "bridge", "trail"])
    expect(objective(scene, back)).toContain("向东");
  expect(objective("garden", back)).toContain("东南");
  expect(objective("court", back)).toContain("向北");
  expect(objective("pass", [...back, "given"])).toContain("向南");
});

it.each([
  ["10.100", "stars", "F90", "督化笛", 13, 3],
  ["15.112", "16.118", "F71", "避雨帽", 12, 12],
  ["15.124", "16.126", "F72", "彩带", 12, 12],
  ["15.121", "16.128", "F73", "花布鞋", 12, 12],
  ["15.103", "17.101", "F74", "青铜铠", 4, 5],
  ["11.102", "17.105", "F75", "避血手腕", 4, 5],
  ["15.111", "17.108", "F76", "双手剑", 4, 5],
  ["15.106", "18.107", "F77", "飞蝗石", 4, 5],
  ["15.116", "18.117", "F78", "八仙石", 4, 5],
  ["15.124", "18.125", "F79", "玉蓝草", 4, 5],
  ["15.103", "19.102", "F80", "长剑", 4, 5],
  ["15.111", "19.110", "F81", "平安符", 4, 5],
  ["15.121", "19.127", "F82", "布护腕", 4, 5],
] as const)("%s → %s 宝箱只给一次 %s %s", (from, pavilion, key, item, x, y) => {
  const r = run(from);
  const chest = () => r.current().scene.objects.find((o) => o.id === "宝箱");
  if (key === "F75") {
    r.visit(pavilion);
    expect(chest()).toBeUndefined();
    r.visit(from);
    r.world().flags.push("F252");
  }
  r.visit(pavilion);
  r.reload();
  expect(chest()).toMatchObject({ interact: key, x, y });
  r.visit("宝箱");
  if (key === "F78") {
    const defense = r.current().view.party[0].defense;
    r.send({ type: "useItem", actorId: "qing", itemId: item });
    r.reload();
    expect(r.current().view.party[0].defense).toBe(defense + 2);
    expect(r.world().bag[item]).toBeUndefined();
  } else {
    expect(r.world().bag[item]).toBe(1);
  }
  r.visit(from);
  r.visit(pavilion);
  r.reload();
  expect(r.world().flags).toContain(key);
  expect(chest()).toBeUndefined();
});

it("观星亭和南亭的早期宝箱在 F260 后隐藏，满包可以回来补领", () => {
  const r = run("stars");
  r.world().bag.督化笛 = chapter.items.find((i) => i.itemId === "督化笛")!.stackLimit;
  r.visit("宝箱");
  expect(r.current().view.panel).toMatchObject({ text: "背包已满。" });
  r.talk();
  r.reload();
  expect(r.world().flags).not.toContain("F90");
  r.world().bag.督化笛 -= 1;
  r.send({ type: "interact" });
  expect(r.world().flags).toContain("F90");
  const later = run("stars");
  later.world().flags.push("F260");
  for (const id of ["stars", "16.118", "16.126", "16.128"]) {
    later.place(id);
    later.reload();
    expect(later.current().scene.objects).toHaveLength(0);
  }
});

it("转折路口东西支路按原落点往返，罗汉笑存读后可用且不会补发", () => {
  const r = run("fork");
  r.visit("foolRetreat");
  expect(r.world()).toMatchObject({ sceneId: "foolRetreat", position: { x: 14, y: 7 } });
  r.reload();
  expect(r.current().scene.objects).toEqual([
    expect.objectContaining({ id: "F1044", x: 15, y: 10, presentation: "hidden" }),
  ]);
  r.visit("F1044");
  expect(r.world().bag.罗汉笑).toBe(1);
  r.send({ type: "useItem", actorId: "qing", itemId: "罗汉笑" });
  r.reload();
  expect(r.world().actors.qing.permanent).toEqual({ spirit: 2 });
  expect(r.world().flags).toContain("F1044");
  expect(r.current().scene.objects).toHaveLength(0);
  r.visit("fork");
  expect(r.world().position).toEqual({ x: 4, y: 10 });
  r.reload();
  r.visit("wangyouGraves");
  expect(r.world()).toMatchObject({ sceneId: "wangyouGraves", position: { x: 5, y: 7 } });
  r.reload();
  expect(r.current().scene.objects).toHaveLength(0);
  expect(r.current().scene.encounter).toBeUndefined();
  r.visit("fork");
  expect(r.world().position).toEqual({ x: 20, y: 10 });
  r.reload();
  r.visit("foolRetreat");
  expect(r.current().scene.objects).toHaveLength(0);
  r.visit("fork");
  r.world().flags.push("F254");
  r.reload();
  r.visit("foolRetreat");
  expect(r.world().sceneId).toBe("fork");
  r.visit("wangyouGraves");
  expect(r.world().sceneId).toBe("wangyouGraves");
});

it.each([4, 5])(
  "步云桥第 %i 列完章档接续，拒绝后可入队，读档和复访不重复发装备",
  (x) => {
    const { world, current, reload, send, talk, visit } = run("pass");
    world().position = { x, y: 47 };
    world().facing = "down";
    expect(current().scene.objects.some((o) => o.interact === "descent")).toBe(
      false,
    );
    world().flags.push("complete");
    reload();
    const before = structuredClone(world());
    send({ type: "interact" });
    talk();
    expect(world()).toMatchObject({
      sceneId: "summit",
      party: before.party,
      actors: before.actors,
      bag: before.bag,
      money: before.money,
      rng: before.rng,
    });
    visit("pass");
    visit("下山石阶4");
    expect(current().view.panel.mode).toBe("explore");
    for (const id of "11.101 15.104 11.104 13.109 15.113 11.109 11.112 11.114 15.122 foothill slope plain bend lane turn outskirts wangyou".split(
      " ",
    ))
      visit(id);
    visit("murong");
    visit("慕容玄");
    talk("no");
    reload();
    expect(world().party).toEqual(["qing"]);
    expect(world().flags).not.toContain("F202");
    visit("慕容玄");
    talk();
    reload();
    expect(current().view.party[1]).toMatchObject({
      level: 4,
      hp: 130,
      mp: 180,
      attack: 35,
      defense: 51,
    });
    expect(current().view.party[1].skills).toContain("命疗术");
    send({ type: "unequip", actorId: "mei", slot: "weapon" });
    world().actors.qing.hp = 1;
    send({
      type: "cast",
      actorId: "mei",
      targetId: "qing",
      skillId: "mrs-3-4",
    });
    expect(world().actors.qing.hp).toBe(150);
    expect(world().actors.mei.mp).toBe(170);
    world().actors.qing.mp = -8;
    world().actors.mei.hp = 1;
    reload();
    visit("慕容玄");
    talk();
    reload();
    expect(world().party).toEqual(["qing", "mei"]);
    for (const { actorId, maxHp, maxMp } of current().view.party) {
      expect(world().actors[actorId]).toMatchObject({ hp: maxHp, mp: maxMp });
    }
    expect(world().actors.mei.gear).toEqual({});
    expect(world().bag["双手剑"]).toBe(1);
    expect(() =>
      send({ type: "equip", actorId: "qing", itemId: "双手剑" }),
    ).toThrow();
    send({ type: "equip", actorId: "mei", itemId: "双手剑" });
    expect(world().actors.qing.gear).toEqual(before.actors.qing.gear);
  },
);

it("小梅可选择清风治疗，双方独立行动，胜利后保留生命、真气和经验", () => {
  const { visit, talk, world, send, current, reload, fight } = run("murong");
  world().flags.push("complete", "descended");
  visit("慕容玄");
  talk();
  visit("wangyou");
  visit("outskirts");
  world().actors.qing.hp = 40;
  world().rng.state = 1990;
  send({ type: "move", direction: "left" });
  function battle() {
    const p = current().view.panel;
    if (p.mode !== "battle") throw Error("未开战");
    return p;
  }
  send({
    type: "battleAction",
    actionId: "engage",
    targets: [],
    turnId: battle().turnId,
  });
  expect(battle().activeUnitId).toBe("party:qing");
  expect(battle().units.map((u) => u.enemy)).toEqual([
    false,
    false,
    true,
    true,
    true,
  ]);
  send({
    type: "battleAction",
    actionId: "guard",
    targets: [],
    turnId: battle().turnId,
  });
  expect(battle().activeUnitId).toBe("party:mei");
  expect(
    battle()
      .actions.filter((a) => a.id === "skill:mrs-3-4")
      .map((a) => a.targetIds),
  ).toEqual([["party:qing"], ["party:mei"]]);
  const healing = send({
    type: "battleAction",
    actionId: "skill:mrs-3-4",
    targets: ["party:qing"],
    turnId: battle().turnId,
  });
  expect(healing?.beats).toContainEqual(expect.objectContaining({
    actor: "party:mei",
    action: "skill:mrs-3-4",
    changes: [expect.objectContaining({ target: "party:qing", delta: 110 })],
  }));
  expect(battle().activeUnitId).toBe("party:qing");
  expect(fight()).toBe("win");
  talk();
  reload();
  expect(world().actors.mei).toMatchObject({ xp: 6 });
  expect(world().actors.qing.xp).toBe(6);
});

it("原野撤退和全队落败后可重返村长家恢复再战", () => {
  const { visit, talk, world, send, reload, fight } = run("murong");
  world().flags.push("complete", "descended");
  visit("慕容玄");
  talk();
  world().actors.mei.hp = 1;
  const qing = structuredClone(world().actors.qing);
  send({ type: "useItem", actorId: "mei", itemId: "tea" });
  expect(world().actors.qing).toEqual(qing);
  expect(world().actors.mei.hp).toBeGreaterThan(1);
  visit("wangyou");
  visit("outskirts");
  world().rng.state = 1990;
  send({ type: "move", direction: "left" });
  world().rng.state = 1;
  expect(fight("flee")).toBe("flee");
  reload();
  for (const id of world().party) world().actors[id].hp = 1;
  world().rng.state = 1990;
  send({ type: "move", direction: "left" });
  expect(fight("lose")).toBe("lose");
  talk();
  reload();
  expect(world().sceneId).toBe("wangyou");
  expect(world().flags).not.toContain("basketChecked");
  visit("murong");
  visit("慕容玄");
  talk();
  expect(world().actors.mei.hp).toBe(130);
  expect(world().actors.qing.hp).toBe(150);
  visit("wangyou");
  visit("outskirts");
  world().rng.state = 1990;
  send({ type: "move", direction: "left" });
  expect(fight()).toBe("win");
});

it("小梅换上明目双剑、读档、卸下并重新装备双手剑", () => {
  const { visit, talk, world, send, current, reload } = run("murong");
  world().flags.push("complete", "descended");
  world().bag["明目双剑"] = 1;
  visit("慕容玄");
  talk();
  const qing = structuredClone(world().actors.qing);
  const bagItem = (name: string) =>
    current().view.bag.find((i) => i.name === name);
  expect(bagItem("明目双剑")).toMatchObject({
    slot: "weapon",
    allowed: ["mei"],
    wearers: ["慕容小梅"],
  });
  send({ type: "equip", actorId: "mei", itemId: "明目双剑" });
  reload();
  expect(current().view.party[1]).toMatchObject({ attack: 46, defense: 55 });
  expect(world().actors.mei.gear.weapon).toBe("明目双剑");
  expect(bagItem("双手剑")?.allowed).toEqual(["mei"]);
  send({ type: "unequip", actorId: "mei", slot: "weapon" });
  send({ type: "equip", actorId: "mei", itemId: "双手剑" });
  expect(world().actors.mei.gear.weapon).toBe("双手剑");
  expect(bagItem("明目双剑")?.count).toBe(1);
  expect(world().actors.qing).toEqual(qing);
});

it("忘忧村各入口均能抵达所有相邻场景、人物和剧情格，含重复桥台", () => {
  const visited = new Set(["summit"]);
  for (const id of visited) {
    const s = chapter.scenes.find((s) => s.sceneId === id)!;
    const map = chapter.maps.find((m) => m.mapId === s.mapId)!;
    for (const e of s.exits) if (e.to !== "pass") visited.add(e.to);
    for (const from of Object.values(s.spawns)) {
      const reachable = (p: { x: number; y: number }) =>
        pathTo(map, s, from, p).length > 0;
      for (const dest of new Set(s.exits.map((e) => e.to)))
        expect(
          s.exits.some((e) => e.to === dest && reachable(e)),
          id + " → " + dest,
        ).toBe(true);
      for (const o of [
        ...s.triggers,
        ...s.objects.filter((o) => o.presentation !== "hidden"),
      ])
        expect(reachable(o), id + " → " + o.id).toBe(true);
    }
  }
  expect(visited).toEqual(
    new Set(chapter.scenes.map((s) => s.sceneId).filter(inVillageChapter)),
  );
});
it.each([0, 1, 2, 3])("跨章支线组合 %i 独立保存，复访不重复发信", (bits) => {
  const r = run("wangyou");
  const go = (id: string) => {
    r.visit(id);
    r.talk();
  };
  r.world().flags.push("complete", "descended");
  go("cai");
  expect(r.world().sceneId).toBe("wangyou");
  if (bits & 1)
    for (const id of [
      "dong",
      "东东",
      "wangyou",
      "xia",
      "阿霞",
      "wangyou",
      "cai",
      "蔡婆",
      "wangyou",
    ])
      go(id);
  if (bits & 2) for (const id of ["meng", "老孟", "老孟", "wangyou"]) go(id);
  r.reload();
  expect(r.world().flags.includes("F207")).toBe(!!(bits & 1));
  expect(r.world().flags.includes("F201")).toBe(!!(bits & 2));
  expect(r.world().bag["老孟情书"] ?? 0).toBe(bits & 2 ? 1 : 0);
});
it("村民按剧情复访，香袋可由清风装备并在读档后保留", () => {
  const r = run("xia");
  const speak = (scene: string, id: string, text: RegExp, choice = "yes") => {
    r.place(scene);
    r.visit(id);
    expect(r.current().view.panel).toMatchObject({
      mode: "dialogue",
      text: expect.stringMatching(text),
    });
    r.talk(choice);
    r.reload();
  };
  speak("xia", "阿霞", /文书/);
  speak("dong", "东东", /蔡婆婆/);
  speak("dong", "东东", /人心惶惶/);
  speak("xia", "阿霞", /小画家/);
  speak("xia", "阿霞", /文书/);
  r.visit("F1039");
  const item = chapter.items.find((i) => i.itemId === "香袋");
  expect(item).toMatchObject({ allowedActors: ["qing", "mei", "zhi"], bonus: { spirit: 4, luck: 2 } });
  r.send({ type: "equip", actorId: "qing", itemId: "香袋" });
  r.reload();
  expect(r.world().actors.qing.gear.accessory).toBe("香袋");
  speak("cai", "蔡婆", /掳去了/, "no");
  expect(r.world().flags).not.toContain("F207");
  speak("cai", "蔡婆", /掳去了/);
  speak("cai", "蔡婆", /就拜托/);
  speak("meng", "老孟", /心上人/);
  speak("meng", "老孟", /什么时候/);
  expect(r.world().bag.老孟情书).toBe(1);
  r.world().flags.push("F216");
  speak("dong", "东东", /晚上总算/);
});
it("林口受阻前不能提前获得芦藤甲线索，回程可补给，结章存档保留线索", () => {
  const r = run("murong");
  r.world().flags.push("complete", "descended");
  const travel = (path: string) => {
    for (const id of path.split(" ")) {
      r.visit(id);
      r.talk();
    }
  };
  travel("慕容玄 wangyou south ford fork miasma hunter 猎户 miasma");
  expect(r.world().flags).not.toContain("F204");
  travel("fog");
  r.reload();
  expect(r.world().flags).toContain("F203");
  // Enter the other fog trigger after a reload, before speaking to the hunter.
  const { map, scene, view } = r.current();
  const otherFog = scene.triggers.find((t) => t.y !== view.position.y)!;
  for (const direction of pathTo(map, scene, view.position, otherFog))
    r.send({ type: "move", direction });
  expect(r.current().view.panel).toMatchObject({ nodeId: "revisit" });
  r.talk();
  travel("hunter 猎户");
  r.reload();
  r.visit("猎户");
  expect(r.current().view.panel).toMatchObject({ nodeId: "wait" });
  r.talk();
  travel("miasma fork ford south wangyou market 杂货掌柜");
  const p = r.current().view.panel;
  if (p.mode !== "shop") throw Error();
  const { shopId, revision } = p;
  r.send({
    type: "trade",
    shopId,
    revision,
    side: "buy",
    itemId: "回神丹",
    quantity: 1,
  });
  r.send({ type: "closeShop", shopId, revision: revision + 1 });
  travel(
    "wangyou eastRoad eastBend eastLane eastTurn approach cityBend cityRoad city",
  );
  r.reload();
  expect(r.world().flags).toEqual(
    expect.arrayContaining(["F203", "F204", "villageDone"]),
  );
  expect(r.world().bag["回神丹"]).toBe(1);
});
it.each([
  [[], "15.122", true],
  [["sword", "F215", "F216", "F254"], "15.122", true],
  [["sword", "F215"], "15.122", false],
  [["sword", "F215", "F216"], "foothill", false],
  [["sword", "backtrack"], "foothill", false],
] as const)("山口 E41 按标记 %j 决定是否放行并启用 R05", (flags, destination, enabled) => {
  const r = run("15.122");
  r.world().flags.push("complete", "descended", ...flags);
  r.world().rng.state = 1972;
  r.send({ type: "move", direction: "down" });
  expect(r.current().view.panel.mode).toBe("explore");
  r.visit("foothill");
  r.visit("slope");
  r.visit("foothill");
  r.world().rng.state = 1972;
  r.send({ type: "move", direction: "left" });
  expect(r.current().view.panel.mode).toBe("explore");
  r.visit("15.122");
  r.talk();
  expect(r.world().sceneId).toBe(destination);
  expect(r.world().flags.includes("returnPassPool")).toBe(enabled);
  if (!enabled) return;
  r.reload();
  expect(r.world().position).toEqual({ x: 8, y: 12 });
  r.world().facing = "up";
  r.world().rng.state = 2100;
  r.send({ type: "interact" });
  expect(r.current().view.panel).toMatchObject({ battleId: "wild.pass.R05" });
  r.world().rng.state = 1;
  expect(r.fight("flee")).toBe("flee");
  r.visit("foothill");
  expect(r.world().flags).not.toContain("returnPassPool");
});

it("原野普通格、撞墙和空确认均按 5% 判定，出口与药篓优先", () => {
  const roll = (seed: number, command: Command) => {
    const r = run("plain", seed);
    r.world().facing = "up";
    r.send(command);
    return r;
  };
  const walk = roll(2100, { type: "move", direction: "right" });
  expect(walk.world().position).toEqual({ x: 6, y: 3 });
  expect(walk.current().view.panel).toMatchObject({ battleId: "wild.plain.R06" });
  expect(roll(2101, { type: "move", direction: "right" }).current().view.panel.mode).toBe("explore");
  for (const command of [{ type: "move", direction: "up" }, { type: "interact" }] as const) {
    const r = roll(2100, command);
    expect(r.world().position).toEqual({ x: 5, y: 3 });
    expect(r.current().view.panel).toMatchObject({ battleId: "wild.plain.R06" });
  }
  const miss = roll(2101, { type: "interact" });
  expect(miss.current().view.panel.mode).toBe("explore");
  expect(miss.world().rng.state).not.toBe(2101);
  const exit = roll(2100, { type: "move", direction: "left" });
  expect(exit.world().sceneId).toBe("slope");
  expect(exit.world().rng.state).toBe(2100);
  const basket = run("outskirts", 2100);
  Object.assign(basket.world(), { position: { x: 21, y: 3 }, facing: "up" });
  basket.world().flags.push("F202");
  basket.send({ type: "interact" });
  expect(basket.current().view.panel).toMatchObject({ eventId: "patrol" });
  expect(basket.world().rng.state).toBe(2100);
});

it("返山 R05 可沿用到步云桥，进三清宫后清除", () => {
  const r = run("summit");
  r.world().flags.push("complete", "descended", "returnPassPool");
  r.visit("pass");
  r.world().rng.state = 2100;
  r.send({ type: "move", direction: "up" });
  expect(r.current().view.panel).toMatchObject({ battleId: "wild.pass.R05" });
  r.world().rng.state = 1;
  expect(r.fight("flee")).toBe("flee");
  r.visit("court");
  expect(r.world().flags).not.toContain("returnPassPool");
});

it("第二章十三处藏物均可面向取得，旧档仍可从原野阡进入村庄", () => {
  for (const [room, , , reward, key] of villageCaches) {
    const r = run(room);
    if (key === "F1036") {
      const { map, scene, view } = r.current();
      for (const direction of pathTo(map, scene, view.position, { x: 6, y: 4 }))
        r.send({ type: "move", direction });
      r.send({ type: "move", direction: "up" });
      r.send({ type: "interact" });
    } else r.visit(key);
    expect(r.world().bag[reward], key).toBe(1);
    if (key === "F1035") {
      r.send({ type: "useItem", actorId: "qing", itemId: "霸王花" });
      expect(r.world().actors.qing.permanent?.attack).toBe(2);
    }
    r.reload();
    expect(r.current().scene.objects.some((o) => o.id === key)).toBe(false);
  }
  const old = run("outskirts");
  old.world().flags.push("complete", "descended");
  old.world().position = { x: 5, y: 3 };
  old.reload();
  expect(old.current().view.sceneName).toBe("原野阡");
  old.visit("wangyou");
  expect(old.world().sceneId).toBe("wangyou");
});

it("换装红点只标记该队员可用且没有属性损失的提升", () => {
  const { visit, talk, world, send, current } = run("murong");
  world().flags.push("complete", "descended");
  visit("慕容玄");
  talk();
  Object.assign(world().bag, { 明目双剑: 1, 铁剑: 1, 披风: 1, 香袋: 1 });
  const choice = (name: string) =>
    current().view.party[1].gearChoices.find((item) => item.name === name);
  expect(choice("铁剑")).toBeUndefined();
  expect(choice("明目双剑")).toMatchObject({
    upgrade: true,
    changes: [
      { label: "攻击", delta: 11 },
      { label: "防御", delta: 4 },
    ],
  });
  expect(choice("披风")?.upgrade).toBe(true);
  send({ type: "equip", actorId: "mei", itemId: "披风" });
  expect(choice("香袋")?.upgrade).toBe(false);
  expect(choice("香袋")?.changes).toContainEqual({ label: "防御", delta: -2 });
  world().bag["双手剑"] = 2;
  expect(choice("双手剑")).toBeUndefined();
  expect(choice("明目双剑")).toMatchObject({
    blocked: "双手剑 已满，无法放回背包",
    upgrade: false,
  });
  delete world().bag["双手剑"];
  send({ type: "equip", actorId: "mei", itemId: "明目双剑" });
  expect(choice("双手剑")?.upgrade).toBe(false);
  expect(choice("明目双剑")).toBeUndefined();
});

it("药篓只提供线索，调查和读档不再触发战斗，城外也不遇敌", () => {
  const { visit, talk, world, reload, current } = run("murong");
  world().flags.push("complete", "descended");
  visit("慕容玄");
  talk();
  visit("wangyou");
  expect(objective("wangyou", world().flags)).toContain("西南");
  visit("outskirts");
  visit("翻倒的药篓");
  expect(current().view.panel).toMatchObject({ text: expect.stringContaining("红绳") });
  talk();
  expect(current().view.panel.mode).toBe("explore");
  reload();
  for (const id of ["wangyou", "south", "ford", "fork", "miasma", "fog"])
    visit(id);
  talk();
  expect(world().flags).toContain("F203");
  expect(world().flags).toContain("basketChecked");
  expect(world().actors.mei.xp).toBe(0);

  const city = run("cityRoad", 1972);
  city.send({ type: "move", direction: "up" });
  expect(city.current().view.panel.mode).toBe("explore");
  expect(city.world().rng.state).toBe(1972);
});

it.each([
  ["smith", 10, 9, "right"] as const,
  ["smith", 10, 10, "right"] as const,
  ["market", 11, 8, "down"] as const,
  ["market", 12, 8, "down"] as const,
])("%s 在 (%i,%i) 面向柜台能交易，位置保持不动", (id, x, y, facing) => {
  const { world, send, current } = run(id);
  const { map, scene } = current();
  const target = facing === "down" ? { x, y: y + 1 } : { x: x + 1, y };
  world().position = { x, y };
  expect(pathTo(map, scene, world().position, target)).toEqual([facing]);
  send({ type: "move", direction: facing });
  expect(world().position).toEqual({ x, y });
  send({ type: "interact" });
  expect(current().view.panel).toMatchObject({ mode: "shop", shopId: id });
});

it("杂货店从北门进屋，朝南到柜台，出店向北回村", () => {
  const { visit, world, reload, send, current } = run("wangyou");
  world().position = { x: 6, y: 10 };
  send({ type: "move", direction: "down" });
  expect(world()).toMatchObject({
    sceneId: "market",
    position: { x: 9, y: 4 },
    facing: "down",
  });
  reload();
  visit("杂货掌柜");
  const panel = current().view.panel;
  expect(panel).toMatchObject({ mode: "shop", shopId: "market" });
  expect(world().position.y).toBe(8);
  if (panel.mode !== "shop") throw Error("未打开杂货店");
  send({ type: "closeShop", shopId: panel.shopId, revision: panel.revision });
  visit("wangyou");
  expect(world()).toMatchObject({
    sceneId: "wangyou",
    position: { x: 6, y: 10 },
    facing: "up",
  });
});

it("回村桥头与寻女入屋时提示下一步", () => {
  const flags = ["complete", "descended", "F202", "F205", "F206"];
  expect(objective("wangyou", flags, { x: 16, y: 26 })).toContain("向北过桥");
  expect(objective("cai", flags)).toContain("蔡婆");
  expect(sideJournal(flags, "cai").active[0].hint).toContain("询问");
  expect(sideJournal(flags, "wangyou").active[0].hint).toContain("敲门");
});

it("蔡婆寻女只保留最新一站", () => {
  const clues = ["F205"];
  for (const [flag, hint] of [
    ["F205", "阿霞家"],
    ["F206", "蔡婆家"],
    ["F207", "石梦城"],
  ]) {
    if (!clues.includes(flag)) clues.push(flag);
    expect(sideJournal(clues).active).toMatchObject([
      { id: flag, hint: expect.stringContaining(hint) },
    ]);
  }
});

it("慕容主房从院子南侧进屋，读档后向下出门，能从门前再入屋", () => {
  const { visit, world, send, reload, current } = run("murong");
  const { map, scene } = current();
  for (const x of [4, 10]) {
    expect(
      pathTo(map, scene, { x, y: 10 }, { x: 7, y: 14 }).length,
    ).toBeGreaterThan(0);
  }
  visit("bedroom");
  expect(world().sceneId).toBe("bedroom");
  expect(world().position).toEqual({ x: 11, y: 20 });
  expect(world().facing).toBe("up");
  reload();
  send({ type: "move", direction: "down" });
  expect(world().sceneId).toBe("murong");
  expect(world().position).toEqual({ x: 7, y: 14 });
  reload();
  send({ type: "move", direction: "up" });
  expect(world().sceneId).toBe("bedroom");
  visit("murong");
  visit("wangyou");
  expect(world().sceneId).toBe("wangyou");
});
