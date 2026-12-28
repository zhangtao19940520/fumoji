import { pools, formation } from "./mountainCombat";
import type { BattleDef, EventDef, EventNode, SceneDef } from "./types";

export const sideStories = [
  {
    id: "bridgeLog",
    name: "桥灯的借条",
    giver: "司灯阿榆",
    offer:
      "昨夜有人借走了两截灯绳，一截去竹林，一截去浮桥。每截绳上都系了一张纸条。帮我把两处借用记号抄回来，我好知道这盏灯该挂在哪边。",
    waiting:
      "竹林找刻有两道缺口的短桩，浮桥找桥头的系绳处。两处都看过再来找我。",
    finish: "原来他们把灯移到背风的一边了。我这就去添油。这份工钱请你收下。",
    goals: [
      { flag: "bambooNote", hint: "查竹林山道入口附近的短桩" },
      { flag: "bridgeNote", hint: "查后山浮桥入口附近的系绳处" },
    ],
    money: 120,
  },
  {
    id: "echoLog",
    name: "八灯回声簿",
    giver: "抄录弟子闻墨",
    offer:
      "洞里七号灯旁的石缝会传回两声，一号灯旁的却只回一声。我没能听清第四盏，拿这本簿子去记吧。先去一号、四号、七号灯附近看看，听见什么就记什么。",
    waiting: "只记一、四、七号洞里的记号。听不到回声也记下来。",
    finish: "一声、无声、两声。好，我会把「无声」也记上。多谢你跑了这一趟。",
    goals: [
      { flag: "echoOne", hint: "查灯洞一入口附近的刻砖" },
      { flag: "echoFour", hint: "查灯洞四入口附近的试音板" },
      { flag: "echoSeven", hint: "查灯洞七入口附近的双孔石" },
    ],
    money: 180,
  },
  {
    id: "patrol",
    name: "试走巡山路",
    giver: "巡山人岑禾",
    offer:
      "我在核查竹林和山道两段险路。沿途常有异兽出没，遇到时替我记一笔。竹林和山道各巡清一处，回来交差。",
    waiting: "竹林和伏魔山道各要打退一次异兽。伤了就先回宫，撤退仍可再试。",
    finish: "两段路都可以走了。你交回巡山牌后，沿途异兽就由我来巡看。",
    goals: [
      { flag: "cleared.trail", hint: "在竹林山道走动并赢下一次遭遇" },
      { flag: "cleared.ridge", hint: "在伏魔山道走动并赢下一次遭遇" },
    ],
    money: 160,
  },
] as const;

const say = (speaker: string, text: string, next = "end"): EventNode => ({
  op: "say",
  speaker,
  text,
  next,
});
const mark = (key: string, next: string, value = true): EventNode => ({
  op: "flag",
  key,
  value,
  next,
});
const check = (key: string, yes: string, no: string): EventNode => ({
  op: "branch",
  test: { flag: key, equals: true },
  yes,
  no,
});
const enrolled = (id: string) => id + ".active";
const completed = (id: string) => id + ".done";

