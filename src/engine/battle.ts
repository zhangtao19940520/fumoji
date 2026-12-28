import {
  applyMagic,
  damage,
  attribute,
  affected,
  condition,
  hint,
} from "./magic";
import { random } from "./random";
import { profile, consume } from "./party";
import { coopMagic } from "../content/coop";
import type { Catalog } from "../content/validate";
import type { Effect, SkillDef } from "../content/types";
import type { BattleState, Unit, GameState, World, GameView } from "./state";

export type BattleCommand = {
  type: "battleAction";
  turnId: string;
  actionId: string;
  targets: string[];
};
type Outcome = "win" | "lose" | "flee";
type Action = {
  disabled?: boolean;
  id: string;
  label: string;
  targets: Unit[];
  cost: number;
  effects: Effect[];
  restoreMp?: number;
  spell?: Partial<SkillDef>;
  pick?: boolean;
  consumesWeapon?: boolean;
  physicalRate?: number;
  hint?: string;
};

function ally(u: Unit) {
  return "actorId" in u.source;
}
function active(b: BattleState) {
  return b.units.find((u) => u.unitId === b.activeUnitId)!;
}

function choices(
  c: Catalog,
  b: BattleState,
  u: Unit,
  inventory?: World,
  includeDisabled = false,
) {
  const living = b.units.filter((t) => t.hp > 0);
  const foes = living.filter((t) => ally(t) !== ally(u));
  const actions: Action[] = [];
  function add(
    id: string,
    label: string,
    target: SkillDef["target"],
    cost: number,
    effects: Effect[],
    spell?: SkillDef,
  ) {
    const friends = b.units.filter(
      (t) => ally(t) === ally(u) && (spell?.revive ? !t.hp : t.hp > 0),
    );
    const pool =
      target === "self"
        ? [u]
        : target === "ally" || target === "allAllies"
          ? friends
          : foes;
    const group = target === "allEnemies" || target === "allAllies";
    const sealed = !!spell && affected(u, "封");
    const fee = spell?.perAlly
      ? cost * Math.min(pool.length, Math.floor(Math.max(0, u.mp) / cost))
      : cost;
    const paid = spell?.perAlly ? pool.slice(0, fee / cost) : pool;
    const disabled = sealed || cost > Math.max(0, u.mp) || !pool.length;
    if (disabled && !includeDisabled) return;
    for (const targets of group
      ? [paid]
      : pool.length
        ? pool.map((t) => [t])
        : [[]]) {
      const suffix = !group && pool.length > 1 ? " · " + targets[0].name : "";
      actions.push({
        id,
        label: label + suffix,
        targets,
        cost: fee,
        effects,
        spell,
        disabled,
        pick: !group && target !== "self",
      });
    }
  }
  add("basic", "攻击", "enemy", 0, [{ kind: "damage", power: 0 }]);
  for (const id of u.skills) {
    const s = c.skills.get(id)!;
    add(
      "skill:" + id,
      s.name +
        (s.mpCost ? " " + s.mpCost + (s.perAlly ? " 真气/人" : " 真气") : ""),
      s.target,
      s.mpCost,
      s.effects,
      s,
    );
  }
  if (ally(u)) {
    actions.push({
      id: "guard",
      label: "防御",
      targets: [],
      cost: 0,
      effects: [],
    });
    if (!c.mountain && c.battles.get(b.battleId)!.canFlee)
      actions.push({
        id: "flee",
        label: "撤退",
        targets: [],
        cost: 0,
        effects: [],
      });
  }
  if (inventory && ally(u)) {
    for (const [id, count] of Object.entries(inventory.bag)) {
      if (!count) continue;
      const item = c.items.get(id)!;
      if (
        c.mountain &&
        item.kind === "gear" &&
        item.slot === "weapon" &&
        item.bonus.attack
      ) {
        const power = item.bonus.attack * 50;
        for (const t of foes)
          actions.push({
            id: "item:" + id,
            label: "投掷" + item.name + " ×" + count + "（消耗）",
            targets: [t],
            cost: 0,
            effects: [{ kind: "damage", power }],
            pick: true,
            consumesWeapon: true,
            spell: { effects: [{ kind: "damage", power }] },
          });
        continue;
      }
      if (item.kind !== "consumable" || item.useIn === "field") continue;
      const heal = item.effects[0]?.kind !== "damage";
      const candidates = living.filter((t) => ally(t) === heal);
      for (const t of item.allEnemies ? candidates.slice(0, 1) : candidates) {
        const disabled =
          heal &&
          !item.modifiers?.length &&
          !item.cleanse?.some((id) => affected(t, id)) &&
          !(item.restoreMp && t.mp < t.stats.maxMp) &&
          !(
            t.hp < t.stats.maxHp && item.effects.some((e) => e.kind === "heal")
          );
        if (disabled && !includeDisabled) continue;
        const suffix =
          !item.allEnemies && candidates.length > 1 ? " · " + t.name : "";
        actions.push({
          id: "item:" + id,
          label: item.name + " ×" + count + suffix,
          targets: item.allEnemies ? candidates : [t],
          cost: 0,
          effects: item.effects,
          pick: !item.allEnemies,
          restoreMp: item.restoreMp,
          spell: {
            target: item.allEnemies ? "allEnemies" : undefined,
            status: item.status,
            effects: item.effects,
            cleanse: item.cleanse,
            modifiers: item.modifiers,
          },
          disabled,
        });
      }
    }
  }
  return actions;
}

