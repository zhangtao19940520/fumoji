import { furnishMap } from "./villageRooms";
import { platforms, down, east, routeHints, pavilionChests } from "./descent";
import { foolRetreatMap, wangyouGravesMap } from "./villageDetours";
import { highPass, highPassSpells, villageGoods, villageShops } from "./villageGoods";
import { monsters, monsterSpells, supplies, formation } from "./mountainCombat";
import { heroes, spells } from "./growth";
import { addChapterExtras } from "./chapterExtras";
import type {
  ContentPack,
  SceneDef,
  EventDef,
  EventNode,
  Point,
} from "./types";

import archive from "./maps.json";
import { courtMap, residences } from "./court";
import { manorMap, mainRoomMap } from "./manor";
const originals = {
  ...archive,
  "1-1": courtMap,
  "1-24": manorMap,
  "1-31": foolRetreatMap,
  "1-32": wangyouGravesMap,
  "2-15": mainRoomMap,
};
type MapId = keyof typeof originals;
const p = (x: number, y: number) => ({ x, y });
const npc = (id: string, x: number, y: number, interact = id) => ({
  id,
  x,
  y,
  solid: true,
  interact,
});
const scenes: SceneDef[] = [];
function area(
  sceneId: string,
  name: string,
  mapId: MapId,
  x: number,
  y: number,
  objects: SceneDef["objects"] = [],
) {
  const spawn = p(x, y);
  const s: SceneDef = {
    sceneId,
    name,
    mapId,
    spawn,
    spawns: { entry: spawn },
    allowSave: true,
    objects,
    exits: [],
    triggers: [],
  };
  scenes.push(s);
  return s;
}
// MAP event numbers are local to the tile set. Shared maps have different GUT destinations.
function link(
  from: SceneDef,
  e: number,
  to: SceneDef,
  x: number,
  y: number,
  requiresFlag?: string,
) {
  const coords = (
    originals[from.mapId as MapId].events as Record<number, number[][]>
  )[e];
  const spawn = from.sceneId + "_" + e;
  to.spawns[spawn] = p(x, y);
  coords.forEach(([x, y], i) =>
    from.exits.push({
      id: spawn + "_" + i,
      x,
      y,
      to: to.sceneId,
      spawn,
      requiresFlag,
    }),
  );
}
const garden = area("garden", "百草地", "1-2", 19, 3, [
  // (4,3) is the trail exit. Inspect the east edge of the cache from (5,3).
  {
    id: "草间剑匣",
    x: 4,
    y: 2,
    interactionPoints: [p(5, 2)],
    solid: false,
    presentation: "hidden",
    interact: "F1021",
    hideWhen: ["F1021"],
  },
  { ...npc("青蝶", 19, 4), hideWhen: ["awake"] },
]);
const visitors = [
  [12, 7],
  [18, 11],
  [31, 17],
  [17, 22],
  [23, 22],
  [23, 23],
  [25, 27],
  [38, 34],
];
const court = area(
  "court",
  "三清宫",
  "1-1",
  5,
  6,
  visitors.map(([x, y], i) => npc("游人" + (i + 1), x, y, "游人")),
);
const hall = area("hall", "无机阁", "2-7", 12, 20, [
  npc("无机子", 11, 8),
  ...Array.from({ length: 8 }, (_, i) =>
    npc("弟子" + (i + 1), i < 4 ? 9 : 16, 11 + (i % 4), "弟子"),
  ),
]);
link(garden, 1, court, 5, 6, "awake");
link(court, 2, garden, 18, 11);
link(court, 3, hall, 12, 20);
link(hall, 1, court, 22, 9);
const houses: [string, string, MapId, number, number, number, number][] = [
  ["shop", "三清宫药房", "2-9", 9, 11, 9, 14],
  ["alchemy", "三清宫丹房", "2-6", 10, 16, 35, 14],
  ...residences.map(
    ([id, col, row]): [
      string,
      string,
      MapId,
      number,
      number,
      number,
      number,
    ] => {
      const rooms: Record<typeof id, [string, MapId, number, number]> = {
        master: ["师傅居", "2-1", 15, 10],
        west: ["普通弟子居一", "2-4", 5, 8],
        senior: ["大师兄居", "2-2", 16, 10],
        east: ["普通弟子居二", "2-4", 5, 8],
        home: ["清风居", "2-3", 16, 10],
        kitchen: ["三清宫厨房", "2-5", 5, 9],
      };
      return [id, ...rooms[id], col, row + 1];
    },
  ),
];
houses.forEach(([id, name, map, x, y, a, b], i) => {
  const house = area(
    id,
    name,
    map,
    x,
    y,
    id === "shop" ? [npc("药商", 12, 9)] : [],
  );
  link(court, i + 4, house, x, y);
  link(house, 1, court, a, b);
});
const trail = area("trail", "竹林山道", "1-3", 26, 10);
const grave = area("grave", "三清坟场", "1-7", 5, 18);
const bridge = area("bridge", "后山浮桥", "1-4", 26, 9);
const ridge = area("ridge", "伏魔山道", "1-5", 16, 8);
const mouth = area(
  "mouth",
  "伏魔洞口",
  "1-6",
  7,
  17,
  [6, 7].map((x) => ({ ...npc("落石" + x, x, 4, "洞门"), showWhen: "sword" })),
);
mouth.spawns.outside = p(7, 5);
link(garden, 2, trail, 26, 10, "sent");
link(trail, 1, garden, 5, 4);
link(trail, 3, grave, 5, 18);
link(grave, 1, trail, 18, 5);
link(trail, 2, bridge, 26, 9);
link(bridge, 1, trail, 5, 3);
link(bridge, 2, ridge, 16, 8);
link(ridge, 1, bridge, 5, 4);
link(ridge, 2, mouth, 7, 17);
link(mouth, 1, ridge, 5, 4);
const lamps = Array.from("一二三四五六七八", (n, i) => ({
  id: "lamp" + (i + 1),
  name: "灯洞" + n,
}));
const vault = area("vault", "伏魔洞", "3-1", 17, 28, [
  npc("伏魔剑", 16, 11),
  ...[16, 17].map((x) => ({
    ...npc("机关门" + x, x, 14, "机关门"),
    hideWhen: lamps.map((l) => l.id),
  })),
]);
vault.scriptedLanding = p(6, 21);
link(mouth, 2, vault, 17, 28);
link(vault, 1, mouth, 7, 4);
const rooms = lamps.map(({ id, name }, i) => {
  const [x, y] = [
    [4, 12],
    [4, 4],
    [19, 21],
    [4, 3],
  ][i % 4];
  const [a, b] = [
    [12, 6],
    [17, 5],
    [11, 13],
    [5, 8],
    [8, 3],
    [17, 5],
    [11, 13],
    [7, 8],
  ][i];
  const room = area(id, name, ("3-" + (2 + (i % 4))) as MapId, x, y, [
    npc("灯兽", a, b, id),
  ]);
  link(vault, 2 + i, room, x, y);
  link(
    room,
    i < 4 ? 1 : 2,
    vault,
    i < 4 ? 25 : i === 5 ? 6 : 8,
    i === 5 ? 21 : 21 + (i % 4),
  );
  if (i % 4 === 2) link(room, 3, room, i === 2 ? 9 : 11, 3);
  if (i % 4 === 3)
    room.objects.push(npc("挡路石", i === 3 ? 8 : 4, 5, "机关门"));
  return room;
});
const pass = area("pass", "步云桥", "1-8", 4, 4);
link(court, 1, pass, 4, 4, "given");
link(pass, 2, court, 22, 42);
pass.triggers = [4, 5].map((x) => ({
  id: "end" + x,
  x,
  y: 47,
  eventId: "final",
  unlessFlag: "complete",
}));
// The two bridge lanes end on the chapter-one save tile. Keep it walkable.
for (const x of [4, 5])
  pass.objects.push({
    ...npc("下山石阶" + x, x, 48, "descent"),
    presentation: "hidden",
    showWhen: "complete",
  });