export function sideJournal(flags: string[], scene?: string) {
  const active = [];
  const done = [];
  for (const { id, name, goals, giver } of sideStories) {
    if (flags.includes(completed(id))) {
      done.push({ id, name });
    } else if (flags.includes(enrolled(id))) {
      const remaining = goals.filter(({ flag }) => !flags.includes(flag));
      active.push({
        id,
        name,
        ready: remaining.length === 0,
        progress: goals.length - remaining.length,
        total: goals.length,
        hint: remaining[0]?.hint ?? "回去找" + giver + "交差",
      });
    }
  }
  for (const [id, name, hint] of [
    ["F201", "老孟托信", "到建业城交给阿军"],
    ["F207", "蔡婆寻女", "到石梦城打听李家下落"],
  ]) {
    if (flags.includes(id))
      active.push({ id, name, hint, ready: false, progress: 0, total: 1 });
  }
  if (
    !flags.includes("F207") &&
    (flags.includes("F205") || flags.includes("F206"))
  ) {
    const visit = flags.includes("F206");
    active.push({
      id: visit ? "F206" : "F205",
      name: "蔡婆寻女",
      hint: visit
        ? scene === "cai"
          ? "询问女儿失踪的经过"
          : "到村北蔡婆家敲门"
        : scene === "xia"
          ? "跟阿霞交谈"
          : "到村西阿霞家打听",
      ready: false,
      progress: visit ? 1 : 0,
      total: 2,
    });
  }
  active.sort((a, b) => Number(b.ready) - Number(a.ready));
  return { active, done };
}
function quest(story: (typeof sideStories)[number]): EventDef["nodes"] {
  const { id, giver, goals, money } = story;
  return {
    start: check(completed(id), "done", "active"),
    active: check(enrolled(id), "goal0", "offer"),
    offer: say(giver, story.offer, "ask"),
    ask: {
      op: "choose",
      text: "接下「" + story.name + "」？",
      options: [
        { id: "yes", label: "接下差事", next: "accept" },
        { id: "no", label: "稍后再来", next: "end" },
      ],
    },
    accept: mark(enrolled(id), "waiting"),
    ...Object.fromEntries(
      goals.map(({ flag }, i) => [
        "goal" + i,
        check(
          flag,
          i + 1 === goals.length ? "finish" : "goal" + (i + 1),
          "waiting",
        ),
      ]),
    ),
    waiting: say(giver, story.waiting, id === "patrol" ? "pause" : "end"),
    ...(id === "patrol"
      ? ({
          pause: {
            op: "choose",
            text: "继续巡山吗？",
            options: [
              { id: "yes", label: "继续巡山", next: "end" },
              { id: "no", label: "暂停巡山", next: "stop" },
            ],
          },
          stop: mark(enrolled(id), "end", false),
        } satisfies EventDef["nodes"])
      : {}),
    finish: say(giver, story.finish, "pay"),
    pay: { op: "money", delta: money, next: "close" },
    close: mark(enrolled(id), "complete", false),
    complete: mark(completed(id), "reward"),
    reward: say(story.name, "获得 " + money + " 铜钱。"),
    done: say(giver, "差事已经结清。多谢。"),
  };
}

