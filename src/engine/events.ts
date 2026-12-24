import type { Condition, EventDef } from "../content/types";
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