const road = area("plain", "山下原野", "1-21", 5, 3);
const village = area("wangyou", "忘忧村", "1-23", 5, 8);
const manor = area("murong", "村长家", "1-24", 12, 4, [
  npc("慕容玄", 12, 8, "commission"),
]);
const mountain = new Map<string, SceneDef>();
const starts: Record<number, [number, number]> = {
  9: [12, 4],
  10: [5, 4],
  11: [4, 4],
  12: [14, 8],
  13: [8, 5],
  14: [5, 8],
  15: [8, 4],
  16: [8, 4],
  17: [8, 11],
  18: [5, 7],
  19: [12, 7],
  20: [11, 4],
  25: [5, 8],
};
for (const [id, [map, name]] of Object.entries(platforms)) {
  const key = ("1-" + map) as MapId;

  mountain.set(id, area(id, name, key, ...starts[map]));
}
const cliff = (id: string) => mountain.get(id)!;
link(cliff("summit"), 2, pass, 4, 46);
// Each pair records the exit number and the arrival point on that side.
function pair(
  a: SceneDef,
  ae: number,
  ax: number,
  ay: number,
  b: SceneDef,
  be: number,
  bx: number,
  by: number,
  requires?: string,
) {
  link(a, ae, b, bx, by, requires);
  link(b, be, a, ax, ay);
}
const upper: Record<string, [number, number, number]> = {
  "1-9": [1, 12, 20],
  "1-11": [2, 4, 36],
  "1-13": [2, 8, 9],
  "1-15": [2, 8, 12],
  "1-17": [1, 8, 11],
};
const lower: Record<string, [number, number]> = {
  "1-11": [4, 4],
  "1-13": [8, 5],
  "1-15": [8, 4],
  "1-16": [8, 4],
  "1-20": [11, 4],
};
for (const line of down) {
  const ids = line.split(" ");
  ids.slice(1).forEach((id, i) => {
    const a = cliff(ids[i]),
      b = cliff(id);

    pair(a, ...upper[a.mapId], b, 1, ...lower[b.mapId]);
  });
}
const west: Record<string, [number, number, number]> = {
  "1-12": [1, 14, 8],
  "1-10": [1, 34, 4],
  "1-14": [2, 12, 8],
  "1-15": [3, 12, 8],
  "1-19": [1, 12, 7],
};
const right: Record<string, [number, number, number]> = {
  "1-9": [3, 5, 10],
  "1-10": [2, 5, 4],
  "1-14": [1, 5, 8],
  "1-15": [4, 5, 8],
  "1-18": [1, 5, 7],
};
for (const line of east) {
  const ids = line.split(" ");
  ids.slice(1).forEach((id, i) => {
    const a = cliff(ids[i]),
      b = cliff(id);

    pair(a, ...west[a.mapId], b, ...right[b.mapId]);
  });
}
pair(cliff("foothill"), 2, 26, 10, cliff("slope"), 2, 5, 8);
const bend = area("bend", "北弯道", "1-27", 5, 3);
const lane = area("lane", "北原野", "1-22", 4, 4);
const turn = area("turn", "西弯道", "1-28", 4, 4);
pair(cliff("slope"), 1, 25, 8, road, 1, 5, 3);
pair(road, 2, 26, 3, bend, 1, 5, 3);
pair(bend, 2, 10, 12, lane, 2, 4, 4);
pair(lane, 1, 4, 28, turn, 2, 4, 4);
const westRoad = area("outskirts", "原野阡", "1-21", 26, 3);
pair(turn, 1, 7, 12, westRoad, 1, 5, 3);
pair(westRoad, 2, 26, 3, village, 1, 5, 8);
// Keep the existing outskirts id for first-stage saves.
westRoad.objects.push({
  ...npc("翻倒的药篓", 21, 2, "patrol"),
  presentation: "note",
  showWhen: "F202",
});
const eastRoad = area("eastRoad", "村东原野", "1-21", 5, 3);
const eastBend = area("eastBend", "东弯道", "1-27", 5, 3);
const eastLane = area("eastLane", "东原野", "1-22", 4, 4);
const eastTurn = area("eastTurn", "南弯道", "1-28", 4, 4);
const approach = area("approach", "城外原野", "1-21", 5, 3);
pair(village, 2, 22, 10, eastRoad, 1, 5, 3);
pair(eastRoad, 2, 26, 3, eastBend, 1, 5, 3);
pair(eastBend, 2, 10, 12, eastLane, 2, 4, 4);
pair(eastLane, 1, 4, 28, eastTurn, 2, 4, 4);
pair(eastTurn, 1, 7, 12, approach, 1, 5, 3);
const south = area("south", "原野陌 · 北", "1-22", 4, 4);
const ford = area("ford", "原野陌 · 南", "1-22", 4, 4);
const fork = area("fork", "转折路口", "1-30", 12, 4);
const retreat = area("foolRetreat", "愚人居", "1-31", 14, 7);
const graves = area("wangyouGraves", "忘忧坟场", "1-32", 5, 7);
const forest = area("miasma", "毒瘴林入口", "1-33", 5, 4);
pair(village, 3, 5, 26, south, 2, 4, 4, "F202");
pair(south, 1, 4, 28, ford, 2, 4, 4);
pair(ford, 1, 4, 28, fork, 2, 12, 4);
// This fork scene represents GUT 2-50 with route F101 active.
pair(fork, 1, 4, 10, retreat, 1, 14, 7);
pair(fork, 3, 20, 10, graves, 1, 5, 7);
for (const exit of fork.exits)
  if (exit.to === retreat.sceneId) exit.unlessFlag = "F254";