type Local = [
  scene: string,
  x: number,
  y: number,
  name: string,
  text: string,
  kind?: "note",
];
const locals: Local[] = [
  [
    "outskirts",
    10,
    2,
    "里程碑",
    "东行入忘忧村，向西返山要提防山口的幻妖。",
    "note",
  ],
  ["wangyou", 14, 19, "木路牌", "往南过木桥，便是村长家。", "note"],
  [
    "murong",
    10,
    8,
    "药方",
    "纸角沾着泥水，最后一味药的名字已模糊不清。",
    "note",
  ],
  [
    "garden",
    16,
    3,
    "采露人槐安",
    "花叶翻白时，蝶会沿着背风的花丛飞。你要找青蝶，留神脚边。",
  ],
  [
    "court",
    4,
    8,
    "门房松生",
    "借物的牌子都挂在东边屋里。司灯阿榆在西舍，巡山的岑禾在大师兄居。",
  ],
  ["hall", 10, 21, "抄录弟子闻墨", "", undefined],
  [
    "shop",
    10,
    9,
    "晒药学徒鹿鸣",
    "药匣里压着一张欠条。师兄说了，先记名字，别拿人家的药当铜钱找零。",
  ],
  [
    "alchemy",
    13,
    15,
    "执炉人白砚",
    "刚熄的炉不能闭盖。你听，铜盖还在啪嗒作响。",
  ],
  [
    "master",
    14,
    8,
    "值房弟子迟雨",
    "师父走前把窗闩留在桌上，说入夜再来的人不用敲门。",
  ],
  ["west", 5, 5, "司灯阿榆", ""],
  ["senior", 14, 8, "巡山人岑禾", ""],
  [
    "east",
    5,
    11,
    "修伞人桑言",
    "阿榆又借我的旧伞挡灯。你若见到伞骨缺了两根的，烦请告诉她不用还。",
  ],
  [
    "home",
    14,
    8,
    "桌边便笺",
    "记得带干粮。要是半路忘了，就把门闩上的细绳在腕上绕一圈。",
    "note",
  ],
  [
    "kitchen",
    6,
    5,
    "灶房纪婶",
    "粥在小锅里。你若赶路，等我把锅边那层脆的铲下来，路上好拿。",
  ],
  [
    "trail",
    24,
    8,
    "短桩",
    "两道缺口夹着一张借条。『风大，借绳一截。留另一截过桥。』",
    "note",
  ],
  [
    "grave",
    7,
    17,
    "守碑人许苔",
    "刚下过雨，草根还软。路边若有布角，多半是扫碑人忘收的旧布包。",
  ],
  [
    "bridge",
    24,
    8,
    "系绳处",
    "栏杆上留着半截绳。纸上写着『已将灯移到背风处』。",
    "note",
  ],
  [
    "ridge",
    15,
    6,
    "歇脚人罗樵",
    "风转弯之前，石屑会先跳几下。你听到响动，别只顾盯着洞口。",
  ],
  [
    "mouth",
    4,
    17,
    "洞口风签",
    "细木片朝外摆着，说明山风正从洞内往外涌。",
    "note",
  ],
  [
    "vault",
    19,
    29,
    "巡灯板",
    "开门前逐灯试声。册页上只有一、四、七三个编号被墨圈圈住。",
    "note",
  ],
  ["lamp1", 3, 10, "刻砖", "轻敲刻砖，远处回响一声，像铜扣碰了石阶。", "note"],
  [
    "lamp2",
    3,
    6,
    "断灯芯",
    "铜钳旁躺着一截焦黑灯芯。钳口有三道新划痕。",
    "note",
  ],
  [
    "lamp3",
    18,
    19,
    "净水碟",
    "碟中未见水，倒积了细砂。风从传送石那一侧来。",
    "note",
  ],
  ["lamp4", 6, 3, "试音板", "顺着板边敲了三下，回声一声也没有。", "note"],
  [
    "lamp5",
    5,
    10,
    "漆封木签",
    "木签的背面记着收油的次序，最后一笔还没有干透。",
    "note",
  ],
  [
    "lamp6",
    5,
    6,
    "湿绳结",
    "绳结已经吸饱了水。有人把一枚铜扣当作记号系在末端。",
    "note",
  ],
  [
    "lamp7",
    20,
    19,
    "双孔石",
    "第一声回得近，第二声隔了一息才从石孔深处传来。",
    "note",
  ],
  [
    "lamp8",
    7,
    3,
    "空瓷盏",
    "瓷盏下面垫着一小块棉布，防止石座摇晃时磕碎盏沿。",
    "note",
  ],
  [
    "pass",
    6,
    5,
    "看桥人陶叔",
    "过桥时往脚下看，石缝长草的地方最滑。下山的路还长，把这句话也捎上。",
  ],
];

const evidence: Record<string, string> = {
  trail: "bambooNote",
  bridge: "bridgeNote",
  lamp1: "echoOne",
  lamp4: "echoFour",
  lamp7: "echoSeven",
};

type Cache = [
  scene: string,
  x: number,
  y: number,
  name: string,
  loot: number | "tea",
];
const supplies: Cache[] = [
  ["garden", 18, 5, "花根微光", "tea"],
  ["alchemy", 7, 15, "宝箱·炉旁", "tea"],
  ["home", 14, 11, "门闩细绳", 50],
  ["kitchen", 4, 12, "柴垛布包", "tea"],
  ["grave", 4, 15, "碑侧布角", 65],
  ["mouth", 10, 17, "宝箱·山口", 80],
  ["lamp3", 20, 19, "宝箱·石窟", "tea"],
  ["lamp8", 5, 7, "宝箱·灯末", 105],
];

