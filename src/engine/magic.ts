import type { SkillDef } from "../content/types";
import type { BattleTag, Unit, World } from "./state";
import { random } from "./random";
import type { Catalog } from "../content/validate";

export function attribute(u: Unit, key: "attack" | "defense" | "speed") {
  const percent = u.effects.find((e) => e.effectId === key)?.percent ?? 0;
  return u.stats[key] + Math.trunc((u.stats[key] * percent) / 100);
}
export const affected = (u: Unit, id: string) =>
  u.effects.some((e) => e.effectId === id);
const ailments: Record<string, [string, string]> = {
  毒: ["中毒", "行动结束时，生命降至当前值的 75%（向下取整）"],
  乱: ["混乱", "行动时对自己发动普通攻击"],
  眠: ["沉睡", "跳过行动"],
  封: ["封法", "无法施放法术"],
};
const attributes: Record<string, [string, BattleTag["tone"]]> = {
  attack: ["攻击", "gold"],
  defense: ["防御", "blue"],
  speed: ["身法", "green"],
};
export function condition(u: Unit): BattleTag[] {
  const tags = u.effects.map<BattleTag>(
    ({ effectId, turnsLeft, percent = 0 }) => {
      const stat = attributes[effectId];
      const duration = turnsLeft
        ? "，剩余 " + turnsLeft + " 回合"
        : "，持续至战斗结束或解除";
      if (stat)
        return {
          label: stat[0] + (percent > 0 ? "↑" : "↓"),
          tone: percent > 0 ? stat[1] : "brown",
          description:
            stat[0] +
            (percent > 0 ? "提升 " : "降低 ") +
            Math.abs(percent) +
            "%" +
            duration,
        };
      const [label, detail] = ailments[effectId] ?? [effectId, effectId];
      return {
        label,
        tone: effectId === "眠" || effectId === "封" ? "brown" : "red",
        description: detail + duration,
      };
    },
  );
  if (u.guarding)
    tags.push({
      label: "防守",
      tone: "blue",
      description: "受到的攻击伤害减半，持续至下次行动前",
    });
  return tags;
}

export function damage(
  w: World,
  u: Unit,
  t: Unit,
  action: string,
  power: number,
  physicalRate = 1,
) {
  const atk = attribute(u, "attack"),
    def = attribute(t, "defense");
  if (u.stats.spirit === undefined)
    return Math.max(1, Math.floor((atk + power - def) / (t.guarding ? 2 : 1)));
  if (action.startsWith("skill:")) {
    // Correct the sign of 百虫欺天, retaining its level bands instead of scaling by spirit.
    if (action === "skill:mrs-1-11")
      return Math.floor(
        (power * Math.min(3, Math.ceil((t.level ?? 1) / 8))) /
          (t.guarding ? 2 : 1),
      );
    const diff = u.stats.spirit - (t.stats.spirit ?? 0);
    return Math.max(
      0,
      Math.floor(
        (power + Math.trunc((power * diff) / 100)) / (t.guarding ? 2 : 1),
      ),
    );
  }
  if (action.startsWith("item:")) return power;
  const hit =
    Math.max(1, Math.trunc((atk - def) * physicalRate)) +
    Math.floor(random(w) * 10);
  return t.guarding ? Math.max(1, Math.floor(hit / 2)) : hit;
}