function readyToCoop(actors: Unit[]) {
  return actors.filter((u) => u.hp > 0 && !affected(u, "眠")).length >= 2;
}

function equippedCoop(c: Catalog, w: World, actor: Unit) {
  if (!("actorId" in actor.source)) return;
  const accessory = w.actors[actor.source.actorId].gear.accessory;
  return accessory && Object.hasOwn(coopMagic, accessory)
    ? c.skills.get(coopMagic[accessory].id)
    : undefined;
}

function coopMpWarning(participants: Unit[], spell?: SkillDef) {
  if (!spell) return;
  const short = participants.filter((u) => u.mp < spell.mpCost);
  if (short.length) {
    const names = short.map((u) => u.name).join("、");
    return `${names}真气不足（每人需 ${spell.mpCost} 真气）`;
  }
}

function playerChoices(c: Catalog, w: World, b: BattleState, preview = false) {
  const actor = active(b);
  if (!b.queued) return choices(c, b, actor, w, preview);
  const inventory = { ...w, bag: { ...w.bag } };
  for (const { id } of Object.values(b.queued))
    if (id.startsWith("item:")) consume(inventory, id.slice(5));
  const actions = choices(c, b, actor, inventory, preview);
  const allies = b.units.filter((u) => ally(u) && u.hp > 0);
  const spell = equippedCoop(c, w, actor);
  const blocked = readyToCoop(allies)
    ? coopMpWarning(allies, spell)
    : "需要两名存活且清醒的队员";
  for (const target of b.units.filter((t) => !ally(t) && t.hp))
    actions.push({
      id: "coop",
      label: spell ? "合击·" + spell.name : "合击",
      hint:
        blocked ??
        (spell
          ? "每人消耗 " + spell.mpCost + " 真气"
          : "每人发动一次 1.6 倍物理攻击"),
      disabled: !!blocked,
      pick: true,
      cost: 0,
      effects: [],
      targets: [target],
    });
  return actions;
}

export type BattleBeat = {
  actor: string;
  action: string;
  label: string;
  mp: number;
  coop?: { participants: string[]; opening: boolean };
  retreatFailed?: boolean;
  weapon?: string;
  thrownWeapon?: string;
  thrownItem?: string;
  actorTags?: ReturnType<typeof condition>;
  changes: {
    tags?: ReturnType<typeof condition>;
    target: string;
    delta: number;
    note?: string;
    mp?: number;
  }[];
};

