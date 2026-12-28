import { random } from "./random";
import { describeSkill } from "./magic";
import { offers, trade, type ShopCommand } from "./shop";
import {
  initialActor,
  canUse,
  profile,
  manage,
  describe,
  itemCategory,
  gearInfo,
  gearChoices,
  slots,
  type PartyCommand,
} from "./party";
import {
  battleView,
  takeTurn,
  type BattleBeat,
  type Rewards,
  type BattleCommand,
} from "./battle";
import type { ContentPack, Facing, Point } from "../content/types";
import { validate, eventCell } from "../content/validate";
import { interpret } from "./events";
import { facingTarget, move, objectVisible, offsets } from "./explore";
import type { GameState, GameView, Flow } from "./state";

export type Command =
  | ShopCommand
  | PartyCommand
  | BattleCommand
  | { type: "move"; direction: Facing }
  | { type: "interact" }
  | { type: "advance"; promptId: string }
  | { type: "choose"; promptId: string; optionId: string };
export type Replay = {
  beats: BattleBeat[];
  rewards?: Rewards;
  outcome?: "win" | "lose" | "flee";
};
type Result =
  | { ok: true; state: GameState; message: string; replay?: Replay }
  | { ok: false; reason: string };

export function createGame(pack: ContentPack) {
  const catalog = validate(pack);
  const { maps, scenes, events, actors } = catalog;
  const entry = pack.entry;
  function visibleScene(w: GameState["world"]) {
    const s = scenes.get(w.sceneId)!;
    const objects = s.objects.filter((o) => objectVisible(o, w.flags));
    const triggers = s.triggers.filter(
      (t) => !t.unlessFlag || !w.flags.includes(t.unlessFlag),
    );
    return s.objects.length === objects.length &&
      triggers.length === s.triggers.length
      ? s
      : { ...s, objects, triggers };
  }
  function start(seed = 1): GameState {
    const scene = scenes.get(entry.sceneId)!;
    return {
      sequence: 0,
      flow: { mode: "explore" },
      world: {
        sceneId: scene.sceneId,
        position: { ...scene.spawn },
        facing: "right",
        party: [...entry.party],
        money: entry.money,
        bag: { ...entry.bag },
        flags: [],
        variables: { ...pack.variables },
        rng: { algorithm: "lcg32", state: seed >>> 0 },
        actors: Object.fromEntries(
          entry.party.map((id) => [id, initialActor(catalog, id)]),
        ),
      },
    };
  }
  function waiting(flow: Extract<Flow, { mode: "dialogue" }>) {
    const frame = flow.stack[flow.stack.length - 1];
    const event = events.get(frame.eventId)!;
    const node = event.nodes[frame.nodeId];
    if (node.op !== "say" && node.op !== "choose") throw Error("无效对话节点");
    return { event, node };
  }
  function step(state: GameState, cmd: Command): Result {
    const { world, flow } = state;
    const scene = visibleScene(world);
    const w = {
      ...world,
      variables: { ...world.variables },
      actors: { ...world.actors },
      rng: { ...world.rng },
      bag: { ...world.bag },
    };
    const draft = { world: w, sequence: state.sequence + 1, flow };
    let message = "";
    let replay: Replay | undefined;
    function begin(eventId: string) {
      const event = events.get(eventId)!;
      message = interpret(draft, event, event.start, catalog);
    }
    const map = maps.get(scene.mapId)!;
    const table = scene.encounter;
    const rollOnAttempt = table?.rollOnAttempt;
    function encounterAt(point: Point) {
      const matches = (p: Point) => p.x === point.x && p.y === point.y;
      if (
        !table ||
        (table.requiresAny &&
          !table.requiresAny.some((flag) => w.flags.includes(flag))) ||
        eventCell(map, point) ||
        scene.exits.some(matches) ||
        scene.triggers.some(matches) ||
        (!rollOnAttempt && scene.objects.some(matches))
      )
        return false;
      if (random(w) < table.chance) {
        begin(
          table.events[
            table.alternateFlag && w.flags.includes(table.alternateFlag) ? 1 : 0
          ],
        );
      }
      return true;
    }
    try {
      if (cmd.type === "trade" || cmd.type === "closeShop") {
        if (
          flow.mode !== "shop" ||
          cmd.shopId !== flow.shopId ||
          cmd.revision !== state.sequence
        )
          throw Error("商店已更新");
        if (cmd.type === "trade") message = trade(catalog, w, cmd);
        else {
          const frame = flow.stack.at(-1)!;
          const event = events.get(frame.eventId)!;
          const node = event.nodes[frame.nodeId];
          if (node.op !== "shop") throw Error("无效商店节点");
          message = interpret(draft, event, node.next, catalog);
        }
      } else if (cmd.type === "battleAction") {
        if (flow.mode !== "battle") throw Error("当前没有战斗");
        const result = takeTurn(catalog, draft, cmd);
        replay = {
          beats: result.beats,
          rewards: result.rewards,
          outcome: result.outcome,
        };
        if (result.outcome) {
          const frame = flow.stack.at(-1)!;
          const event = events.get(frame.eventId)!;
          const node = event.nodes[frame.nodeId];
          if (node.op !== "battle") throw Error("无效战斗节点");
          const next = interpret(draft, event, node[result.outcome], catalog);
          message = [result.message, next].filter(Boolean).join(" · ");
        }
      } else if (cmd.type === "advance" || cmd.type === "choose") {
        if (flow.mode !== "dialogue" || flow.promptId !== cmd.promptId)
          return { ok: false, reason: "对话已更新" };
        const { node, event } = waiting(flow);
        const next =
          node.op === "say" && cmd.type === "advance"
            ? node.next
            : node.op === "choose" && cmd.type === "choose"
              ? node.options.find((o) => o.id === cmd.optionId)?.next
              : undefined;
        if (!next) return { ok: false, reason: "无效的对话操作" };
        message = interpret(draft, event, next, catalog);
      } else {
        if (flow.mode !== "explore")
          return { ok: false, reason: "请先完成当前操作" };
        if (
          cmd.type === "cast" ||
          cmd.type === "equip" ||
          cmd.type === "unequip" ||
          cmd.type === "useItem"
        )
          message = manage(catalog, w, cmd);
        else if (cmd.type === "interact") {
          const [dx, dy] = offsets[w.facing];
          const ahead = { x: w.position.x + dx, y: w.position.y + dy };
          const obj = facingTarget(scene, w.position, w.facing);
          if (
            !obj &&
            scene.exits.some((e) => e.x === ahead.x && e.y === ahead.y)
          )
            return step(state, { type: "move", direction: w.facing });
          if (obj) begin(obj.interact);
          else if (!rollOnAttempt || !encounterAt(ahead))
            return { ok: false, reason: "请靠近并面向交谈对象" };
        } else {
          w.facing = cmd.direction;
          const [dx, dy] = offsets[w.facing];
          const ahead = { x: w.position.x + dx, y: w.position.y + dy };
          const result = move(map, scene, w.position, cmd.direction, w.flags);
          if (result.reason) {
            message = result.reason;
            if (rollOnAttempt) encounterAt(ahead);
          } else if (result.exit?.eventId) {
            begin(result.exit.eventId);
          } else if (result.exit) {
            w.sceneId = result.exit.to;
            const change =
              result.exit.setFlag ??
              scenes.get(w.sceneId)!.encounter?.poolSwitch;
            if (change) {
              const flags = new Set(w.flags);
              if (change.value) flags.add(change.flag);
              else flags.delete(change.flag);
              w.flags = [...flags];
            }
            w.position = {
              ...scenes.get(w.sceneId)!.spawns[result.exit.spawn],
            };
          } else {
            w.position = result.position;
            const trigger = scene.triggers.find(
              (t) => t.x === w.position.x && t.y === w.position.y,
            );
            if (trigger) begin(trigger.eventId);
            else encounterAt(w.position);
          }
        }
      }
      return { ok: true, state: draft, message, replay };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "事件执行失败",
      };
    }
  }
  function project({ world: w, flow, sequence }: GameState) {
    const scene = visibleScene(w);
    let panel: GameView["panel"];
    if (flow.mode === "dialogue") {
      const { event, node } = waiting(flow);
      panel = {
        mode: "dialogue",
        promptId: flow.promptId,
        eventId: event.eventId,
        nodeId: flow.stack.at(-1)!.nodeId,
        text: node.text,
        speaker: node.op === "say" ? node.speaker : undefined,
        options:
          node.op === "choose"
            ? node.options.map(({ id, label }) => ({ id, label }))
            : [],
      };
    } else if (flow.mode === "battle")
      panel = battleView(catalog, flow.battle, w);
    else if (flow.mode === "explore") panel = { mode: "explore" };
    else
      panel = {
        mode: "shop",
        shopId: flow.shopId,
        revision: sequence,
        offers: offers(catalog, w, flow.shopId),
      };
    const view: GameView = {
      panel,
      sceneName: scene.name,
      position: { ...w.position },
      facing: w.facing,
      canSave: scene.allowSave && flow.mode === "explore",
      money: w.money,
      bag: Object.entries(w.bag).map(([itemId, count]) => {
        const item = catalog.items.get(itemId)!;
        const allowed = w.party.filter((id) =>
          item.kind === "gear"
            ? item.allowedActors.includes(id) &&
              w.actors[id].gear[item.slot] !== itemId
            : item.kind === "consumable" &&
              canUse(
                item,
                w.actors[id],
                profile(catalog, id, w.actors[id]).stats,
              ),
        );
        return {
          itemId,
          count,
          kind: item.kind,
          name: item.name,
          description: describe(item),
          category: itemCategory(item),
          allowed,
          ...gearInfo(catalog, item),
        };
      }),
      party: w.party.map((id) => {
        const actor = actors.get(id)!,
          { xp } = w.actors[id];
        const { hp, mp } =
          (flow.mode === "battle"
            ? flow.battle.units.find(
                (u) => "actorId" in u.source && u.source.actorId === id,
              )
            : undefined) ?? w.actors[id];
        const { stats, level, nextXp, skills } = profile(
          catalog,
          id,
          w.actors[id],
        );
        const slotIds = (Object.keys(slots) as (keyof typeof slots)[]).filter(
          (slot) => catalog.mountain || (slot !== "head" && slot !== "feet"),
        );
        const equipment = slotIds.map((slot) => {
          const itemId = w.actors[id].gear[slot];
          const item = itemId ? catalog.items.get(itemId) : undefined;
          return {
            itemId,
            slot,
            label: slots[slot],
            name: item?.name,
            description: item ? describe(item) : undefined,
          };
        });
        const learned = new Set(skills);
        const skillBook: GameView["party"][number]["skillBook"] = skills.map(
          (key) => describeSkill(catalog.skills.get(key)!, catalog.mountain),
        );
        for (const { level: unlockLevel, learn } of actor.levels) {
          for (const key of learn) {
            if (learned.has(key)) continue;
            learned.add(key);
            skillBook.push({
              ...describeSkill(catalog.skills.get(key)!, catalog.mountain),
              unlockLevel,
            });
          }
        }
        return {
          actorId: id,
          name: actor.name,
          hp,
          mp,
          xp,
          ...stats,
          baseStats: profile(catalog, id, { ...w.actors[id], gear: {} }).stats,
          level,
          nextXp,
          remedies: skills.flatMap((key) => {
            const s = catalog.skills.get(key)!;
            const heal = s.effects.find((e) => e.kind === "heal");
            return heal && catalog.mountain
              ? [{ id: key, name: s.name, cost: s.mpCost, amount: heal.amount }]
              : [];
          }),
          skills: skills.map((s) => catalog.skills.get(s)!.name),
          skillBook,
          gearChoices:
            flow.mode === "explore" ? gearChoices(catalog, w, id, stats) : [],
          equipment,
        };
      }),
    };
    return { view, scene, map: maps.get(scene.mapId)! };
  }
  return { start, step, project };
}
