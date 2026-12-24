import type { ContentPack } from "../content/types";
import { open, validate } from "../content/validate";
import { profile } from "../engine/party";
import type { GameState } from "../engine/state";
import type { SaveRecord, SaveSlot } from "./save";

function check(ok: unknown): asserts ok {
  if (!ok) throw Error("存档损坏，无法读取");
}
const nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
function dictionary(value: unknown) {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}
function unique(list: string[]) {
  return (
    Array.isArray(list) &&
    list.every((x) => typeof x === "string") &&
    new Set(list).size === list.length
  );
}

export function snapshots(pack: ContentPack) {
  const c = validate(pack);
  const versions = {
    saveVersion: 1,
    contentVersion: pack.contentVersion,
    rulesVersion: pack.rulesVersion,
  };
  function decode(value: unknown, slot: SaveSlot): SaveRecord {
    check(dictionary(value));
    const r = value as SaveRecord;
    if (
      r.saveVersion !== versions.saveVersion ||
      r.rulesVersion !== versions.rulesVersion ||
      r.contentVersion !== versions.contentVersion
    )
      throw Error("存档版本不兼容");
    try {
      check(
        r.slot === slot &&
          nat(r.revision) &&
          r.revision > 0 &&
          typeof r.savedAt === "string" &&
          Number.isFinite(Date.parse(r.savedAt)),
      );
      const w = r.world;
      const scene = c.scenes.get(w.sceneId);
      check(
        scene?.allowSave &&
          nat(w.position.x) &&
          nat(w.position.y) &&
          open(c.maps.get(scene.mapId)!, w.position),
      );
      check(
        !scene.objects.some(
          (o) => o.solid && o.x === w.position.x && o.y === w.position.y,
        ),
      );
      check(["up", "right", "down", "left"].includes(w.facing) && nat(w.money));
      check(
        w.rng.algorithm === "lcg32" &&
          nat(w.rng.state) &&
          w.rng.state <= 0xffffffff,
      );
      check(unique(w.flags) && w.flags.every((id) => pack.flags.includes(id)));
      check(
        dictionary(w.variables) &&
          Object.keys(w.variables).length ===
            Object.keys(pack.variables).length,
      );
      for (const id of Object.keys(pack.variables))
        check(Number.isSafeInteger(w.variables[id]));
      check(dictionary(w.bag));
      for (const [id, n] of Object.entries(w.bag)) {
        const item = c.items.get(id);
        check(item && nat(n) && n > 0 && n <= item.stackLimit);
      }
      check(
        dictionary(w.actors) &&
          unique(w.party) &&
          w.party.length &&
          w.party.every((id) => Object.hasOwn(w.actors, id)),
      );
      for (const [id, a] of Object.entries(w.actors)) {
        check(
          c.actors.has(id) &&
            nat(a.xp) &&
            unique(a.extraSkills) &&
            a.extraSkills.every((k) => c.skills.has(k)) &&
            dictionary(a.gear),
        );
        for (const [key, itemId] of Object.entries(a.gear)) {
          const item = c.items.get(itemId);
          check(
            item?.kind === "gear" &&
              item.slot === key &&
              item.allowedActors.includes(id),
          );
        }
        const { stats } = profile(c, id, a);
        check(
          nat(a.hp) && a.hp <= stats.maxHp && nat(a.mp) && a.mp <= stats.maxMp,
        );
      }
      const leader = w.party[0];
      check(
        r.summary.sceneName === scene.name &&
          r.summary.leaderName === c.actors.get(leader)!.name &&
          r.summary.level === profile(c, leader, w.actors[leader]).level,
      );
      return structuredClone(r);
    } catch {
      throw Error("存档损坏，无法读取");
    }
  }
  function capture(state: GameState, slot: SaveSlot, revision: number) {
    const { world, flow } = state;
    const scene = c.scenes.get(world.sceneId);
    if (flow.mode !== "explore" || !scene?.allowSave)
      throw Error("当前不可存档");
    const id = world.party[0];
    const summary = {
      sceneName: scene.name,
      leaderName: c.actors.get(id)!.name,
      level: profile(c, id, world.actors[id]).level,
    };
    return decode(
      {
        ...versions,
        slot,
        revision,
        world,
        summary,
        savedAt: new Date().toISOString(),
      },
      slot,
    );
  }
  return { capture, decode };
}