function perform(
  c: Catalog,
  w: World,
  b: BattleState,
  u: Unit,
  a: Action,
  beats?: BattleBeat[],
  coop?: BattleBeat["coop"],
) {
  u.mp -= a.cost;
  if (!Number.isSafeInteger(u.mp)) throw Error("真气超出范围");
  const changes: BattleBeat["changes"] = [];
  beats?.push({
    actor: u.unitId,
    action: a.id,
    ...(coop && { coop }),
    ...("actorId" in u.source &&
    (a.id === "basic" ||
      a.id === "confused" ||
      /^skill:mrs-1-([1-7]|1[234])$/.test(a.id))
      ? { weapon: w.actors[u.source.actorId].gear.weapon }
      : {}),
    ...(a.consumesWeapon
      ? { thrownWeapon: a.id.slice(5) }
      : a.id.startsWith("item:") && a.effects[0]?.kind === "damage"
        ? { thrownItem: a.id.slice(5) }
        : {}),
    label: a.label,
    mp: u.mp,
    changes,
  });
  if (a.id === "guard") {
    u.guarding = true;
    b.log.push(u.name + " 进入防御");
  }
  for (const t of a.targets) {
    const before = t.hp;
    for (const e of a.effects) {
      if (e.kind === "heal") t.hp = Math.min(t.stats.maxHp, t.hp + e.amount);
      else
        t.hp = Math.max(
          0,
          t.hp - damage(w, u, t, a.id, e.power, a.physicalRate),
        );
    }
    const strike =
      (a.id === "basic" || a.id === "confused") && "enemyId" in u.source
        ? c.enemies.get(u.source.enemyId)?.strike
        : undefined;
    const spell = strike ? { status: strike } : a.spell;
    let note = spell
      ? applyMagic(c, w, t, spell, a.id.startsWith("item:"))
      : "";
    if (a.restoreMp) {
      const amount = Math.min(a.restoreMp, t.stats.maxMp - t.mp);
      t.mp += amount;
      note = "真气 +" + amount + " " + note;
    }
    const delta = t.hp - before;
    changes.push({
      target: t.unitId,
      tags: condition(t),
      delta,
      ...(a.restoreMp ? { mp: t.mp } : {}),
      ...(note ? { note } : {}),
    });
    b.log.push(
      u.name +
        " · " +
        a.label.split(" ")[0] +
        " → " +
        t.name +
        " " +
        (delta > 0 ? "+" : "") +
        (delta || "") +
        " " +
        note,
    );
  }
}
// Decide once at round start. A later seal may invalidate the planned spell.
function plan(c: Catalog, w: World, living: Unit[]) {
  const plans: NonNullable<BattleState["plans"]> = {};
  const friends = living.filter(ally);
  for (const u of living) {
    if (!("enemyId" in u.source)) continue;
    const def = c.enemies.get(u.source.enemyId)!;
    const q = (def.iq ?? 0) / 100;
    const target = friends[Math.floor(random(w) * friends.length)].unitId;
    const available = affected(u, "封")
      ? []
      : def.skills
          .map((id) => c.skills.get(id)!)
          .filter((s) => s.mpCost < u.mp);
    const heal = available.find((s) =>
      s.effects.some((e) => e.kind === "heal"),
    );
    const hit = available.find(
      (s) => s.target === "enemy" || s.target === "allEnemies",
    );
    if (heal && u.hp * 4 <= u.stats.maxHp && random(w) < Math.sqrt(q))
      plans[u.unitId] = { id: "skill:" + heal.skillId, target: u.unitId };
    else
      plans[u.unitId] = {
        id: hit && random(w) < q ? "skill:" + hit.skillId : "basic",
        target,
      };
  }
  return plans;
}
function enemyAct(
  c: Catalog,
  w: World,
  b: BattleState,
  u: Unit,
  beats?: BattleBeat[],
) {
  if (!("enemyId" in u.source)) throw Error("无效敌方单位");
  const legal = choices(c, b, u);
  const planned = b.plans?.[u.unitId];
  if (planned) {
    const options = legal.filter((a) => a.id === planned.id);
    const action =
      options.find((a) => a.targets.some((t) => t.unitId === planned.target)) ??
      options[0];
    if (action) perform(c, w, b, u, action, beats);
    else if (planned.target !== u.unitId)
      perform(
        c,
        w,
        b,
        u,
        legal.find(
          (a) => a.id === "basic" && a.targets[0].unitId === planned.target,
        ) ?? legal[0],
        beats,
      );
    return;
  }
  const pool = c.enemies
    .get(u.source.enemyId)!
    .actions.map(({ action, weight }) => {
      const id = action === "basic" ? "basic" : "skill:" + action.skillId;
      return { weight, options: legal.filter((a) => a.id === id) };
    })
    .filter((row) => row.options.length);
  let roll = random(w) * pool.reduce((sum, row) => sum + row.weight, 0);
  const { options } = pool.find((row) => (roll -= row.weight) < 0)!;
  perform(c, w, b, u, options[Math.floor(random(w) * options.length)], beats);
}