export function applyMagic(
  c: Catalog,
  w: World,
  t: Unit,
  s: Partial<SkillDef>,
  thrown = false,
) {
  const notes: string[] = [];
  function set(effectId: string, turnsLeft: number, percent?: number) {
    t.effects = t.effects.filter((e) => e.effectId !== effectId);
    t.effects.push({ effectId, turnsLeft, percent });
  }
  if (s.revive) {
    t.hp = Math.min(
      t.stats.maxHp,
      Math.max(1, Math.floor((t.stats.maxMp * s.revive) / 100)),
    );
    t.effects = [];
    notes.push("复生");
  }
  if (s.cleanse) {
    t.effects = t.effects.filter((e) => !s.cleanse!.includes(e.effectId));
    notes.push("净化");
  }
  if (s.status) {
    const { id, turns } = s.status;
    const luck = thrown ? 0 : (t.stats.luck ?? 0);
    if (!t.immune?.includes(id) && random(w) + 0.01 >= Math.sqrt(luck / 100)) {
      const remaining = t.effects.find((e) => e.effectId === id)?.turnsLeft;
      const duration =
        turns === 0 || remaining === 0 ? 0 : Math.max(turns, remaining ?? 0);
      set(id, duration);
      notes.push(duration ? id + duration + "回合" : id);
    } else notes.push("抵抗");
  }
  for (const { stat, percent, turns } of s.modifiers ?? []) {
    set(stat, turns, percent);
    notes.push(
      { attack: "攻击", defense: "防御", speed: "身法" }[stat] +
        (percent > 0 ? "+" : "") +
        percent +
        "%",
    );
  }
  if (s.steal) {
    const item = t.loot && c.items.get(t.loot);
    if (!item) notes.push("无可取之物");
    else if ((w.bag[item.itemId] ?? 0) >= item.stackLimit)
      notes.push("背包已满");
    else if (random(w) < 0.8) {
      w.bag[item.itemId] = (w.bag[item.itemId] ?? 0) + 1;
      t.loot = undefined;
      notes.push("取得" + item.name);
    } else notes.push("失手");
  }
  return notes.join(" ");
}

export function hint(s: Partial<SkillDef>) {
  return [
    ...(s.effects
      ?.filter((e) => e.kind !== "damage" || e.power > 0)
      .map((e) => (e.kind === "heal" ? "恢复" + e.amount : "威力" + e.power)) ??
      []),
    s.status && s.status.id + s.status.turns + "回合",
    s.cleanse && "解除" + s.cleanse.join(""),
    s.revive && "复活 " + s.revive + "%",
    s.steal && "偷取",
    ...(s.modifiers?.map(
      (m) =>
        ({ attack: "攻击", defense: "防御", speed: "身法" })[m.stat] +
        (m.percent > 0 ? "+" : "") +
        m.percent +
        "% · " +
        (m.turns ? m.turns + "回合" : "整场"),
    ) ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

export function describeSkill(s: SkillDef, mountain: boolean) {
  const duration = (turns: number) =>
    turns ? `持续 ${turns} 回合` : "持续至战斗结束或解除";
  const ailment = (id: string) => ailments[id]?.[0] ?? id;
  const target = {
    self: "自身",
    ally: s.revive ? "单名倒地队友" : "我方单人",
    enemy: "敌方单体",
    allEnemies: "敌方全体",
    allAllies: "我方全体",
  }[s.target];
  const effects = s.effects.map((effect) => {
    if (effect.kind === "heal")
      return `为每名目标恢复 ${effect.amount} 点生命。`;
    if (!mountain) return `造成伤害，威力 ${effect.power}，受攻击与防御影响。`;
    if (s.skillId === "mrs-1-11")
      return `造成伤害，基础威力 ${effect.power}，随目标等级提高。`;
    return `造成法术伤害，基础威力 ${effect.power}，受双方灵力差影响。`;
  });
  if (s.status)
    effects.push(
      `有几率使目标陷入${ailment(s.status.id)}，${duration(s.status.turns)}。`,
    );
  if (s.cleanse?.length)
    effects.push(`解除${s.cleanse.map(ailment).join("、")}。`);
  if (s.revive)
    effects.push(
      `使目标复生，按其真气上限的 ${s.revive}% 恢复生命，并清除异常状态。`,
    );
  for (const { stat, percent, turns } of s.modifiers ?? [])
    effects.push(
      `使目标${attributes[stat][0]}${percent < 0 ? "降低" : "提升"} ${Math.abs(percent)}%，${duration(turns)}。`,
    );
  if (s.steal) effects.push("尝试偷取目标携带的物品。");
  if (s.perAlly)
    effects.push("按队伍顺序逐人扣除真气。剩余真气低于单人消耗时，停止施法。");
  const kind = s.effects.some((effect) => effect.kind === "damage")
    ? "攻击"
    : s.revive ||
        s.cleanse?.length ||
        s.effects.some((effect) => effect.kind === "heal")
      ? "医术"
      : s.steal
        ? "偷取"
        : s.target === "enemy" || s.target === "allEnemies"
          ? "牵制"
          : "增益";
  return {
    id: s.skillId,
    name: s.name,
    cost: s.mpCost,
    perAlly: s.perAlly,
    target,
    kind,
    effects,
  };
}
