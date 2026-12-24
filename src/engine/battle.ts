import { profile, consume } from "./party";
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
};

function random(w: World) {
  w.rng.state = (Math.imul(1664525, w.rng.state) + 1013904223) >>> 0;
  return w.rng.state / 4294967296;
}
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
  ) {
    if (!includeDisabled && cost > u.mp) return;
    const pool =
      target === "self"
        ? [u]
        : target === "ally"
          ? living.filter((t) => ally(t) === ally(u))
          : foes;
    for (const targets of target === "allEnemies"
      ? [pool]
      : pool.map((t) => [t])) {
      const suffix =
        pool.length > 1 && targets.length === 1 ? " · " + targets[0].name : "";
      actions.push({ id, label: label + suffix, targets, cost, effects });
    }
  }
  add("basic", "攻击", "enemy", 0, [{ kind: "damage", power: 0 }]);
  for (const id of u.skills) {
    const s = c.skills.get(id)!;
    add(
      "skill:" + id,
      s.name + (s.mpCost ? " " + s.mpCost + " MP" : ""),
      s.target,
      s.mpCost,
      s.effects,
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
    if (c.battles.get(b.battleId)!.canFlee)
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
      const item = c.items.get(id)!;
      if (item.kind !== "consumable" || item.useIn === "field") continue;
      const heal = item.effects[0].kind === "heal";
      for (const t of living) {
        if (ally(t) !== heal) continue;
        const disabled = heal && t.hp >= t.stats.maxHp;
        if (disabled && !includeDisabled) continue;
        const suffix =
          living.filter((v) => ally(v) === heal).length > 1
            ? " · " + t.name
            : "";
        actions.push({
          id: "item:" + id,
          label: item.name + " ×" + count + suffix,
          targets: [t],
          cost: 0,
          effects: item.effects,
          disabled,
        });
      }
    }
  }
  return actions;
}

export type BattleBeat = {
  actor: string;
  action: string;
  label: string;
  mp: number;
  changes: { target: string; delta: number }[];
};

function perform(b: BattleState, u: Unit, a: Action, beats?: BattleBeat[]) {
  u.mp -= a.cost;
  const changes: BattleBeat["changes"] = [];
  beats?.push({
    actor: u.unitId,
    action: a.id,
    label: a.label,
    mp: u.mp,
    changes,
  });
  if (a.id === "guard") {
    u.guarding = true;
    b.log.push(u.name + " 进入防御");
  }
  for (const t of a.targets)
    for (const e of a.effects) {
      const before = t.hp;
      if (e.kind === "heal") t.hp = Math.min(t.stats.maxHp, t.hp + e.amount);
      else {
        const raw = u.stats.attack + e.power - t.stats.defense;
        t.hp = Math.max(
          0,
          t.hp - Math.max(1, Math.floor(raw / (t.guarding ? 2 : 1))),
        );
      }
      changes.push({ target: t.unitId, delta: t.hp - before });
      b.log.push(
        u.name +
          " · " +
          a.label.split(" ")[0] +
          " → " +
          t.name +
          " " +
          (t.hp >= before ? "+" : "") +
          (t.hp - before),
      );
    }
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
  const pool = c.enemies
    .get(u.source.enemyId)!
    .actions.map(({ action, weight }) => {
      const id = action === "basic" ? "basic" : "skill:" + action.skillId;
      return { weight, options: legal.filter((a) => a.id === id) };
    })
    .filter((row) => row.options.length);
  let roll = random(w) * pool.reduce((sum, row) => sum + row.weight, 0);
  const { options } = pool.find((row) => (roll -= row.weight) < 0)!;
  perform(b, u, options[Math.floor(random(w) * options.length)], beats);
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
    if (!living.some(ally)) return "lose";
    if (living.every(ally)) return "win";
    if (!b.order.length) {
      b.round++;
      b.order = living
        .sort((a, z) => z.stats.speed - a.stats.speed)
        .map((u) => u.unitId);
    }
    b.activeUnitId = b.order.shift()!;
    const u = active(b);
    if (!u.hp) continue;
    u.guarding = false;
    if (ally(u)) return;
    enemyAct(c, w, b, u, beats);
  }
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
  const { xpEach, money, drops } = c.battles.get(b.battleId)!.reward;
  const win = result === "win";
  const growth: string[] = [];
  for (const u of b.units) {
    if (!("actorId" in u.source)) continue;
    const id = u.source.actorId,
      actor = w.actors[id];
    const xp = actor.xp + (win ? xpEach : 0);
    if (!Number.isSafeInteger(xp)) throw Error("经验超出范围");
    w.actors[id] = {
      ...actor,
      hp: result === "lose" ? Math.max(1, u.hp) : u.hp,
      mp: u.mp,
      xp,
    };
    const prior = profile(c, id, actor);
    const next = profile(c, id, w.actors[id]);
    w.actors[id].hp = Math.min(w.actors[id].hp, next.stats.maxHp);
    w.actors[id].mp = Math.min(w.actors[id].mp, next.stats.maxMp);
    if (next.level > prior.level) {
      growth.push(u.name + "升至 " + next.level + " 级");
      for (const skill of next.skills)
        if (!prior.skills.includes(skill))
          growth.push("习得" + c.skills.get(skill)!.name);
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
  const lines = ["胜利", "每人经验 +" + xpEach, "铜钱 +" + money, ...growth];
  for (const d of drops) {
    if (random(w) >= d.chance) continue;
    const item = c.items.get(d.itemId)!;
    const old = w.bag[d.itemId] ?? 0;
    const take = Math.min(item.stackLimit - old, d.count);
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
      skills,
      hp: rest ? stats.maxHp : state.hp,
      mp: rest ? stats.maxMp : state.mp,
      guarding: false,
      effects: [],
    };
  });
  const ids = c.battles.get(battleId)!.enemies;
  ids.forEach((enemyId, i) => {
    const { name, stats, skills } = c.enemies.get(enemyId)!;
    units.push({
      unitId: "enemy:" + i,
      name: name + (ids.length > 1 ? " " + (i + 1) : ""),
      source: { enemyId },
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
    order: [...old.order],
    units: old.units.map((u) => ({ ...u })),
    log: [] as string[],
    turnId: String(d.sequence),
  };
  const u = active(b);
  const action = choices(c, b, u, d.world).find(
    (a) =>
      a.id === cmd.actionId &&
      a.targets.length === cmd.targets.length &&
      a.targets.every((t, i) => t.unitId === cmd.targets[i]),
  );
  if (!action) throw Error("无效的行动或目标");
  if (action.id.startsWith("item:")) consume(d.world, action.id.slice(5));
  const beats: BattleBeat[] = [];
  perform(b, u, action, beats);
  const outcome = action.id === "flee" ? "flee" : advance(c, d.world, b, beats);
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
  return {
    mode: "battle",
    turnId: b.turnId,
    round: b.round,
    activeUnitId: b.activeUnitId,
    log: b.log.slice(-5),
    units: b.units.map((u) => ({
      unitId: u.unitId,
      name: u.name,
      enemy: !ally(u),
      hp: u.hp,
      mp: u.mp,
      maxHp: u.stats.maxHp,
      maxMp: u.stats.maxMp,
    })),
    actions: choices(c, b, active(b), w, true).map((a) => ({
      disabled: a.disabled || a.cost > active(b).mp,
      id: a.id,
      label: a.label,
      targetIds: a.targets.map((t) => t.unitId),
    })),
  };
}