// Drain automatic turns until a living party member needs input.
function advance(
  c: Catalog,
  w: World,
  b: BattleState,
  beats?: BattleBeat[],
): Outcome | undefined {
  for (;;) {
    const living = b.units.filter((u) => u.hp > 0);
    if (living.every(ally)) return "win";
    if (!living.some(ally)) return "lose";
    if (!b.order.length) {
      b.round++;
      if (c.mountain) b.plans = plan(c, w, living);
      b.order = living
        .sort((a, z) => attribute(z, "speed") - attribute(a, "speed"))
        .map((u) => u.unitId);
    }
    b.activeUnitId = b.order.shift()!;
    const u = active(b);
    if (!canAct(c, w, b, u, beats)) continue;
    if (ally(u)) return;
    enemyAct(c, w, b, u, beats);
    finish(b, u, beats);
  }
}

function canAct(
  c: Catalog,
  w: World,
  b: BattleState,
  u: Unit,
  beats?: BattleBeat[],
) {
  if (!u.hp) return false;
  u.guarding = false;
  if (affected(u, "眠"))
    beats?.push({
      actor: u.unitId,
      action: "sleep",
      label: "沉睡",
      mp: u.mp,
      changes: [],
    });
  else if (affected(u, "乱"))
    perform(
      c,
      w,
      b,
      u,
      {
        id: "confused",
        label: "混乱",
        cost: 0,
        targets: [u],
        effects: [{ kind: "damage", power: 0 }],
      },
      beats,
    );
  else return true;
  finish(b, u, beats);
  return false;
}

function startPartyRound(b: BattleState) {
  b.round++;
  b.queued = {};
  b.activeUnitId = b.units.find((u) => ally(u) && u.hp > 0)!.unitId;
}
function partyOutcome(b: BattleState): Outcome | undefined {
  if (!b.units.some((u) => !ally(u) && u.hp)) return "win";
  if (!b.units.some((u) => ally(u) && u.hp)) return "lose";
}

function partyTurn(
  c: Catalog,
  w: World,
  b: BattleState,
  actor: Unit,
  action: Action,
  beats: BattleBeat[],
): Outcome | undefined {
  const living = b.units.filter((u) => u.hp > 0);
  const allies = living.filter(ally);
  const queued = b.queued!;
  const coop = action.id === "coop";
  if (!coop) {
    queued[actor.unitId] = {
      id: action.id,
      targets: action.targets.map((t) => t.unitId),
    };
    const next = allies.find((u) => !queued[u.unitId]);
    if (next) {
      b.activeUnitId = next.unitId;
      return;
    }
  }
  b.plans = plan(c, w, living);
  const team = [actor, ...allies.filter((u) => u !== actor)];
  const spell = coop ? equippedCoop(c, w, actor) : undefined;
  const priority = (u: Unit) =>
    attribute(u, coop && u === actor ? "defense" : "speed");
  const order = living
    .filter((u) => !coop || !ally(u) || u === actor)
    .sort((a, z) => priority(z) - priority(a));
  for (const u of order) {
    const outcome = partyOutcome(b);
    if (outcome) return outcome;
    if (coop && u === actor) {
      const target = action.targets[0];
      const participants = spell ? team.filter((p) => p.hp > 0) : team;
      const blocked = coopMpWarning(participants, spell);
      if (!target.hp || !readyToCoop(participants) || blocked) {
        const label = action.label + "未能发动" + (blocked ? " · " + blocked : "");
        b.log.push(label);
        beats.push({
          actor: actor.unitId,
          action: "coop",
          label,
          mp: actor.mp,
          changes: [],
        });
        continue;
      }
      const coopParticipants = participants.map((p) => p.unitId);
      const strikes = participants.map((p, i) => {
        p.guarding = false;
        perform(
          c,
          w,
          b,
          p,
          {
            id: spell ? "skill:" + spell.skillId : "basic",
            label: action.label,
            cost: spell?.mpCost ?? 0,
            targets: [target],
            effects: spell?.effects ?? [{ kind: "damage", power: 0 }],
            spell,
            physicalRate: spell ? undefined : 1.6,
          },
          beats,
          { participants: coopParticipants, opening: i === 0 },
        );
        return beats.at(-1);
      });
      participants.forEach((p, i) => finish(b, p, beats, p.effects, strikes[i]));
      continue;
    }
    if (!canAct(c, w, b, u, beats)) continue;
    if (!ally(u)) {
      enemyAct(c, w, b, u, beats);
      finish(b, u, beats);
      continue;
    }
    const command = queued[u.unitId];
    const legal = choices(c, b, u, w).filter((a) => a.id === command.id);
    const chosen = legal.find((a) => hasTargets(a, command.targets)) ?? legal[0];
    const existing = u.effects;
    if (chosen && !chosen.disabled) {
      if (chosen.id.startsWith("item:")) consume(w, chosen.id.slice(5));
      perform(c, w, b, u, chosen, beats);
    }
    finish(b, u, beats, existing);
  }
  const outcome = partyOutcome(b);
  if (!outcome) startPartyRound(b);
  return outcome;
}

