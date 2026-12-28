// node --import tsx tools/chapterWalk.mjs
import { createGame } from "../src/engine/game.ts";
import { chapter, caches, objective } from "../src/content/chapter.ts";
import { snapshots } from "../src/platform/snapshot.ts";
import { pathTo } from "../src/render/pier.ts";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
// --standard skips every hidden cache and returns to the pharmacy before the guardian.
const standard = process.argv.includes("--standard");
const useCoop = process.argv.includes("--coop");
const game = createGame(chapter),
  commands = [],
  fights = [];
let state = game.start(),
  steps = 0,
  coopUses = 0;
const view = () => game.project(state),
  w = () => state.world,
  hero = () => w().actors.qing;
function send(cmd) {
  const r = game.step(state, cmd);
  if (!r.ok) throw Error(JSON.stringify(cmd) + r.reason);
  commands.push(cmd);
  state = r.state;
  return r.replay;
}
function settle() {
  let turns = 0,
    low = Infinity;
  for (let i = 0; i < 100; i++) {
    const p = view().view.panel;
    if (p.mode === "dialogue") {
      send(
        p.options.length
          ? { type: "choose", promptId: p.promptId, optionId: "yes" }
          : { type: "advance", promptId: p.promptId },
      );
    } else if (p.mode === "battle") {
      const h = p.units[0],
        enemy = p.units.find((u) => u.enemy && u.hp);
      const find = (id) =>
        p.actions.find(
          (a) =>
            !a.disabled &&
            a.id === id &&
            (!a.targetIds.length ||
              a.targetIds.includes(enemy.unitId) ||
              a.targetIds.includes(h.unitId)),
        );
      const a = p.encounter
        ? find(
            !p.battleId.startsWith("wild.") || hero().level < 5
              ? "engage"
              : "flee",
          )
        : (useCoop && !coopUses && hero().gear.accessory === "香袋" && find("coop")) ||
          (standard && p.battleId === "lamp2" && find("item:铁剑")) ||
          (h.hp < (standard ? 120 : 145) &&
            p.battleId === "guardian" &&
            find("item:玉蓝草")) ||
          (h.hp < 75 &&
            ((standard && find("skill:mrs-3-1")) || find("item:tea"))) ||
          (enemy.name === "护剑神" &&
            (find(standard ? "item:青蛇卵" : "item:六毒蚀脏粉") ||
              find("item:铁剑") ||
              find("item:降魔符") ||
              find("item:召雷符") ||
              find("item:毒铁菱"))) ||
          (standard &&
            p.battleId === "guardian" &&
            h.tags.some((t) => t.label === "封法") &&
            find("item:定心符")) ||
          find("skill:mrs-1-8") ||
          (standard && find("skill:mrs-1-1")) ||
          find("basic");
      low = Math.min(low, h.hp);
      if (!p.encounter) turns++;

      const r = send({
        type: "battleAction",
        turnId: p.turnId,
        actionId: a.id,
        targets: a.targetIds,
      });
      if (a.id === "coop") {
        assert.equal(p.activeUnitId, "party:qing");
        assert.deepEqual(
          r.beats.filter((b) => b.action === "skill:mrs-1-31").map((b) => b.actor),
          ["party:qing", "party:mei"],
        );
        coopUses++;
      }
      if (r?.outcome) {
        const entry = [
          w().sceneId,
          p.battleId,
          r.outcome,
          turns,
          low,
          hero().level,
          hero().hp,
          hero().mp,
        ];
        fights.push(entry);
        console.log(...entry);
        if (r.outcome === "lose") throw Error("败北");
      }
    } else return;
  }
  throw Error("超时");
}
function move(direction) {
  steps++;
  send({ type: "move", direction });
  settle();
}
function visit(id) {
  const { map, scene, view: v } = view();
  const o = scene.objects.find((t) => t.id === id);
  const target =
    o ??
    scene.exits.find(
      (e) => e.to === id && pathTo(map, scene, v.position, e).length,
    ) ??
    scene.triggers.find((t) => t.eventId === id);
  assert(target, scene.name + id);
  if (id === "草间剑匣") {
    pathTo(map, scene, v.position, { x: 5, y: 3 }).forEach(move);
    move("up");
  } else pathTo(map, scene, v.position, target).forEach(move);
  if (o) {
    send({ type: "interact" });
    settle();
  } else if (scene.sceneId !== w().sceneId)
    console.log(w().sceneId, steps, objective(w().sceneId, w().flags));
  if (id.startsWith("宝箱") || id.startsWith("F"))
    assert(!view().scene.objects.some((t) => t.id === id), id);
}
function collect() {
  for (const [room, , , item, key] of caches) {
    if (w().sceneId !== room) continue;
    visit(key);
    if (["白衣", "发带", "草鞋"].includes(item))
      send({ type: "equip", actorId: "qing", itemId: item });
    if (["金鍪", "无忧仙丹", "珠仙草"].includes(item))
      send({ type: "useItem", actorId: "qing", itemId: item });
  }
}
function buy(itemId, quantity) {
  send({
    type: "trade",
    side: "buy",
    shopId: "herbs",
    revision: view().view.panel.revision,
    itemId,
    quantity,
  });
}
function leaveShop() {
  send({
    type: "closeShop",
    shopId: "herbs",
    revision: view().view.panel.revision,
  });
}
visit("青蝶");
if (!standard) {
  collect();
  visit("草间剑匣");
  send({ type: "equip", actorId: "qing", itemId: "钨龙剑" });
}
visit("court");
for (const room of standard
  ? ["hall", "shop"]
  : [
      "hall",
      "home",
      "senior",
      "east",
      "west",
      "master",
      "alchemy",
      "kitchen",
      "shop",
    ]) {
  visit(room);
  if (room === "hall") visit("无机子");
  if (!standard) collect();
  if (room === "home") visit("床铺5");
  if (room === "shop") {
    visit("药商");
    if (standard) buy("tea", 6);
    else buy("玉蓝草", 2);
    leaveShop();
  }
  visit("court");
}
console.log(w().bag, hero());
for (const id of [
  "garden",
  "trail",
  "grave",
  "trail",
  "bridge",
  "ridge",
  "mouth",
  "vault",
  "机关门16",
])
  visit(id);
