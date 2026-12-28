import type { Condition, EventDef } from "../content/types";
import { profile, initialActor } from "./party";
import { beginBattle } from "./battle";
import type { Catalog } from "../content/validate";
import type { GameState, World } from "./state";

function matches(world: World, test: Condition) {
  if ("flag" in test) return world.flags.includes(test.flag) === test.equals;
  if ("variable" in test) return world.variables[test.variable] >= test.atLeast;
  return (world.bag[test.itemId] ?? 0) >= test.atLeast;
}

// Mutate only the command's draft. Errors discard the entire draft.
export function interpret(
  draft: GameState,
  event: EventDef,
  start: string,
  catalog: Catalog,
) {
  const { scenes, items } = catalog;
  let message = "";
  const w = draft.world;
  let id = start;
  for (let budget = 256; budget > 0; budget--) {
    const n = event.nodes[id];
    switch (n.op) {
      case "say":
      case "choose":
        draft.flow = {
          mode: "dialogue",
          stack: [{ eventId: event.eventId, nodeId: id }],
          promptId: String(draft.sequence),
        };
        return message;
      case "branch":
        id = matches(w, n.test) ? n.yes : n.no;
        break;
      case "flag": {
        const flags = new Set(w.flags);
        if (n.value) flags.add(n.key);
        else flags.delete(n.key);
        w.flags = [...flags].sort();
        id = n.next;
        break;
      }
      case "join": {
        if (!w.party.includes(n.actorId)) {
          w.actors[n.actorId] ??= initialActor(catalog, n.actorId);
          w.party = [...w.party, n.actorId];
        }
        id = n.next;
        break;
      }
      case "rest": {
        for (const member of n.party ? w.party : w.party.slice(0, 1)) {
          const actor = w.actors[member];
          const { maxHp, maxMp } = profile(catalog, member, actor).stats;
          w.actors[member] = {
            ...actor,
            hp: maxHp,
            mp: n.restoreMp ? maxMp : actor.mp,
          };
        }
        id = n.next;
        break;
      }
      case "money": {
        const balance = w.money + n.delta;
        if (!Number.isSafeInteger(balance) || balance < 0)
          throw Error("金钱超出范围");
        w.money = balance;
        id = n.next;
        break;
      }
      case "add": {
        const value = w.variables[n.key] + n.delta;
        if (!Number.isSafeInteger(value)) throw Error("变量超出范围");
        w.variables[n.key] = value;
        id = n.next;
        break;
      }
      case "item": {
        const count = (w.bag[n.itemId] ?? 0) + n.delta;
        if (
          !Number.isSafeInteger(count) ||
          count < 0 ||
          count > items.get(n.itemId)!.stackLimit
        ) {
          id = n.failed;
          break;
        }
        if (count) w.bag[n.itemId] = count;
        else delete w.bag[n.itemId];
        id = n.next;
        break;
      }
      case "transfer":
        w.sceneId = n.sceneId;
        w.position = { ...scenes.get(n.sceneId)!.spawns[n.spawn] };
        id = n.next;
        break;
      case "end":
        draft.flow = { mode: "explore" };
        return message;
      case "battle": {
        const result = beginBattle(catalog, draft, n.battleId, n.restBefore);
        if (result.outcome) {
          message = result.message;
          id = n[result.outcome];
          break;
        }
        draft.flow = {
          mode: "battle",
          stack: [{ eventId: event.eventId, nodeId: id }],
          battle: result.battle,
        };
        return message;
      }
      case "shop":
        draft.flow = {
          mode: "shop",
          shopId: n.shopId,
          stack: [{ eventId: event.eventId, nodeId: id }],
        };
        return message;
    }
  }
  throw Error("事件执行超限 " + event.eventId + "/" + id);
}