pair(fork, 4, 12, 17, forest, 1, 5, 4);
for (const y of [16, 17])
  forest.triggers.push({ id: "fog" + y, x: 19, y, eventId: "fog" });
const interiors = new Set<string>();
function room(
  parent: SceneDef,
  door: number,
  x: number,
  y: number,
  id: string,
  name: string,
  map: MapId,
  sx: number,
  sy: number,
  person: string,
  px: number,
  py: number,
  requires?: string,
) {
  const host: SceneDef["objects"][number] = npc(person, px, py, id);
  // GUT 3-2 and 3-3 E42 use both service tiles for the same shopkeeper.
  if (id === "smith") host.interactionPoints = [p(11, 9), p(11, 10)];
  if (id === "market") host.interactionPoints = [p(11, 9), p(12, 9)];
  const room = area(id, name, map, sx, sy, [host]);
  interiors.add(id);
  pair(parent, door, x, y, room, 1, sx, sy, requires);
}
room(village, 6, 17, 15, "smith", "武器店", "2-17", 8, 12, "铁匠", 11, 9);
room(village, 7, 6, 10, "market", "杂货店", "2-16", 9, 4, "杂货掌柜", 11, 9);
room(village, 8, 20, 7, "dong", "东东家", "2-11", 12, 16, "东东", 15, 5);
room(village, 9, 21, 15, "meng", "老孟家", "2-11", 12, 16, "老孟", 15, 5);
room(village, 10, 21, 19, "mad", "疯子家", "2-13", 16, 4, "白发老人", 15, 5);
room(village, 11, 6, 14, "xia", "阿霞家", "2-12", 15, 4, "阿霞", 15, 5);
room(
  village,
  12,
  10,
  8,
  "cai",
  "蔡婆家",
  "2-10",
  12,
  18,
  "蔡婆",
  15,
  5,
  "F206",
);
room(manor, 3, 5, 6, "stove", "慕容厨房", "2-14", 9, 7, "厨娘", 11, 5);
room(manor, 2, 7, 14, "bedroom", "慕容主房", "2-15", 11, 20, "管家", 15, 10);
const bedroom = scenes.find((s) => s.sceneId === "bedroom")!;
bedroom.objects.push({
  ...npc("慕容小梅", 12, 8, "meetMei"),
  hideWhen: ["F202"],
});
room(forest, 3, 13, 6, "hunter", "猎人居", "2-11", 12, 16, "猎户", 12, 11);
const fields = [
  road,
  lane,
  westRoad,
  eastRoad,
  eastLane,
  approach,
  south,
  ford,
];
for (const s of fields)
  s.encounter = { chance: 0.05, events: ["wild.plain.R06"], rollOnAttempt: true };
const returnPassPool = "returnPassPool";
const passEncounter: SceneDef["encounter"] = {
  chance: 0.05,
  events: ["wild.pass.R05"],
  rollOnAttempt: true,
  requiresAny: [returnPassPool],
};
pass.encounter = passEncounter;
for (const exit of pass.exits)
  if (exit.to === "court") exit.setFlag = { flag: returnPassPool, value: false };
for (const scene of mountain.values()) {
  if (scene.sceneId !== "foothill" && scene.sceneId !== "slope")
    scene.encounter = passEncounter;
  for (const exit of scene.exits) {
    if (exit.to === "foothill")
      exit.setFlag = { flag: returnPassPool, value: false };
    if (scene.sceneId === "foothill" && exit.to === "15.122")
      exit.eventId = "returnToMountain";
  }
}

pair(village, 4, 16, 26, manor, 1, 12, 4);
const cityBend = area("cityBend", "城南弯道", "1-26", 5, 12);
const cityRoad = area("cityRoad", "石梦城外", "1-22", 4, 28);
pair(approach, 2, 26, 3, cityBend, 1, 5, 12);
pair(cityBend, 2, 10, 4, cityRoad, 1, 4, 28);
for (const x of [4, 5])
  cityRoad.triggers.push({ id: "city" + x, x, y: 3, eventId: "city" });
const say = (speaker: string, text: string, next = "end"): EventNode => ({
  op: "say",
  speaker,
  text,
  next,
});
const flag = (key: string, next: string): EventNode => ({
  op: "flag",
  key,
  value: true,
  next,
});
const branch = (key: string, yes: string, no: string): EventNode => ({
  op: "branch",
  test: { flag: key, equals: true },
  yes,
  no,
});
const transfer = (
  sceneId: string,
  spawn = "entry",
  next = "end",
): EventNode => ({ op: "transfer", sceneId, spawn, next });
const fight = (battleId: string): EventNode => ({
  op: "battle",
  battleId,
  restBefore: true,
  win: "won",
  lose: "lost",
  flee: "retreat",
});
const event = (eventId: string, nodes: EventDef["nodes"]): EventDef => ({
  eventId,
  start: "start",
  nodes: { ...nodes, end: { op: "end" } },
});
const hero = "柳清风",
  master = "无机子";
