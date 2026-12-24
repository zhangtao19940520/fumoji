import type { ActorState, Slot, Stats, ItemDef } from "../content/types";
import type { Catalog } from "../content/validate";
import type { World } from "./state";

export type PartyCommand =
  | { type: "equip"; actorId: string; itemId: string }
  | { type: "useItem"; actorId: string; itemId: string }
  | { type: "unequip"; actorId: string; slot: Slot };

const attributes = {
  maxHp: "生命上限",
  maxMp: "法力上限",
  attack: "攻击",
  defense: "防御",
  speed: "速度",
};
const keys = Object.keys(attributes) as (keyof Stats)[];
export const slots = { weapon: "武器", armor: "防具", accessory: "饰品" };

export function profile(c: Catalog, id: string, a: ActorState) {
  const actor = c.actors.get(id)!;
  const levels = actor.levels.filter((l) => l.minXp <= a.xp);
  const level = levels.at(-1)!;
  const stats = {
    maxHp: level.maxHp,
    maxMp: level.maxMp,
    attack: level.attack,
    defense: level.defense,
    speed: level.speed,
  };
  for (const itemId of Object.values(a.gear)) {
    const item = c.items.get(itemId);
    if (item?.kind !== "gear") throw Error("装备数据无效");
    for (const key of keys) {
      stats[key] += item.bonus[key] ?? 0;
      if (!Number.isSafeInteger(stats[key])) throw Error("属性超出范围");
    }
  }
  const skills = [
    ...new Set([...levels.flatMap((l) => l.learn), ...a.extraSkills]),
  ];
  return {
    stats,
    level: level.level,
    nextXp: actor.levels[levels.length]?.minXp,
    skills,
  };
}

export function describe(item: ItemDef) {
  if (item.kind === "quest") return "任务物品";
  if (item.kind === "gear")
    return [
      slots[item.slot],
      ...keys
        .filter((k) => item.bonus[k])
        .map((k) => attributes[k] + " +" + item.bonus[k]),
    ].join(" · ");
  return [
    { field: "探索", battle: "战斗", both: "通用" }[item.useIn],
    ...item.effects.map((e) =>
      e.kind === "heal" ? "生命 +" + e.amount : "伤害威力 " + e.power,
    ),
  ].join(" · ");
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
      const max = profile(c, id, actor).stats.maxHp;
      if (!actor.hp || actor.hp >= max) throw Error("当前无法治疗");
      consume(w, item.itemId);
      for (const e of item.effects)
        if (e.kind === "heal") actor.hp = Math.min(max, actor.hp + e.amount);
      w.actors[id] = actor;
      return item.name + " · 恢复 " + (actor.hp - before.hp) + " HP";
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
