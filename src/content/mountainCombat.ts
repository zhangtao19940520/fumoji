import type { BattleDef, EnemyDef, SkillDef, ItemDef } from "./types";

// ARS 3, in the order used by the bestiary. HP/MP are battle caps.
function monster(
  name: string,
  level: number,
  maxHp: number,
  maxMp: number,
  attack: number,
  defense: number,
  speed: number,
  spirit: number,
  luck: number,
  iq: number,
  xp: number,
  money: number,
  drop: string,
  skills: string[] = [],
  strike?: SkillDef["status"],
  loot?: string,
): EnemyDef {
  return {
    enemyId: name,
    name,
    level,
    stats: { maxHp, maxMp, attack, defense, speed, spirit, luck },
    iq,
    xp,
    money,
    drop,
    skills: skills.map((id) => "mrs-" + id),
    actions: [{ action: "basic", weight: 1 }],
    ...(strike ? { strike } : {}),
    ...(loot ? { loot } : {}),
  };
}
const seal = { id: "封", turns: 3 } as const;
export const monsters = [
  monster(
    "龟头虫",
    2,
    75,
    40,
    20,
    20,
    14,
    24,
    20,
    40,
    3,
    4,
    "两面针",
    ["3-4"],
    seal,
  ),
  monster("小蜜蜂", 1, 35, 0, 25, 18, 13, 12, 26, 15, 2, 2, "青仙果", [], {
    id: "毒",
    turns: 1,
  }),
  monster("风草堆", 1, 40, 56, 12, 36, 5, 14, 28, 7, 2, 2, "华山针树叶", [
    "3-4",
  ]),
  monster("酒坛怪", 2, 60, 40, 25, 40, 12, 24, 30, 20, 3, 4, "飘飘香"),
  monster(
    "护灯兽",
    3,
    420,
    360,
    56,
    40,
    22,
    14,
    25,
    22,
    180,
    250,
    "魔王甲",
    ["3-1", "1-29", "1-54"],
    seal,
    "青阴君",
  ),
  monster("护剑神", 5, 999, 800, 100, 84, 40, 40, 36, 64, 480, 400, "石矶珠", [
    "3-1",
    "1-44",
    "2-1",
    "1-26",
    "1-29",
    "1-48",
  ]),
];
export const pools = {
  R03: ["龟头虫", "小蜜蜂", "风草堆", "酒坛怪"],
  R04: ["小蜜蜂", "风草堆", "酒坛怪"],
};
export function formation(
  battleId: string,
  enemies: string[],
  randomGroup = false,
): BattleDef {
  const roster = enemies.map((id) => monsters.find((e) => e.enemyId === id)!);
  return {
    battleId,
    enemies,
    randomGroup,
    canFlee: true,
    reward: {
      xpEach: randomGroup ? 0 : roster.reduce((n, e) => n + e.xp!, 0),
      money: randomGroup ? 0 : roster.reduce((n, e) => n + e.money!, 0),
      drops: [],
    },
  };
}
// MRS 1. Order in each monster's learned list determines AI priority.
function curse(
  index: number,
  name: string,
  mpCost: number,
  power: number,
  status?: SkillDef["status"],
): SkillDef {
  return {
    skillId: "mrs-1-" + index,
    name,
    mpCost,
    target: "enemy",
    effects: [{ kind: "damage", power }],
    ...(status ? { status } : {}),
  };
}
export const monsterSpells = [
  curse(26, "雷咒", 6, 50),
  curse(29, "地裂术", 8, 64),
  curse(31, "风咒", 8, 170),
  curse(44, "御蜂咒", 16, 80, { id: "毒", turns: 3 }),
  curse(48, "罗煞咒", 36, 120, { id: "封", turns: 5 }),
  curse(54, "飞岩术", 12, 80),
];
type Supply = Extract<ItemDef, { kind: "consumable" }>;
function drug(name: string, hp: number, props: Partial<Supply> = {}): Supply {
  return {
    itemId: name,
    name,
    kind: "consumable",
    stackLimit: 99,
    useIn: hp || props.restoreMp ? "both" : "battle",
    effects: hp ? [{ kind: "heal", amount: hp }] : [],
    ...props,
  };
}
function dart(
  name: string,
  power: number,
  status?: SkillDef["status"],
): Supply {
  return drug(name, 0, {
    effects: [{ kind: "damage", power }],
    ...(status ? { status } : {}),
  });
}
const antidote = { cleanse: ["毒"] };
export const supplies = [
  drug("菊花酒", 0, { restoreMp: 110 }),
  drug("魔王须", 0, antidote),
  drug("天山盐", 0, antidote),
  drug("清凉油", 0, { cleanse: ["眠", "乱"] }),
  drug("灵芝草", 0, { useIn: "field", mpPercent: 15 }),
  drug("生龙活虎丹", 0, {
    modifiers: [{ stat: "attack", percent: 50, turns: 3 }],
  }),
  drug("茶叶蛋", 10, { restoreMp: 10 }),
  drug("无忧仙丹", 0, { useIn: "field", permanent: { maxHp: 4, maxMp: 4 } }),
  drug("金鍪", 0, { useIn: "field", permanent: { spirit: 2 } }),
  drug("珠仙草", 0, { useIn: "field", permanent: { spirit: 3 } }),
  dart("降魔符", 150),
  dart("七步蛇毒", 0, { id: "毒", turns: 5 }),
  dart("勾魂散", 0, { id: "乱", turns: 3 }),
  { ...dart("六毒蚀脏粉", 0, { id: "毒", turns: 5 }), allEnemies: true },
  drug("两面针", 50),
  drug("青阴君", 150),
  drug("玉蓝草", 280),
  drug("青仙果", 0, { restoreMp: 36, ...antidote }),
  drug("魔王甲", 0, { restoreMp: 250 }),
  drug("回神丹", 0, { restoreMp: 50 }),
  drug("华山针树叶", 0, antidote),
  drug("定心符", 0, { cleanse: ["眠", "封", "乱"] }),
  drug("飘飘香", 0, { modifiers: [{ stat: "speed", percent: 50, turns: 4 }] }),
  drug("龟甲散", 0, {
    modifiers: [{ stat: "defense", percent: 50, turns: 5 }],
  }),
  dart("梅花镖", 90),
  dart("召雷符", 150),
  dart("青蛇卵", 0, { id: "毒", turns: 3 }),
  dart("毒铁菱", 80, { id: "毒", turns: 2 }),
  dart("七杳草根", 0, { id: "眠", turns: 3 }),
  dart("迷君杉", 0, { id: "乱", turns: 5 }),
  // GRS 8-30 stores -250 MP, i.e. restoration. Do not waste the pearl on an enemy.
  drug("石矶珠", 0, { restoreMp: 250 }),
];