const memories = [
  "蝶翼上有一粒金粉，和灯芯上的一模一样。",
  "灯下刻着小字。『守灯者，守门也。』",
  "石壁里传来三下轻敲。我敲了两下，那边也回了两下。",
  "奇怪，火苗怎么朝着剑尖倒？",
  "灯油里漂着半枚符纸，落款是三清宫。",
  "火一亮，剑上的铁链就松了一扣。",
  "方才那声叹息，像极了师父。",
  "石座底下压着一张旧剑谱，最后一页被撕掉了。",
];
const retry = {
  lost: say(
    hero,
    "先回药房备些解封的定心符和玉蓝草。背包里的备用剑也能投掷，用完就没了。再战时会恢复体力。",
    "back",
  ),
  retreat: say(hero, "先退几步，整顿装备再来。", "back"),
};
// GUT 2-19 … 2-26. Identical floor plans can have different rewards.
const treasure: [number, number, string][] = [
  [1, 6, "100 钱"],
  [2, 6, "铁剑"],
  [2, 7, "平安符"],
  [2, 28, "铁剑"],
  [2, 29, "平安符"],
  [5, 17, "梅花镖"],
  [6, 6, "青蛇卵"],
  [6, 7, "召雷符"],
  [6, 28, "毒铁菱"],
  [6, 29, "平安符"],
];
const chests = treasure.map(([n, x, itemId], i) => {
  const id = "chest" + i;
  rooms[n - 1].objects.push({ ...npc("宝箱" + x, x, 5, id), hideWhen: [id] });
  return event(id, {
    start: branch(id, "end", "get"),
    get:
      itemId === "100 钱"
        ? { op: "money", delta: 100, next: "taken" }
        : { op: "item", itemId, delta: 1, next: "taken", failed: "full" },
    taken: flag(id, "end"),
    full: say("宝箱", "背包已满。"),
  });
});
const descentChests = pavilionChests.map(
  ({ scene, x, y, flag: key, item, showWhen, unlessFlag }) => {
    cliff(scene).objects.push({
      ...npc("宝箱", x, y, key),
      hideWhen: [key],
      showWhen,
      unlessFlag,
    });
    return event(key, {
      start: branch(key, "end", "get"),
      get: { op: "item", itemId: item, delta: 1, next: "taken", failed: "full" },
      taken: flag(key, "end"),
      full: say("宝箱", "背包已满。"),
    });
  },
);
const events = [
  ...chests,
  ...descentChests,
  event("F1021", {
    start: branch("F1021", "end", "get"),
    get: {
      op: "item",
      itemId: "钨龙剑",
      delta: 1,
      next: "taken",
      failed: "full",
    },
    taken: flag("F1021", "end"),
    full: say("草间剑匣", "背包已满。"),
  }),
  event("青蝶", {
    start: branch("awake", "again", "chase"),
    chase: say(
      hero,
      "慢些！你翅上怎么沾着金粉……坏了，三声晨钟，师父在无机阁等我！",
      "wake",
    ),
    wake: flag("awake", "route"),
    route: say(
      "百草地",
      "从东南方回三清宫，沿石阶往北去无机阁。若见草间有异，面向它按空格调查。",
    ),
    again: say(hero, "它一直在往后山飞。"),
  }),
  event("药商", { start: { op: "shop", shopId: "herbs", next: "end" } }),
  event(master, {
    start: branch("given", "farewell", "check"),
    check: branch("sword", "return", "first"),
    first: branch("sent", "guide", "recall"),
    recall: branch("metMaster", "ask", "meet"),
    meet: flag("metMaster", "call"),
    call: say(
      master,
      "清风，昨夜山下送来十七封求救信。你想下山，先去后山取回伏魔剑。",
      "ask",
    ),
    ask: {
      op: "choose",
      text: "师父递来一盏没有灯芯的铜灯。",
      options: [
        { id: "yes", label: "弟子领命", next: "accept" },
        { id: "no", label: "再准备一下", next: "wait" },
      ],
    },
    wait: say(master, "到药房找药商添些行装吧。"),
    accept: flag("sent", "guide"),
    guide: say(
      master,
      "先备好伤药，去百草地练出飞剑斩。往西穿竹林、过浮桥，沿山道入洞。点齐八灯，剑才会松动。",
    ),
    return: say(
      hero,
      "师父，剑拔出来时，整座山都在响。那洞里……还有人在敲门。",
      "take",
    ),
    take: {
      op: "item",
      itemId: "seal",
      delta: -1,
      next: "hand",
      failed: "missing",
    },
    missing: say(master, "先把剑带来。"),
    hand: flag("given", "reply"),
    reply: say(master, "剑交给我。你听见的事，不可向旁人提起。", "farewell"),
    farewell: say(master, "从三清宫南门下山。忘忧村的人，等不起了。"),
  }),
  event("游人", {
    start: say("游人", "山门向南，百草地在西北角。无机阁就在长阶尽头。"),
  }),
  event("弟子", { start: say("三清弟子", "师父在殿前等你。") }),
  event("机关门", { start: say("石刻", "灯火未齐，石门不启。") }),
  event("洞门", {
    start: say(hero, "山门已经封死了。"),
  }),
  ...lamps.map(({ id }, i) =>
    event(id, {
      start: branch(id, "memory", "fight"),
      fight: fight(id),
      won: flag(id, "memory"),
      memory: say(hero, memories[i]),
      ...retry,
      back: transfer(id),
    }),
  ),
  event("伏魔剑", {
    start: branch("sword", "empty", "gate0"),
    empty: say(hero, "剑座空了。"),
    ...Object.fromEntries(
      lamps.map(({ id }, i) => [
        "gate" + i,
        branch(id, i === 7 ? "warn" : "gate" + (i + 1), "locked"),
      ]),
    ),
    locked: say("剑座", "尚有灯火未燃。四周有八间灯洞，点亮后再来。"),
    warn: say(
      "护剑神",
      "我在这里守了三百年。你师父没告诉你，这剑是门闩么？",
      "fight",
    ),
    fight: fight("guardian"),
    ...retry,
    back: transfer("vault"),
    won: { op: "item", itemId: "seal", delta: 1, next: "mark", failed: "mark" },
    mark: flag("sword", "pull"),
    pull: say(hero, "拿到无机乾坤剑了！剑柄在发烫……青蝶，快飞出去！", "fall"),
    fall: transfer("mouth", "outside", "rock"),
    rock: say(
      "伏魔洞口",
      "乱石滚落，封死了洞口。数十道黑影越过山脊，朝村庄散去。",
      "home",
    ),
    home: say(hero, "那十七封信，究竟是什么时候写的？得回无机阁问清楚。"),
  }),
  ...["smith", "market"].map((shopId) =>
    event(shopId, { start: { op: "shop", shopId, next: "end" } }),
  ),
  event("dong", {
    start: branch("F216", "safe", "heard"),
    heard: branch("F205", "again", "first"),
    first: say(
      "东东",
      "蔡婆婆家的窗纸破了，灯也没点。村西的阿霞姐姐昨天去敲过门，你去问问她。",
      "note",
    ),
    note: flag("F205", "end"),
    again: say("东东", "妖怪闹得人心惶惶，天一黑大家就关门了。"),
    safe: say("东东", "妖怪除掉了，村里也松快了。晚上总算能出门走走。"),
  }),
  event("xia", {
    start: branch("F206", "work", "heard"),
    heard: branch("F205", "news", "work"),
    work: say("阿霞", "做文书的琐事真不少，我手头还有几摞账要理。"),
    news: say(
      "阿霞",
      "几天没见蔡婆婆的女儿小画家了。婆婆前几天去石梦城赶过集，城里那个李虎常在街上抢人，叫人不放心。你去村北问问婆婆。",
      "note",
    ),
    note: flag("F206", "end"),
  }),
  event("cai", {
    start: branch("F207", "again", "ask"),
    ask: say(
      "蔡婆",
      "小画家叫李虎的人掳去了。我就这么一个女儿，他家养着上百打手，哪有人敢去讨？",
      "offer",
    ),
    offer: say(hero, "婆婆先宽心。我到石梦城打听她的下落。", "choice"),
    choice: {
      op: "choose",
      text: "接下寻女委托？",
      options: [
        { id: "yes", label: "替您打听", next: "take" },
        { id: "no", label: "容我想想", next: "end" },
      ],
    },
    take: flag("F207", "clue"),
    clue: say("蔡婆", "她背着一只竹画筒。请从石梦城李家查起。拜托道长了。"),
    again: say("蔡婆", "小女的事，就拜托道长了。"),
  }),
  event("meng", {
    start: branch("F201", "again", "miss"),
    miss: say("老孟", "阿军是我的心上人，已经好久没回村了。我想托你给他捎封信。", "choice"),
    choice: {
      op: "choose",
      text: "收下老孟托付的信？",
      options: [
        { id: "yes", label: "收下信件", next: "letter" },
        { id: "no", label: "暂不接信", next: "end" },
      ],
    },
    letter: {
      op: "item",
      itemId: "老孟情书",
      delta: 1,
      next: "where",
      failed: "end",
    },
    where: say(hero, "到哪里能找到阿军？", "answer"),
    answer: say("老孟", "他现在住在建业城。到那儿时，请把信交给他。", "take"),
    take: flag("F201", "again"),
    again: say("老孟", "也不知阿军什么时候才会回来。"),
  }),
  event("mad", {
    start: say(
      "白发老人",
      "他们管我叫疯子。我看呀，村里数我模样最俊。走村西南去毒林，去石梦城可得绕村东。",
    ),
  }),
  event("stove", {
    start: say("厨娘", "锅里还有热粥，吃饱了再赶路。", "eat"),
    eat: { op: "rest", party: true, next: "end" },
  }),
  event("meetMei", {
    start: say(
      "慕容小梅",
      "听说你从三清山来？快去院子找我爹，他一夜没睡，还在等回信。",
    ),
  }),
  event("bedroom", {
    start: say(
      "管家",
      "少主要出门时，总把药篓系上红绳。看见红绳，便知道她走过哪条路了。",
    ),
  }),
  event("fog", {
    start: branch("F204", "blocked", "seen"),
    seen: branch("F203", "revisit", "wind"),
    wind: say(hero, "停！风往外吹，雾却贴着脚往林子里钻。", "cord"),
    cord: say(
      "慕容小梅",
      "树枝上挂着半截红绳，是我给送信的孩子系的！再往里走，怕是连退路也看不清。",
      "mark",
    ),
    mark: flag("F203", "ask"),
    ask: say(hero, "先退出来。北边有间猎屋，去问问主人。"),
    revisit: say(hero, "瘴气太重，还是先去北边的猎人居问问。"),
    blocked: say("慕容小梅", "两套芦藤甲都没备齐，不能进林。先找鲁斧。"),
  }),
  event("hunter", {
    start: branch("F204", "wait", "party"),
    party: branch("F202", "seen", "wait"),
    seen: branch("F203", "tell", "wait"),
    wait: say("猎户", "我们家几代都在这儿打猎，这一带的山路我熟得很。"),
    tell: say(hero, "我刚到了林口，瘴气挡住了路。请问怎么才能进去？", "armor"),
    armor: say("猎户", "得穿鲁公传下来的芦藤甲才能避毒。如今甲传到了他后人鲁斧手里，鲁斧就住在石梦城。", "reply"),
    reply: say(
      "慕容小梅",
      "柳大哥，咱们回村走东口，向鲁斧打听雌雄两件甲。两个人都得有甲才好进林。",
      "mark",
    ),
    mark: flag("F204", "end"),
  }),
  event("city", {
    start: branch("villageDone", "beyond", "clue"),
    beyond: say(hero, "过了这道城门，就去打听鲁斧的住处。"),
    clue: branch("F204", "finish", "wait"),
    wait: say(hero, "村南的线索还没查清，先回忘忧村。"),
    finish: flag("villageDone", "endnote"),
    endnote: say(
      "第二章完",
      "暮色里，石梦城的灯一盏接一盏亮起。小梅收好那截红绳，抬头望向城门。",
    ),
  }),
  event("returnToMountain", {
    start: branch("F254", "enable", "support"),
    support: branch("F216", "urgent", "report"),
    urgent: say(hero, "去支援师叔要紧。"),
    report: branch("F215", "uphill", "sword"),
    // The desktop save records the completed F19 sword event as “sword”.
    sword: branch("sword", "unfinished", "enable"),
    unfinished: say(hero, "还没完成师父交代的事，怎么可以回去呢！"),
    enable: flag(returnPassPool, "uphill"),
    uphill: transfer("15.122", "foothill_1"),
  }),
  ...["wild.pass.R05", "wild.plain.R06"].map((battleId) =>
    event(battleId, {
      start: { op: "battle", battleId, win: "end", flee: "end", lose: "lost" },
      lost: say(hero, "先撤到安全的地方，包扎好伤口再走。", "recover"),
      recover: { op: "rest", party: true, next: "clearPassPool" },
      clearPassPool: { op: "flag", key: returnPassPool, value: false, next: "retreat" },
      retreat: branch("F202", "home", "shelter"),
      home: transfer("wangyou"),
      shelter: transfer("slope"),
    }),
  ),
  event("descent", {
    start: branch("descended", "go", "intro"),
    intro: say(
      "第二章 · 忘忧村",
      "越过步云桥，摩天顶的石碑上刻着一行小字：循南桥下山，向东入原野。",
      "mark",
    ),
    mark: flag("descended", "go"),
    go: transfer("summit"),
  }),
  event("commission", {
    start: branch("F202", "again", "letter"),
    letter: say(hero, "慕容村长，这封求救信，是您写的么？", "ask"),
    ask: say(
      "慕容玄",
      "是我的印。前日有个半人半蛇的妖怪从村南毒瘴林出来，逼我们交出一个孩子。村里已经死了四个人。",
      "missing",
    ),
    missing: say(
      "慕容玄",
      "昨夜送信的孩子也没回来。少侠，能替我走一趟村南，寻人除妖吗？",
      "choice",
    ),
    choice: {
      op: "choose",
      text: "接下寻人委托？",
      options: [
        { id: "yes", label: "这就动身", next: "doctor" },
        { id: "no", label: "稍后再来", next: "end" },
      ],
    },
    doctor: say("慕容玄", "小女自幼习医，路上若有伤病，她也能帮你照应。", "mei"),
    mei: say(
      "慕容小梅",
      "爹，我在村西见过他的药篓，篓边有两行脚印。柳大哥，我带你去！",
      "join",
    ),
    join: { op: "join", actorId: "mei", next: "mark" },
    mark: flag("F202", "joined"),
    joined: say(
      "慕容小梅",
      "去毒瘴林走村西南口。若想先查药篓，就从西口出去，往路北看。",
      "notice",
    ),
    notice: say(
      "同行",
      "慕容小梅加入队伍 · 四级。战斗时可分别下令，也可选合击一起出招。",
    ),
    again: say("慕容玄", "道长、小梅，出门都要当心。先喝碗药汤再走。", "recover"),
    recover: { op: "rest", party: true, restoreMp: true, next: "rested" },
    rested: say("药汤", "全队生命和真气已回满。"),
  }),
  event("patrol", {
    start: branch("basketChecked", "found", "mark"),
    mark: flag("basketChecked", "found"),
    found: say(
      "慕容小梅",
      "这截绑药的红绳还沾着湿泥。脚印绕过村口，往南边去了。",
    ),
  }),
  event("final", {
    start: branch("complete", "endnote", "letter"),
    letter: say(hero, "青蝶？你脚上绑着一封信……是忘忧村的印！", "date"),
    date: say(
      "求救信",
      "『今日午时，黑风自山顶而来。』墨迹还湿着。晨钟时，师父看的又是谁的信？",
      "mark",
    ),
    mark: flag("complete", "endnote"),
    endnote: say("第一章完", "清风将信收入怀中，踏上通往忘忧村的石阶。"),
  }),
];
// GUT 2-2 to 2-12. The two original F1008 rewards must remain independent.
export const caches: [string, number, number, string | number, string][] = [
  ["hall", 4, 2, "七步蛇毒", "F1001"],
  ["hall", 10, 2, "勾魂散", "F1002"],
  ["hall", 16, 3, "六毒蚀脏粉", "F1003"],
  ["alchemy", 4, 2, "无忧仙丹", "F1004"],
  ["alchemy", 12, 2, "无忧仙丹", "F1005"],
  ["master", 15, 3, "降魔符", "F1006"],
  ["master", 4, 12, "定心符", "F1008"],
  ["master", 7, 12, "回神丹", "F1007"],
  ["west", 7, 2, "天山盐", "F1013"],
  ["west", 14, 3, 50, "F1014"],
  ["senior", 7, 3, "白衣", "F1008.robe"],
  ["senior", 7, 12, 150, "F1009"],
  ["east", 4, 13, 80, "F1016"],
  ["east", 14, 13, "金鍪", "F1015"],
  ["home", 8, 3, "发带", "F1010"],
  ["home", 11, 6, "草鞋", "F1011"],
  ["home", 5, 12, 200, "F1012"],
  ["kitchen", 6, 3, "茶叶蛋", "F1019"],
  ["kitchen", 6, 6, "玉蓝草", "F1017"],
  ["kitchen", 15, 14, "天山盐", "F1018"],
  ["garden", 17, 2, "金鍪", "F1020"],
  ["garden", 7, 9, "珠仙草", "F1121"],
];
export const villageCaches: typeof caches = [
  ["foothill", 6, 4, "七杳草根", "F1032"],
  ["foothill", 4, 8, "玉蓝草", "F1033"],
  ["slope", 6, 2, "青仙果", "F1034"],
  ["slope", 26, 4, "霸王花", "F1035"],
  ["wangyou", 6, 2, "飓行草", "F1036"],
  ["wangyou", 4, 11, "茶叶蛋", "F1037"],
  ["wangyou", 23, 26, "定心符", "F1038"],
  ["smith", 5, 5, "袖里剑", "F1043"],
  ["dong", 4, 11, "披风", "F1040"],
  ["xia", 13, 12, "香袋", "F1039"],
  ["cai", 15, 3, "战狂石", "F1041"],
  ["bedroom", 4, 21, "丝衣", "F1042"],
  ["foolRetreat", 15, 10, "罗汉笑", "F1044"],
  ["miasma", 11, 4, "烤鹿肉", "F1045"],
];
const cacheEvents = [...caches, ...villageCaches].map(
  ([scene, x, y, reward, key]) => {
    scenes
      .find((s) => s.sceneId === scene)!
      .objects.push({
        id: key,
        x,
        y,
        interact: key,
        // The village wall lies between this cache and the nearest walkable cell.
        ...(key === "F1036" ? { interactionPoints: [p(6, 3)] } : {}),
        solid: false,
        presentation: "hidden",
        hideWhen: [key],
      });
    return event(key, {
      start: branch(key, "end", "get"),
      get:
        typeof reward === "number"
          ? { op: "money", delta: reward, next: "taken" }
          : {
              op: "item",
              itemId: reward,
              delta: 1,
              next: "taken",
              failed: "full",
            },
      taken: flag(key, "end"),
      ...(typeof reward === "string"
        ? { full: say(hero, "背包已满，稍后再来。") }
        : {}),
    });
  },
);
const home = scenes.find((s) => s.sceneId === "home")!;
for (const x of [5, 6])
  home.objects.push({
    id: "床铺" + x,
    x,
    y: 4,
    interact: "home.rest",
    solid: false,
    presentation: "hidden",
    hideWhen: ["F252"],
  });
