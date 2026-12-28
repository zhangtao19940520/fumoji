import { coopMagic } from "../content/coop";
import type { ActorState, Slot, Stats, ItemDef } from "../content/types";
import type { Catalog } from "../content/validate";
import type { World } from "./state";

export function initialActor(c: Catalog, id: string): ActorState {
  const actor = c.actors.get(id)!;
  const first = actor.levels[0];
  return {
    xp: 0,
    hp: first.maxHp,
    mp: first.maxMp,
    extraSkills: [],
    gear: { ...actor.initialGear },
    ...(c.mountain ? { level: first.level } : {}),
  };
}

export type PartyCommand =
  | { type: "cast"; actorId: string; targetId: string; skillId: string }
  | { type: "equip"; actorId: string; itemId: string }
  | { type: "useItem"; actorId: string; itemId: string }
  | { type: "unequip"; actorId: string; slot: Slot };

const attributes = {
  maxHp: "生命上限",
  maxMp: "真气上限",
  attack: "攻击",
  defense: "防御",
  speed: "身法",
  spirit: "灵力",
  luck: "吉运",
};
const keys = Object.keys(attributes) as (keyof Stats)[];
export const permanentAttributes = [
  "maxHp",
  "maxMp",
  "spirit",
  "attack",
  "defense",
] as const;
export const slots = {
  weapon: "武器",
  armor: "防具",
  accessory: "饰品",
  head: "头饰",
  feet: "鞋履",
};

export function profile(
  c: Catalog,
  id: string,
  a: ActorState,
): { stats: Stats; level: number; nextXp?: number; skills: string[] } {
  const actor = c.actors.get(id)!;
  const levels = actor.levels.filter(
    (l) => l.minXp <= a.xp && (a.level === undefined || l.level <= a.level),
  );
  const level = levels.at(-1)!;
  const stats = {
    maxHp: level.maxHp,
    maxMp: level.maxMp,
    attack: level.attack,
    defense: level.defense,
    speed: level.speed,
    spirit: level.spirit ?? 0,
    luck: level.luck ?? 0,
  };
  for (const key of permanentAttributes)
    stats[key] += a.permanent?.[key] ?? 0;
  for (const itemId of Object.values(a.gear)) {
    const item = c.items.get(itemId);
    if (item?.kind !== "gear") throw Error("装备数据无效");
    for (const key of keys) {
      stats[key] += item.bonus[key] ?? 0;
      if (!Number.isSafeInteger(stats[key])) throw Error("属性超出范围");
    }
  }
  if (c.mountain)
    for (const key of keys)
      stats[key] = Math.min(
        stats[key],
        ["speed", "luck", "spirit"].includes(key) ? 99 : 999,
      );
  const skills = [
    ...new Set([...levels.flatMap((l) => l.learn), ...a.extraSkills]),
  ];
  return {
    stats: !c.mountain
      ? {
          maxHp: stats.maxHp,
          maxMp: stats.maxMp,
          attack: stats.attack,
          defense: stats.defense,
          speed: stats.speed,
        }
      : stats,
    level: level.level,
    nextXp: actor.levels[levels.length]?.minXp,
    skills,
  };
}

export function gearChoices(c: Catalog, w: World, id: string, current: Stats) {
  const actor = w.actors[id];
  return Object.keys(w.bag)
    .flatMap((itemId) => {
      const item = c.items.get(itemId)!;
      if (item.kind !== "gear" || !item.allowedActors.includes(id)) return [];
      const oldId = actor.gear[item.slot];
      if (oldId === itemId) return [];
      const old = oldId && c.items.get(oldId);
      const blocked =
        old && (w.bag[old.itemId] ?? 0) >= old.stackLimit
          ? old.name + " 已满，无法放回背包"
          : undefined;
      // Use the same caps and permanent bonuses as an actual gear change.
      const next = profile(c, id, {
        ...actor,
        gear: { ...actor.gear, [item.slot]: itemId },
      }).stats;
      const changes = keys.flatMap((key) => {
        const delta = (next[key] ?? 0) - (current[key] ?? 0);
        return delta ? [{ label: attributes[key], delta }] : [];
      });
      return [
        {
          itemId,
          slot: item.slot,
          name: item.name,
          blocked,
          changes,
          upgrade:
            !blocked &&
            changes.length > 0 &&
            changes.every((change) => change.delta > 0),
        },
      ];
    })
    .sort((a, b) => Number(b.upgrade) - Number(a.upgrade));
}

export function gearInfo(c: Catalog, item: ItemDef) {
  if (item.kind !== "gear") return {};
  return {
    slot: item.slot,
    wearerGender: item.wearerGender,
    wearers: item.allowedActors.map((id) => c.actors.get(id)!.name),
  };
}

export type ItemCategory = "gear" | "quest" | "medicine" | "dart" | "misc";

export function itemCategory(item: ItemDef): ItemCategory {
  if (item.kind !== "consumable") return item.kind;
  if (item.effects.some((effect) => effect.kind === "damage")) return "dart";
  if (
    item.restoreMp ||
    item.mpPercent ||
    item.cleanse?.length ||
    item.effects.some((effect) => effect.kind === "heal")
  )
    return "medicine";
  return "misc";
}

