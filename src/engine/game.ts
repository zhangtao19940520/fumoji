import { offers, trade, type ShopCommand } from "./shop";
import { profile, manage, describe, slots, type PartyCommand } from "./party";
import {
  battleView,
  takeTurn,
  type BattleBeat,
  type Rewards,
  type BattleCommand,
} from "./battle";
import type { ContentPack, Facing } from "../content/types";
import { validate } from "../content/validate";
import { interpret } from "./events";
import { move, offsets } from "./explore";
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
          entry.party.map((id) => {
            const level = actors.get(id)!.levels[0];
            return [
              id,
              {
                xp: 0,
                hp: level.maxHp,
                mp: level.maxMp,
                gear: {},
                extraSkills: [],
              },
            ];
          }),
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
    const scene = scenes.get(world.sceneId)!;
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
          cmd.type === "equip" ||
          cmd.type === "unequip" ||
          cmd.type === "useItem"
        )
          message = manage(catalog, w, cmd);
        else if (cmd.type === "interact") {
          const [dx, dy] = offsets[w.facing];
          const obj = scene.objects.find(
            (o) => o.x === w.position.x + dx && o.y === w.position.y + dy,
          );
          if (!obj) return { ok: false, reason: "请靠近并面向交谈对象" };
          begin(obj.interact);
        } else {
          w.facing = cmd.direction;
          const result = move(
            maps.get(scene.mapId)!,
            scene,
            w.position,
            cmd.direction,
            w.flags,
          );
          if (result.reason) message = result.reason;
          else if (result.exit) {
            w.sceneId = result.exit.to;
            w.position = {
              ...scenes.get(w.sceneId)!.spawns[result.exit.spawn],
            };
          } else {
            w.position = result.position;
            const trigger = scene.triggers.find(
              (t) =>
                t.x === w.position.x &&
                t.y === w.position.y &&
                (!t.unlessFlag || !w.flags.includes(t.unlessFlag)),
            );
            if (trigger) begin(trigger.eventId);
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
    const scene = scenes.get(w.sceneId)!;
    let panel: GameView["panel"];
    if (flow.mode === "dialogue") {
      const { node } = waiting(flow);
      panel = {
        mode: "dialogue",
        promptId: flow.promptId,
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
              item.useIn !== "battle" &&
              w.actors[id].hp > 0 &&
              w.actors[id].hp < profile(catalog, id, w.actors[id]).stats.maxHp,
        );
        return {
          itemId,
          count,
          kind: item.kind,
          name: item.name,
          description: describe(item),
          allowed,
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
        const equipment = (Object.keys(slots) as (keyof typeof slots)[]).map(
          (slot) => {
            const itemId = w.actors[id].gear[slot];
            const item = itemId ? catalog.items.get(itemId) : undefined;
            return {
              itemId,
              slot,
              label: slots[slot],
              name: item?.name,
              description: item ? describe(item) : undefined,
            };
          },
        );
        return {
          actorId: id,
          name: actor.name,
          hp,
          mp,
          xp,
          ...stats,
          level,
          nextXp,
          skills: skills.map((s) => catalog.skills.get(s)!.name),
          equipment,
        };
      }),
    };
    return { view, scene, map: maps.get(scene.mapId)! };
  }
  return { start, step, project };
}