// V1 is binary for chapter one. A flag keeps existing pc.2 variable dictionaries valid.
const rest = event("home.rest", {
  start: branch("F252", "end", "check"),
  check: branch("V1", "again", "sleep"),
  sleep: { op: "rest", next: "mark" },
  mark: flag("V1", "awake"),
  awake: say(hero, "休息片刻，体力恢复。"),
  again: say(hero, "休息过了，精神不错，该出去了。"),
});
const extras = addChapterExtras(scenes);
export const chapter: ContentPack = {
  schemaVersion: 1,
  combatRules: "mountain",
  contentVersion: "mountain.pc.2",
  rulesVersion: "party.1",
  entry: {
    sceneId: "garden",
    party: ["qing"],
    money: 500,
    bag: { tea: 3 },
  },
  assets: {},
  variables: {},
  flags: [
    "F1021",
    "F252",
    "F254",
    "F260",
    "V1",
    ...cacheEvents.map((e) => e.eventId),
    ...extras.flags,
    ...chests.map((c) => c.eventId),
    ...descentChests.map((c) => c.eventId),
    "awake",
    "sent",
    "metMaster",
    "returnPool",

    ...lamps.map((l) => l.id),
    "sword",
    "given",
    "complete",
    "descended",
    "F201",
    "F203",
    "F204",
    "F205",
    "F206",
    "F207",
    "F215",
    "F216",
    returnPassPool,
    "backtrack",
    "villageDone",
    "F202",
    "basketChecked",
  ],
  maps: Object.values(originals).map((map) => furnishMap(map, scenes)),
  scenes,
  events: [...events, ...cacheEvents, rest, ...extras.events],
  actors: heroes.map((a) =>
    a.actorId === "qing"
      ? { ...a, initialGear: { weapon: "blade" } }
      : a.actorId === "mei"
        ? { ...a, initialGear: { weapon: "双手剑" } }
        : a,
  ),
  skills: [...spells, ...monsterSpells, ...highPassSpells],
  items: [
    ...villageGoods,
    {
      itemId: "双手剑",
      name: "双手剑",
      kind: "gear",
      slot: "weapon",
      bonus: { attack: 8, defense: 13 },
      allowedActors: ["mei"],
      stackLimit: 2,
    },
    {
      itemId: "钨龙剑",
      name: "钨龙剑",
      kind: "gear",
      slot: "weapon",
      bonus: { attack: 108, speed: 6 },
      allowedActors: ["qing"],
      stackLimit: 1,
    },
    {
      itemId: "铁剑",
      name: "铁剑",
      kind: "gear",
      slot: "weapon",
      bonus: { attack: 8 },
      allowedActors: ["qing"],
      stackLimit: 2,
    },
    {
      itemId: "平安符",
      name: "平安符",
      kind: "gear",
      slot: "accessory",
      bonus: { luck: 4 },
      allowedActors: ["qing", "mei", "zhi"],
      stackLimit: 3,
    },
    {
      itemId: "发带",
      name: "发带",
      kind: "gear",
      slot: "head",
      allowedActors: ["qing"],
      bonus: { defense: 1 },
      stackLimit: 1,
    },
    {
      itemId: "白衣",
      name: "白衣",
      kind: "gear",
      slot: "armor",
      allowedActors: ["qing"],
      wearerGender: "male",
      bonus: { defense: 3 },
      stackLimit: 1,
    },
    {
      itemId: "草鞋",
      name: "草鞋",
      kind: "gear",
      slot: "feet",
      allowedActors: ["qing"],
      bonus: { defense: 1 },
      stackLimit: 1,
    },
    ...supplies,
    { itemId: "seal", name: "无机乾坤剑", kind: "quest", stackLimit: 1 },
    {
      itemId: "blade",
      name: "木剑",
      kind: "gear",
      slot: "weapon",
      bonus: { attack: 2 },
      allowedActors: ["qing"],
      stackLimit: 1,
    },
    {
      itemId: "coat",
      name: "云纹袍",
      kind: "gear",
      slot: "armor",
      bonus: { defense: 8 },
      allowedActors: ["qing"],
      stackLimit: 1,
    },
    {
      itemId: "jade",
      name: "青玉佩",
      kind: "gear",
      slot: "accessory",
      bonus: { maxHp: 40 },
      allowedActors: ["qing"],
      stackLimit: 1,
    },
    {
      itemId: "tea",
      name: "金创药",
      kind: "consumable",
      useIn: "both",
      effects: [{ kind: "heal", amount: 100 }],
      stackLimit: 9,
    },
  ],
  shops: [
    ...villageShops,
    {
      shopId: "herbs",
      offers: [
        { itemId: "tea", buy: 60, sell: 20 },
        { itemId: "coat", buy: 400, sell: 150 },
        { itemId: "两面针", buy: 50, sell: 25 },
        { itemId: "青阴君", buy: 150, sell: 75 },
        { itemId: "玉蓝草", buy: 333, sell: 111 },
        { itemId: "青仙果", buy: 220, sell: 110 },
        { itemId: "回神丹", buy: 200, sell: 100 },
        { itemId: "菊花酒", buy: 4800, sell: 240 },
        { itemId: "魔王须", buy: 140, sell: 72 },
        { itemId: "清凉油", buy: 100, sell: 20 },
        { itemId: "定心符", buy: 120, sell: 60 },
        // 2-3 sells at 222. Do not offer the remote pawnshop's 444 at the same counter.
        { itemId: "灵芝草", buy: 222, sell: 111 },
        { itemId: "生龙活虎丹", buy: 750, sell: 375 },
        { itemId: "龟甲散", buy: 800, sell: 400 },
        { itemId: "飘飘香", buy: 900, sell: 450 },
        { itemId: "迷君杉", buy: 2200, sell: 1100 },
        { itemId: "七杳草根", buy: 800, sell: 400 },
        { itemId: "发带", sell: 20 },
        { itemId: "白衣", sell: 50 },
        { itemId: "草鞋", sell: 15 },
        { itemId: "天山盐", sell: 75 },
        { itemId: "降魔符", sell: 350 },
        { itemId: "七步蛇毒", sell: 900 },
        { itemId: "勾魂散", sell: 900 },
        { itemId: "六毒蚀脏粉", sell: 1500 },
        { itemId: "茶叶蛋", sell: 10 },
        { itemId: "金鍪", sell: 800 },
        { itemId: "无忧仙丹", sell: 1000 },
        { itemId: "珠仙草", sell: 1200 },
      ],
    },
  ],
  enemies: [...monsters, ...highPass],
  battles: [
    ...extras.battles,
    formation("wild.plain.R06", ["小蜜蜂", "风草堆"], true),
    {
      battleId: "wild.pass.R05",
      randomGroup: true,
      canFlee: true,
      enemies: highPass.map((e) => e.enemyId),
      reward: { xpEach: 0, money: 0, drops: [] },
    },
    ...lamps.map(({ id }) => formation(id, ["护灯兽"])),
    formation("guardian", ["护剑神", "护灯兽", "护灯兽"]),
  ],
};
const travel: Record<string, string> = {
  plain: "向东到北弯道",
  bend: "转向南 · 穿过北原野",
  lane: "向南走到西弯道",
  turn: "沿弯道向东进村",
  south: "向南穿过原野",
  ford: "向南到转折路口",
  fork: "从南口前往毒瘴林",
  foolRetreat: "向东返回转折路口",
  wangyouGraves: "向西返回转折路口",
  eastRoad: "向东进入东弯道",
  eastBend: "向南到东原野",
  eastLane: "向南到南弯道",
  eastTurn: "向东到城外原野",
  approach: "向东转入城南弯道",
  cityBend: "沿路向北到城外",
  cityRoad: "向北抵达石梦城",
};
export const inVillageChapter = (scene: string) =>
  !!platforms[scene] ||
  !!travel[scene] ||
  interiors.has(scene) ||
  ["outskirts", "wangyou", "murong", "miasma"].includes(scene);