export function describe(item: ItemDef) {
  if (item.kind === "quest") return "任务物品";
  if (item.kind === "gear")
    return [
      slots[item.slot],
      ...keys
        .filter((k) => item.bonus[k])
        .map((k) => {
          const value = item.bonus[k]!;
          return attributes[k] + (value > 0 ? " +" : " ") + value;
        }),
      ...(Object.hasOwn(coopMagic, item.itemId)
        ? ["合击·" + coopMagic[item.itemId].name]
        : []),
    ].join(" · ");
  return [
    { field: "探索", battle: "战斗", both: "通用" }[item.useIn],
    ...(item.allEnemies ? ["敌方全体"] : []),
    ...(item.mpPercent ? ["恢复真气上限的 " + item.mpPercent + "%"] : []),
    ...Object.entries(item.permanent ?? {}).map(
      ([k, n]) => attributes[k as keyof Stats] + "永久 +" + n,
    ),
    ...(item.restoreMp ? ["真气 +" + item.restoreMp] : []),
    ...(item.cleanse ? ["解除" + item.cleanse.join("、")] : []),
    ...(item.status ? [item.status.id + item.status.turns + "回合"] : []),
    ...(item.modifiers ?? []).map(
      (m) => attributes[m.stat] + " +" + m.percent + "% · " + m.turns + "回合",
    ),
    ...item.effects
      .filter((e) => e.kind !== "damage" || e.power > 0)
      .map((e) =>
        e.kind === "heal" ? "生命 +" + e.amount : "伤害威力 " + e.power,
      ),
  ].join(" · ");
}

type Medicine = Extract<ItemDef, { kind: "consumable" }>;
export function canUse(item: Medicine, actor: ActorState, stats: Stats) {
  if (!actor.hp || item.useIn === "battle") return false;
  if (item.permanent)
    return permanentAttributes.some(
      (k) =>
        item.permanent?.[k] && (stats[k] ?? 0) < (k === "spirit" ? 99 : 999),
    );
  return (
    (!!(item.restoreMp || item.mpPercent) && actor.mp < stats.maxMp) ||
    (actor.hp < stats.maxHp && item.effects.some((e) => e.kind === "heal"))
  );
}

export function consume(w: World, id: string) {
  const count = w.bag[id];
  if (!count) throw Error("物品不足");
  if (count === 1) delete w.bag[id];
  else w.bag[id] = count - 1;
}

// The caller discards the whole draft if returning the previous gear fails.
export function manage(c: Catalog, w: World, cmd: PartyCommand) {
  const id = cmd.actorId;
  if (!w.party.includes(id)) throw Error("无效队员");
  const before = w.actors[id];
  const actor = { ...before, gear: { ...before.gear } };
  if (cmd.type === "cast") {
    const s = c.skills.get(cmd.skillId);
    const heal = s?.effects.find((e) => e.kind === "heal");
    if (
      !c.mountain ||
      !s ||
      !heal ||
      !profile(c, id, actor).skills.includes(s.skillId) ||
      !w.party.includes(cmd.targetId) ||
      !actor.hp ||
      actor.mp < s.mpCost
    )
      throw Error("无法施法");
    const target = cmd.targetId === id ? actor : { ...w.actors[cmd.targetId] };
    const amount = Math.min(
      heal.amount,
      profile(c, cmd.targetId, target).stats.maxHp - target.hp,
    );
    if (!target.hp || amount <= 0) throw Error("当前无法治疗");
    actor.mp -= s.mpCost;
    target.hp += amount;
    w.actors[id] = actor;
    w.actors[cmd.targetId] = target;
    return s.name + " · 恢复 " + amount + " HP";
  }
  let slot: Slot;
  let message = "";
  if (cmd.type === "unequip") {
    slot = cmd.slot;
    if (!Object.hasOwn(actor.gear, slot)) throw Error("此处没有装备");
  } else {
    const item = c.items.get(cmd.itemId);
    if (!item) throw Error("未知物品");
    if (cmd.type === "useItem") {
      if (item.kind !== "consumable" || item.useIn === "battle")
        throw Error("探索时无法使用");
      const stats = profile(c, id, actor).stats;
      if (!canUse(item, actor, stats)) throw Error("当前无法使用");
      consume(w, item.itemId);
      const gains: string[] = [];
      if (item.permanent) {
        const bonus = (actor.permanent = { ...actor.permanent });
        for (const key of permanentAttributes) {
          const n = Math.min(
            item.permanent[key] ?? 0,
            (key === "spirit" ? 99 : 999) - (stats[key] ?? 0),
          );
          if (n > 0) {
            bonus[key] = (bonus[key] ?? 0) + n;
            gains.push(attributes[key] + "永久 +" + n);
          }
        }
      }
      const mp =
        item.restoreMp ??
        Math.floor((stats.maxMp * (item.mpPercent ?? 0)) / 100);
      actor.mp = Math.min(stats.maxMp, actor.mp + mp);
      for (const e of item.effects)
        if (e.kind === "heal")
          actor.hp = Math.min(stats.maxHp, actor.hp + e.amount);
      if (actor.hp > before.hp)
        gains.push("恢复 " + (actor.hp - before.hp) + " HP");
      if (actor.mp > before.mp)
        gains.push("恢复真气 " + (actor.mp - before.mp));
      w.actors[id] = actor;
      return [item.name, ...gains].join(" · ");
    }
    if (item.kind !== "gear" || !item.allowedActors.includes(id))
      throw Error("无法装备");
    slot = item.slot;
    if (actor.gear[slot] === item.itemId) throw Error("已装备");
    consume(w, item.itemId);
    message = "已装备" + item.name;
  }
  const old = actor.gear[slot];
  if (old) {
    const item = c.items.get(old)!;
    const count = (w.bag[old] ?? 0) + 1;
    if (count > item.stackLimit) throw Error(item.name + " 已满，无法放回背包");
    w.bag[old] = count;
    delete actor.gear[slot];
    if (!message) message = "已卸下" + item.name;
  }
  if (cmd.type === "equip") actor.gear[slot] = cmd.itemId;
  const { stats } = profile(c, id, actor);
  actor.hp = Math.min(actor.hp, stats.maxHp);
  actor.mp = Math.min(actor.mp, stats.maxMp);
  w.actors[id] = actor;
  return message;
}