for (const n of standard
  ? [2, 1, 3, 4, 5, 6, 7, 8]
  : [1, 2, 3, 4, 5, 6, 7, 8]) {
  const room = "lamp" + n;
  visit(room);
  for (const o of view().scene.objects.filter((o) => /^宝箱\d/.test(o.id)))
    visit(o.id);
  if (standard && n === 2)
    send({ type: "equip", actorId: "qing", itemId: "铁剑" });
  if (w().bag.平安符 && !hero().gear.accessory)
    send({ type: "equip", actorId: "qing", itemId: "平安符" });
  visit("灯兽");
  assert(w().flags.includes(room));
  if (n === 3 || n === 7) visit(room);
  visit("vault");
}
console.log(w().bag, hero());
if (standard) {
  for (const id of [
    "mouth",
    "ridge",
    "bridge",
    "trail",
    "garden",
    "court",
    "shop",
    "药商",
  ])
    visit(id);
  buy("coat", 1);
  buy("玉蓝草", 4);
  buy("定心符", 1);
  leaveShop();
  // Return the second iron sword to the bag for throwing.
  for (const itemId of ["coat", "blade"])
    send({ type: "equip", actorId: "qing", itemId });
  for (const id of [
    "court",
    "garden",
    "trail",
    "bridge",
    "ridge",
    "mouth",
    "vault",
  ])
    visit(id);
}
for (const id of [
  "伏魔剑",
  "落石7",
  "ridge",
  "bridge",
  "trail",
  "garden",
  "court",
  "hall",
  "无机子",
  "court",
  "pass",
  "final",
])
  visit(id);
assert(w().flags.includes("complete"));
console.log(
  steps,
  commands.length,
  fights.length,
  w().money,
  hero(),
  w().flags,
);
for (const flag of [
  "given",
  "sword",
  ...Array.from({ length: 10 }, (_, i) => "chest" + i),
])
  assert(w().flags.includes(flag), flag);
for (const flag of ["F1021", "V1", ...caches.map((row) => row[4])])
  assert.equal(w().flags.includes(flag), !standard, flag);
assert.deepEqual(
  hero().gear,
  standard
    ? { weapon: "blade", armor: "coat", accessory: "平安符" }
    : {
        weapon: "钨龙剑",
        armor: "白衣",
        head: "发带",
        feet: "草鞋",
        accessory: "平安符",
      },
);
assert(!w().bag.seal);
assert.equal(w().sceneId, "pass");
assert.equal(state.flow.mode, "explore");
const saves = snapshots(chapter);
const record = saves.capture(state, 1, 1);
const restored = saves.decode(JSON.parse(JSON.stringify(record)), 1).world;
assert.deepEqual(restored, w());
assert.equal(
  objective(restored.sceneId, restored.flags),
  "桥南尽头面向下方 · 空格下山",
);