function hasTargets(a: Action, targets: string[]) {
  return a.targets.length === targets.length &&
    a.targets.every((t, i) => t.unitId === targets[i]);
}

function finish(
  b: BattleState,
  u: Unit,
  beats?: BattleBeat[],
  existing = u.effects,
  actionBeat?: BattleBeat,
) {
  if (u.hp && affected(u, "毒")) {
    const delta = Math.floor(u.hp * 0.75) - u.hp;
    u.hp += delta;
    b.log.push(u.name + " · 毒发 " + delta);
    beats?.push({
      actor: u.unitId,
      action: "poison",
      label: "毒发",
      mp: u.mp,
      changes: [{ target: u.unitId, delta }],
    });
  }
  u.effects = u.effects.flatMap((e) =>
    !existing.includes(e) || e.turnsLeft === 0
      ? [e]
      : e.turnsLeft > 1
        ? [{ ...e, turnsLeft: e.turnsLeft - 1 }]
        : [],
  );
  const last = beats?.at(-1);
  if (last?.actor === u.unitId) last.actorTags = condition(u);
  else if (actionBeat) actionBeat.actorTags = condition(u);
}

export type Rewards = {
  xpEach: number;
  money: number;
  growth: string[];
  items: { id: string; name: string; count: number; missed: number }[];
};
function settle(
  c: Catalog,
  w: World,
  b: BattleState,
  result: Outcome,
): { message: string; rewards?: Rewards } {
  const def = c.battles.get(b.battleId)!;
  let { xpEach, money, drops } = def.reward;
  if (def.randomGroup)
    for (const unit of b.units)
      if ("enemyId" in unit.source) {
        const mob = c.enemies.get(unit.source.enemyId)!;
        xpEach += mob.xp!;
        money += mob.money!;
      }
  const win = result === "win";
  const growth: string[] = [];
  for (const u of b.units) {
    if (!("actorId" in u.source)) continue;
    const id = u.source.actorId,
      actor = w.actors[id];
    const prior = profile(c, id, actor);
    const modern = c.mountain;
    const earned =
      win && (!modern || (u.hp > 0 && prior.nextXp !== undefined)) ? xpEach : 0;
    const xp = actor.xp + earned;
    const up =
      modern &&
      win &&
      u.hp > 0 &&
      prior.nextXp !== undefined &&
      xp >= prior.nextXp;
    if (!Number.isSafeInteger(xp)) throw Error("经验超出范围");
    w.actors[id] = {
      ...actor,
      ...(up ? { level: prior.level + 1 } : {}),
      hp:
        result === "lose" || !b.units.some((v) => ally(v) && v.hp > 0)
          ? Math.max(1, u.hp)
          : u.hp,
      mp: u.mp,
      xp,
    };

    const next = profile(c, id, w.actors[id]);
    w.actors[id].hp = Math.min(w.actors[id].hp, next.stats.maxHp);
    w.actors[id].mp = Math.min(w.actors[id].mp, next.stats.maxMp);
    if (next.level > prior.level) {
      if (modern) {
        w.actors[id].hp = next.stats.maxHp;
        w.actors[id].mp = next.stats.maxMp;
      }
      growth.push(u.name + "升至 " + next.level + " 级");
      for (const skill of next.skills)
        if (!prior.skills.includes(skill))
          growth.push(
            (modern ? u.name : "") + "习得" + c.skills.get(skill)!.name,
          );
    }
  }
  if (!win)
    return {
      message:
        result === "lose"
          ? "战败 · 倒地队员恢复至 1 HP"
          : "已撤退 · 未获得奖励",
    };
  w.money += money;
  if (!Number.isSafeInteger(w.money)) throw Error("金钱超出范围");
  const items: Rewards["items"] = [];
  const lines = [
    "胜利",
    "存活队员经验 +" + xpEach,
    "铜钱 +" + money,
    ...growth,
  ];
  const luck = Math.max(
    ...w.party.map((id) => profile(c, id, w.actors[id]).stats.luck ?? 0),
  );
  const chance = Math.max(0, Math.min(100, luck - 10)) / 101;
  const rolls = b.units.flatMap((u) => {
    const itemId =
      "enemyId" in u.source && c.enemies.get(u.source.enemyId)?.drop;
    return itemId ? [{ itemId, count: 1, chance }] : [];
  });
  for (const d of [...drops, ...rolls]) {
    if (random(w) >= d.chance) continue;
    const item = c.items.get(d.itemId)!;
    const old = w.bag[d.itemId] ?? 0;
    const take = Math.min(item.stackLimit - old, d.count);
    const existing = items.find((i) => i.id === d.itemId);
    if (existing) {
      existing.count += take;
      existing.missed += d.count - take;
    } else
      items.push({
        id: d.itemId,
        name: item.name,
        count: take,
        missed: d.count - take,
      });
    if (take) w.bag[d.itemId] = old + take;
    if (take) lines.push(item.name + " ×" + take);
    if (take < d.count)
      lines.push("背包已满，未拾取" + item.name + " ×" + (d.count - take));
  }
  return {
    message: lines.join(" · "),
    rewards: { xpEach, money, growth, items },
  };
}
export function beginBattle(
  c: Catalog,
  d: GameState,
  battleId: string,
  rest = false,
) {
  const w = d.world;
  const units: Unit[] = w.party.map((actorId) => {
    const a = c.actors.get(actorId)!,
      state = w.actors[actorId];
    const { stats, skills } = profile(c, actorId, state);
    return {
      unitId: "party:" + actorId,
      name: a.name,
      source: { actorId },
      stats,
      level: state.level,
      skills,
      hp: rest ? stats.maxHp : state.hp,
      mp: rest ? stats.maxMp : state.mp,
      guarding: false,
      effects: [],
    };
  });
  const def = c.battles.get(battleId)!;
  const ids = def.randomGroup
    ? Array.from(
        { length: 1 + Math.floor(random(w) * 3) },
        () => def.enemies[Math.floor(random(w) * def.enemies.length)],
      )
    : def.enemies;
  ids.forEach((enemyId, i) => {
    const { name, stats, skills, level, loot, immune } =
      c.enemies.get(enemyId)!;
    units.push({
      unitId: "enemy:" + i,
      name:
        name +
        (ids.filter((id) => id === enemyId).length > 1
          ? " " + ids.slice(0, i + 1).filter((id) => id === enemyId).length
          : ""),
      source: { enemyId },
      level,
      loot,
      immune,
      stats,
      skills,
      hp: stats.maxHp,
      mp: stats.maxMp,
      guarding: false,
      effects: [],
    });
  });
  const battle: BattleState = {
    battleId,
    units,
    round: 0,
    turnId: String(d.sequence),
    activeUnitId: "",
    order: [],
    log: [],
  };
  if (c.mountain) {
    battle.encounter = true;
    battle.activeUnitId = units[0].unitId;
    return { battle, outcome: undefined, message: "" };
  }
  const outcome = advance(c, w, battle);
  return {
    battle,
    outcome,
    message: outcome ? settle(c, w, battle, outcome).message : "",
  };
}
export function takeTurn(c: Catalog, d: GameState, cmd: BattleCommand) {
  if (d.flow.mode !== "battle" || d.flow.battle.turnId !== cmd.turnId)
    throw Error("回合已更新");
  const old = d.flow.battle;
  const b = {
    ...old,
    queued: old.queued && { ...old.queued },
    order: [...old.order],
    units: old.units.map((u) => ({ ...u })),
    log: [] as string[],
    turnId: String(d.sequence),
  };
  if (b.encounter) {
    if (
      cmd.targets.length ||
      !(
        cmd.actionId === "engage" ||
        (cmd.actionId === "flee" && c.battles.get(b.battleId)!.canFlee)
      )
    )
      throw Error("请先决定是否应战");
    const retreat = cmd.actionId === "flee";
    if (retreat && random(d.world) < 0.5) {
      return {
        beats: [],
        outcome: "flee" as const,
        message: "已撤退",
        rewards: undefined,
      };
    }
    b.encounter = false;
    const label = retreat ? "撤退失败，进入战斗" : "迎战";
    b.log.push(label);
    const beats: BattleBeat[] = [
      {
        actor: b.activeUnitId,
        action: "engage",
        retreatFailed: retreat,
        label,
        mp: active(b).mp,
        changes: [],
      },
    ];
    let outcome: Outcome | undefined;
    if (d.world.party.length > 1) {
      outcome = partyOutcome(b);
      if (!outcome) startPartyRound(b);
    } else outcome = advance(c, d.world, b, beats);
    d.flow = { ...d.flow, battle: b };
    return {
      beats,
      outcome,
      ...(outcome
        ? settle(c, d.world, b, outcome)
        : { message: label, rewards: undefined }),
    };
  }
  const u = active(b);
  const action = playerChoices(c, d.world, b).find(
    (a) =>
      a.id === cmd.actionId &&
      (a.id === "coop" || !a.disabled) &&
      hasTargets(a, cmd.targets),
  );
  if (!action) throw Error("无效的行动或目标");
  if (action.disabled) throw Error(action.hint ?? "无效的行动或目标");
  const beats: BattleBeat[] = [];
  let outcome: Outcome | undefined;
  if (b.queued) outcome = partyTurn(c, d.world, b, u, action, beats);
  else {
    if (action.id.startsWith("item:")) consume(d.world, action.id.slice(5));
    const existing = u.effects;
    perform(c, d.world, b, u, action, beats);
    finish(b, u, beats, existing);
    outcome = action.id === "flee" ? "flee" : advance(c, d.world, b, beats);
  }
  d.flow = { ...d.flow, battle: b };
  return {
    beats,
    outcome,
    ...(outcome
      ? settle(c, d.world, b, outcome)
      : { message: "", rewards: undefined }),
  };
}
export function battleView(
  c: Catalog,
  b: BattleState,
  w: World,
): Extract<GameView["panel"], { mode: "battle" }> {
  const options = b.encounter ? [] : playerChoices(c, w, b, true);
  // One action can have several rows, including unusable item targets.
  const counts = new Map<string, number>();
  for (const a of options) {
    if (a.pick && !a.disabled && a.cost <= Math.max(0, active(b).mp))
      counts.set(a.id, (counts.get(a.id) ?? 0) + 1);
  }
  return {
    mode: "battle",
    battleId: b.battleId,
    turnId: b.turnId,
    encounter: b.encounter,
    round: b.round,
    activeUnitId: b.activeUnitId,
    sealed: affected(active(b), "封"),
    log: b.log.slice(-5),
    units: b.units.map((u) => ({
      unitId: u.unitId,
      name: u.name,
      enemy: !ally(u),
      tags: condition(u),
      hp: u.hp,
      mp: u.mp,
      maxHp: u.stats.maxHp,
      maxMp: u.stats.maxMp,
    })),
    actions: b.encounter
      ? [
          { id: "engage", label: "战斗", targetIds: [], disabled: false },
          ...(c.battles.get(b.battleId)!.canFlee
            ? [{ id: "flee", label: "撤退", targetIds: [], disabled: false }]
            : []),
        ]
      : options.map((a) => ({
          disabled: a.disabled || a.cost > Math.max(0, active(b).mp),
          id: a.id,
          label: a.label,
          pick: a.pick && (counts.get(a.id) ?? 0) > 1,
          consumesWeapon: a.consumesWeapon,
          hint: a.hint ?? (a.restoreMp
            ? [
                a.effects[0]?.kind === "heal"
                  ? "生命 +" + a.effects[0].amount
                  : "",
                "真气 +" + a.restoreMp,
                a.spell?.cleanse ? "解毒" : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : a.spell
              ? [
                  a.spell.target === "allAllies"
                    ? "我方全体"
                    : a.spell.target === "allEnemies"
                      ? "敌方全体"
                      : "",
                  hint(a.spell),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : undefined),
          targetIds: a.targets.map((t) => t.unitId),
        })),
  };
}