export const wildlifeArt: Record<string, number> = {
  龟头虫: 0,
  小蜜蜂: 1,
  风草堆: 2,
  酒坛怪: 3,
};
const patrolAreas = ["trail", "grave", "bridge", "ridge", "mouth", "vault"];

export function addChapterExtras(scenes: SceneDef[]) {
  const sceneList = new Map(scenes.map((scene) => [scene.sceneId, scene]));
  const events: EventDef[] = [];
  const battles: BattleDef[] = [];
  const flags: string[] = sideStories.flatMap(({ id }) => [
    enrolled(id),
    completed(id),
  ]);
  function add(eventId: string, nodes: EventDef["nodes"]) {
    events.push({
      eventId,
      start: "start",
      nodes: { ...nodes, end: { op: "end" } },
    });
  }
  for (const [scene, x, y, name, text, kind] of locals) {
    const id = "local." + scene;
    const story = sideStories.find(({ giver }) => giver === name);
    const clue = evidence[scene];
    sceneList.get(scene)!.objects.push({
      id: name,
      x,
      y,
      solid: false,
      interact: id,
      presentation: kind,
    });
    if (clue) flags.push(clue);
    add(
      id,
      story
        ? quest(story)
        : clue
          ? { start: say(name, text, "record"), record: mark(clue, "end") }
          : { start: say(name, text) },
    );
  }
  for (const [scene, x, y, name, loot] of supplies) {
    const id = "supply." + scene;
    flags.push(id);
    sceneList.get(scene)!.objects.push({
      id: name,
      x,
      y,
      solid: false,
      interact: id,
      hideWhen: [id],
      presentation: name.startsWith("宝箱") ? undefined : "hidden",
    });
    add(id, {
      start: check(id, "end", "take"),
      take:
        typeof loot === "number"
          ? { op: "money", delta: loot, next: "save" }
          : {
              op: "item",
              itemId: loot,
              delta: 1,
              failed: "full",
              next: "save",
            },
      save: mark(id, "end"),
      full: say(name, "药袋已经装满，先把这包留在此处。"),
    });
  }
  for (const area of patrolAreas) flags.push("cleared." + area);
  for (const scene of scenes) {
    const area = scene.sceneId;
    const garden = area === "garden",
      cave = area === "mouth" || area === "vault" || area.startsWith("lamp");
    if (!garden && !cave && !patrolAreas.includes(area)) continue;
    const routes: (keyof typeof pools)[] = garden
      ? ["R03"]
      : cave
        ? ["R04"]
        : ["R03", "R04"];
    const events = routes.map((pool) => {
      const id = "wild." + area + "." + pool;
      battles.push(formation(id, pools[pool], true));
      const patrol = patrolAreas.includes(area);
      add(id, {
        start: {
          op: "battle",
          battleId: id,
          win: patrol ? "won" : "end",
          lose: "rest",
          flee: "end",
        },
        ...(patrol
          ? {
              won: check("patrol.active", "inspect", "end"),
              inspect: check("cleared." + area, "end", "mark"),
              mark: mark("cleared." + area, "safe"),
              safe: say("巡山札记", "这一段路已记下，路上仍要留神。"),
            }
          : {}),
        rest: say("柳清风", "先调理伤势，备好药再走。", "stop"),
        stop: mark(enrolled("patrol"), "end", false),
      });
      return id;
    });
    scene.encounter = {
      chance: 0.025,
      events,
      ...(garden
        ? {
            requiresAny: ["metMaster", "sent"],
            poolSwitch: { flag: "returnPool", value: false },
          }
        : cave
          ? { poolSwitch: { flag: "returnPool", value: true } }
          : { alternateFlag: "returnPool" }),
    };
  }
  return { events, flags, battles };
}

export function pickupAction(object: SceneDef["objects"][number]) {
  if (object.interact === "descent") return "下山";
  if (object.interact === "patrol") return "调查";
  if (object.interact === "home.rest") return "休息";
  if (object.presentation === "hidden") return "调查";
  if (object.id.startsWith("宝箱")) return "开启";
}