export function objective(scene: string, flags: string[], position?: Point) {
  const has = (id: string) => flags.includes(id);
  if (has("complete")) {
    if (scene === "pass") return "桥南尽头面向下方 · 空格下山";
    if (has("villageDone") && inVillageChapter(scene))
      return "第二章完 · 石梦城寻鲁斧";
    if (routeHints[scene]) return routeHints[scene];
    if (travel[scene]) {
      if (has("F204") && ["south", "ford", "fork"].includes(scene))
        return "向北回村 · 从村东出发";
      if (
        !has("F204") &&
        [
          "eastRoad",
          "eastBend",
          "eastLane",
          "eastTurn",
          "approach",
          "cityBend",
          "cityRoad",
        ].includes(scene)
      )
        return "原路回村 · 先查村南失踪案";
      return travel[scene];
    }
    if (scene === "miasma")
      return has("F204")
        ? "西北出林 · 向北回村"
        : has("F203")
          ? "到北面猎人居询问"
          : "到东南林口查看瘴气";
    if (scene === "hunter")
      return has("F204")
        ? "回村向东 · 去石梦城找鲁斧"
        : has("F203")
          ? "向猎户打听避瘴方法"
          : "出屋向东南调查林口";
    if (scene === "outskirts")
      return !has("F202") || has("basketChecked") || has("F203")
        ? "向东进忘忧村"
        : "向东回村 · 可调查药篓";
    if (scene === "wangyou") {
      if (
        position &&
        position.y >= 19 &&
        [15, 16].includes(position.x) &&
        has("F202")
      )
        return has("F204")
          ? "向北过桥，右转往村东口"
          : "向北过桥，左转往西南口";
      if (position && position.x < 12 && position.y <= 10 && !has("F202"))
        return "沿街往东，转南过桥找村长";
      return has("F204")
        ? "东口出村 · 去石梦城找鲁斧"
        : has("F203")
          ? "西南出村 · 回林中找猎户"
          : !has("F202")
            ? "过南面木桥到村长家"
            : has("basketChecked")
              ? "西南出村 · 沿原野向南"
              : "西南去毒瘴林 · 村西可查药篓";
    }
    if (scene === "cai" && !has("F207")) return "往里走，向蔡婆询问";
    if (scene === "xia" && has("F205") && !has("F206"))
      return "向阿霞打听蔡婆的近况";
    if (scene === "murong")
      return has("F202") ? "向北出门 · 回忘忧村" : "向慕容玄出示求救信";
    if (interiors.has(scene))
      return scene === "stove" || scene === "bedroom"
        ? "返回村长家"
        : "出门返回忘忧村";
    return "经三清宫南门前往步云桥";
  }
  if (has("given"))
    return scene === "pass" ? "沿桥向南走到尽头" : "从三清宫南门下山";
  if (has("sword")) {
    const back: Record<string, string> = {
      vault: "剑已出鞘 · 速离伏魔洞",
      mouth: "洞口已封 · 向南回伏魔山道",
      ridge: "向东回后山浮桥",
      bridge: "向东过桥 · 返回竹林山道",
      trail: "向东返回百草地",
      grave: "向南返回竹林山道",
      garden: "从东南回三清宫交剑",
      court: "沿长阶向北 · 回无机阁交剑",
      hall: "向无机子交剑",
    };
    return back[scene] ?? "返回三清宫 · 去无机阁交剑";
  }
  if (!has("awake")) return "点击青蝶，或面向它交谈";
  if (!has("sent"))
    return scene === "garden"
      ? "从东南回三清宫"
      : scene === "court"
        ? "沿长阶向北 · 拜见无机子"
        : "拜见无机阁的无机子";
  const count = lamps.filter((l) => has(l.id)).length;
  if (
    scene === "vault" &&
    !count &&
    !has("F1021") &&
    !has("chest1") &&
    !has("chest2")
  )
    return "点亮八灯 · 灯洞二有铁剑，可投掷备用剑";
  if (scene === "vault")
    return count === 8
      ? "八灯已亮 · 到中央剑台拔剑"
      : "点亮八座灯洞 · " + count + "/8";
  if (has(scene) && ["lamp3", "lamp7"].includes(scene))
    return "灯已亮 · 经传送点前往楼梯";
  if (has(scene)) return "灯已亮 · 找楼梯返回伏魔洞";
  if (rooms.some((r) => r.sceneId === scene)) return "挑战灯兽 · 战前自动补满";
  return (
    (
      {
        mouth: "从北侧进洞",
        ridge: "向西北走到伏魔洞口",
        bridge: "过浮桥，去伏魔山道",
        trail: "沿西北山路去后山浮桥",
        grave: "返回竹林山道",
        hall: "回三清宫，往西北去百草地",
        court: "从西北角前往百草地",
        garden: has("F1021")
          ? "向西到竹林山道"
          : "向西到竹林山道 · 留意山口北侧的草丛",
        shop: "备好玉蓝草和定心符，再回三清宫",
      } as Record<string, string>
    )[scene] ?? "返回三清宫"
  );
}