console.log(
  "胜利",
  fights.filter((row) => row[2] === "win").length,
  "撤退",
  fights.filter((row) => row[2] === "flee").length,
);
if (process.argv[2] && !process.argv[2].startsWith("--"))
  writeFileSync(process.argv[2], JSON.stringify(commands), { flag: "wx" });

if (process.argv.includes("--village")) {
  const detours = process.argv.includes("--detours");
  function reload() {
    const snapshot = saves.capture(state, 1, 1);
    const copy = saves.decode(JSON.parse(JSON.stringify(snapshot)), 1);
    assert.deepEqual(copy.world, w());
    state = { ...state, world: copy.world };
  }
  reload();
  move("down");
  send({ type: "interact" });
  settle();
  assert.equal(w().sceneId, "summit");
  for (const k of ["bag", "actors", "party", "money", "rng"])
    assert.deepEqual(w()[k], restored[k]);
  if (detours) {
    visit("10.100");
    visit("stars");
    reload();
    visit("宝箱");
    reload();
    assert(w().flags.includes("F90"));
    assert.equal(w().bag.督化笛, 1);
    visit("10.100");
    visit("summit");
  }
  for (const id of "11.101 15.104 11.104 13.109 15.113 11.109 11.112 11.114 15.122 foothill slope plain bend lane turn outskirts wangyou".split(
    " ",
  )) {
    visit(id);
    assert.equal(w().sceneId, id);
    reload();
  }
  console.log("抵村", hero().hp, hero().mp, w().money);
  visit("murong");
  reload();
  visit("慕容玄");
  reload();
  assert.deepEqual(w().party, ["qing", "mei"]);
  assert.equal(w().actors.mei.gear.weapon, "双手剑");
  visit("慕容玄");
  assert.deepEqual(w().party, ["qing", "mei"]);
  visit("wangyou");
  visit("outskirts");
  visit("翻倒的药篓");
  assert(w().flags.includes("basketChecked"));
  reload();
  for (const id of "wangyou smith 铁匠".split(" ")) visit(id);
  function purchase(itemId) {
    const { shopId, revision } = view().view.panel;
    send({ type: "trade", side: "buy", shopId, revision, itemId, quantity: 1 });
    send({ type: "closeShop", shopId, revision: view().view.panel.revision });
  }
  purchase("明目双剑");
  send({ type: "equip", actorId: "mei", itemId: "明目双剑" });
  for (const id of ["wangyou", "market", "杂货掌柜"]) visit(id);
  purchase("两面针");
  for (const id of "wangyou dong 东东 wangyou xia 阿霞 wangyou cai 蔡婆 wangyou meng 老孟 wangyou south ford fork".split(
    " ",
  )) {
    visit(id);
    if (useCoop && id === "阿霞") {
      visit("F1039");
      send({ type: "equip", actorId: "qing", itemId: "香袋" });
      reload();
    }
  }
  if (detours) {
    visit("foolRetreat");
    reload();
    visit("F1044");
    reload();
    assert(w().flags.includes("F1044"));
    assert.equal(w().bag.罗汉笑, 1);
    visit("fork");
    visit("wangyouGraves");
    reload();
    assert.equal(view().scene.objects.length, 0);
    visit("fork");
  }
  for (const id of ["miasma", "hunter", "猎户", "miasma"]) visit(id);
  assert(!w().flags.includes("F204"));
  visit("fog");
  reload();
  assert(w().flags.includes("F203"));
  for (const id of "hunter 猎户 miasma fork ford south wangyou eastRoad eastBend eastLane eastTurn approach cityBend cityRoad city".split(
    " ",
  ))
    visit(id);
  reload();
  for (const f of ["F201", "F207", "F204", "villageDone"])
    assert(w().flags.includes(f), f);
  assert.equal(w().bag["老孟情书"], 1);
  if (useCoop) {
    assert.equal(coopUses, 1);
    assert.equal(hero().gear.accessory, "香袋");
    console.log("首位发动风咒合击，香袋装备已重载");
  }
  console.log("第二章完", w().money, hero().hp, w().actors.mei);
}
