import { restoreCourtPosition } from "../content/court";
import type { ContentPack } from "../content/types";
import { open, validate } from "../content/validate";
import { permanentAttributes, profile } from "../engine/party";
import { objectVisible } from "../engine/explore";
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
    const r = structuredClone(value) as SaveRecord;
    if (
      r.contentVersion === "mountain.pc.1" &&
      pack.contentVersion === "mountain.pc.2"
    ) {
      const a = r.world?.actors?.qing;
      check(
        a &&
          nat(a.xp) &&
          nat(a.hp) &&
          nat(a.mp) &&
          dictionary(a.gear) &&
          dictionary(r.world.bag),
      );
      const old = [0, 360, 900, 1440, 2280].filter((n) => n <= a.xp).length;
      check(r.summary?.level === old);
      if (!a.gear.weapon && r.world.bag.blade === 1) {
        delete r.world.bag.blade;
        a.gear.weapon = "blade";
      }
      const lampCount = r.world.flags.filter((id) =>
        /^lamp[1-8]$/.test(id),
      ).length;
      const wins =
        lampCount +
        Number(r.world.flags.includes("sword")) +
        r.world.flags.filter((id) => id.startsWith("cleared.")).length;
      a.level = Math.min(
        wins + 1,
        c.actors.get("qing")!.levels.filter((l) => l.minXp <= a.xp).length,
      );
      const { stats } = profile(c, "qing", a);
      const oldHp = 28 + (old - 1) * 4 + (a.gear.accessory ? 8 : 0),
        oldMp = 6 + (old - 1) * 2;
      check(a.hp <= oldHp && a.mp <= oldMp);
      a.hp = Math.ceil((a.hp * stats.maxHp) / oldHp);
      a.mp = Math.ceil((a.mp * stats.maxMp) / oldMp);
      r.summary.level = a.level;
      r.contentVersion = pack.contentVersion;
    }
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
      if (scene?.mapId === "1-1" && nat(w.position.x) && nat(w.position.y))
        w.position = restoreCourtPosition(w.position);
      check(
        scene?.allowSave &&
          nat(w.position.x) &&
          nat(w.position.y) &&
          (open(c.maps.get(scene.mapId)!, w.position) ||
            (scene.scriptedLanding?.x === w.position.x &&
              scene.scriptedLanding.y === w.position.y)),
      );
      check(
        !scene.objects.some(
          (o) =>
            o.solid &&
            objectVisible(o, w.flags) &&
            o.x === w.position.x &&
            o.y === w.position.y,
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
      if (
        pack.contentVersion === "mountain.pc.2" &&
        pack.flags.includes("F202")
      ) {
        const joined = w.flags.includes("F202");
        check(
          w.party[0] === "qing" &&
            joined === w.party.includes("mei") &&
            joined === Object.hasOwn(w.actors, "mei"),
        );
        check(!joined || w.flags.includes("descended"));
        check(!w.flags.includes("descended") || w.flags.includes("complete"));
        check(!w.flags.includes("basketChecked") || joined);
        check(!w.flags.includes("F203") || joined);
        check(!w.flags.includes("F204") || w.flags.includes("F203"));
        check(!w.flags.includes("villageDone") || w.flags.includes("F204"));
        check(!w.flags.includes("F206") || w.flags.includes("F205"));
        check(!w.flags.includes("F207") || w.flags.includes("F206"));
        check(w.flags.includes("F201") === (w.bag["老孟情书"] === 1));
      }
      for (const [id, a] of Object.entries(w.actors)) {
        check(
          c.actors.has(id) &&
            nat(a.xp) &&
            unique(a.extraSkills) &&
            a.extraSkills.every((k) => c.skills.has(k)) &&
            dictionary(a.gear),
        );
        if (a.permanent !== undefined) {
          check(
            c.mountain &&
              dictionary(a.permanent) &&
              Object.entries(a.permanent).every(
                ([key, n]) =>
                  permanentAttributes.some((attribute) => attribute === key) &&
                  nat(n) &&
                  n <= (key === "spirit" ? 99 : 999),
              ),
          );
        }
        if (c.mountain) {
          check(
            c.actors
              .get(id)!
              .levels.some((l) => a.level === l.level && a.xp >= l.minXp),
          );
        } else check(a.level === undefined);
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
          nat(a.hp) &&
            a.hp <= stats.maxHp &&
            (c.mountain ? Number.isSafeInteger(a.mp) : nat(a.mp)) &&
            a.mp <= stats.maxMp,
        );
      }
      const leader = w.party[0];
      check(
        r.summary.sceneName === scene.name &&
          r.summary.leaderName === c.actors.get(leader)!.name &&
          r.summary.level === profile(c, leader, w.actors[leader]).level,
      );
      if (
        typeof r.thumbnail !== "string" ||
        r.thumbnail.length > 150000 ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(r.thumbnail)
      )
        delete r.thumbnail;
      return r;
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
