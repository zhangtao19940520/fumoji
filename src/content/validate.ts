import type { ContentPack, Point, MapDef } from "./types";

export function open(map: MapDef, p: Point) {
  return (
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    map.blocked[p.y]?.[p.x] === "0"
  );
}

export function validate(c: ContentPack) {
  function check(value: unknown, path: string): asserts value {
    if (!value) throw new Error("内容校验失败 " + path);
  }
  function index<T, K extends keyof T>(list: T[], key: K) {
    const entries = new Map(list.map((x) => [x[key], x]));
    check(entries.size === list.length, "重复 " + String(key));
    return entries;
  }
  check(c.schemaVersion === 1, "/schemaVersion");
  const maps = index(c.maps, "mapId"),
    scenes = index(c.scenes, "sceneId"),
    events = index(c.events, "eventId");
  const items = index(c.items, "itemId"),
    shops = index(c.shops, "shopId");
  const skills = index(c.skills, "skillId");
  const actors = index(c.actors, "actorId"),
    battles = index(c.battles, "battleId"),
    enemies = index(c.enemies, "enemyId");
  check(scenes.has(c.entry.sceneId), "/entry/sceneId");
  check(
    c.entry.party.length && c.entry.party.every((id) => actors.has(id)),
    "/entry/party",
  );
  for (const actor of c.actors)
    check(actor.levels[0]?.minXp === 0, actor.actorId);
  for (const [key, url] of Object.entries(c.assets))
    check(key.trim() && url.trim(), "/assets/" + key);
  c.maps.forEach((m, i) => {
    if (m.imageKey !== undefined)
      check(Object.hasOwn(c.assets, m.imageKey), "/maps/" + i + "/imageKey");
    check(
      Number.isSafeInteger(m.width) &&
        m.width > 0 &&
        m.height > 0 &&
        m.blocked.length === m.height &&
        m.blocked.every((r) => r.length === m.width && /^[01]+$/.test(r)),
      "/maps/" + i + "/blocked",
    );
  });
  c.scenes.forEach((s, i) => {
    const path = "/scenes/" + i;
    const m = maps.get(s.mapId);
    check(m, path + "/mapId");
    const uniqueCells = (points: Point[]) =>
      new Set(points.map((p) => p.x + "," + p.y)).size === points.length;
    check(uniqueCells(s.objects), path + "/objects 重叠");
    check(uniqueCells([...s.exits, ...s.triggers]), path + " 出口或触发器重叠");
    for (const list of [s.objects, s.exits, s.triggers])
      check(
        new Set(list.map((o) => o.id)).size === list.length &&
          list.every((o) => o.id.trim()),
        path + " 标识重复或为空",
      );
    for (const o of s.objects)
      if (o.spriteKey !== undefined)
        check(
          Object.hasOwn(c.assets, o.spriteKey),
          path + "/objects/" + o.id + "/spriteKey",
        );
    const free = (p: Point) =>
      open(m, p) &&
      !s.objects.some((o) => o.solid && o.x === p.x && o.y === p.y);
    check(
      free(s.spawn) && Object.values(s.spawns).every(free),
      path + "/spawn",
    );
    s.objects.forEach((o, j) =>
      check(open(m, o) && events.has(o.interact), path + "/objects/" + j),
    );
    s.triggers.forEach((t, j) =>
      check(
        free(t) &&
          events.has(t.eventId) &&
          (!t.unlessFlag || c.flags.includes(t.unlessFlag)),
        path + "/triggers/" + j,
      ),
    );
    s.exits.forEach((e, j) => {
      const dest = scenes.get(e.to),
        key = path + "/exits/" + j;
      check(
        dest &&
          free(e) &&
          (!e.requiresFlag || c.flags.includes(e.requiresFlag)),
        key,
      );
      check(Object.hasOwn(dest.spawns, e.spawn), key + "/spawn");
    });
  });
  check(Object.values(c.variables).every(Number.isSafeInteger), "/variables");
  for (const e of c.events) {
    const node = (id: string) =>
      check(Object.hasOwn(e.nodes, id), e.eventId + "/nodes/" + id);
    node(e.start);
    for (const [id, n] of Object.entries(e.nodes)) {
      if ("delta" in n)
        check(Number.isSafeInteger(n.delta), e.eventId + "/" + id + "/delta");
      if (n.op === "branch" && "atLeast" in n.test)
        check(
          Number.isSafeInteger(n.test.atLeast),
          e.eventId + "/" + id + "/atLeast",
        );
      if ("next" in n) node(n.next);
      if (n.op === "choose") {
        check(
          n.options.length > 0 &&
            new Set(n.options.map((o) => o.id)).size === n.options.length,
          e.eventId + "/options",
        );
        n.options.forEach((o) => node(o.next));
      }
      if (n.op === "add")
        check(
          Object.hasOwn(c.variables, n.key),
          e.eventId + "/" + id + " 请先新建并选择变量",
        );
      if (n.op === "shop") check(shops.has(n.shopId), n.shopId);
      if (n.op === "transfer") {
        const dest = scenes.get(n.sceneId);
        check(
          dest && Object.hasOwn(dest.spawns, n.spawn),
          n.sceneId + "/" + n.spawn,
        );
      }
      if (n.op === "item") check(items.has(n.itemId), n.itemId);

      if (n.op === "flag")
        check(
          c.flags.includes(n.key),
          e.eventId + "/" + id + " 请先新建并选择标记",
        );
      if (n.op === "branch") {
        const t = n.test;
        check(
          "flag" in t
            ? c.flags.includes(t.flag)
            : "variable" in t
              ? Object.hasOwn(c.variables, t.variable)
              : items.has(t.itemId),
          e.eventId + "/test",
        );
        node(n.yes);
        node(n.no);
      }
      if (n.op === "item") node(n.failed);
      if (n.op === "battle") {
        check(battles.has(n.battleId), n.battleId);
        node(n.win);
        node(n.lose);
        node(n.flee);
      }
    }
  }
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const positive = (n: number) => nat(n) && n > 0;
  check(
    new Set(c.entry.party).size === c.entry.party.length && nat(c.entry.money),
    "/entry",
  );
  for (const item of c.items) {
    check(positive(item.stackLimit), item.itemId);
    if (item.kind === "gear")
      check(
        item.allowedActors.every((id) => actors.has(id)) &&
          Object.values(item.bonus).every(nat),
        item.itemId,
      );
    if (item.kind === "consumable") {
      const damage = item.effects[0]?.kind === "damage";
      check(
        item.effects.length &&
          (!damage || item.useIn === "battle") &&
          item.effects.every((e) =>
            e.kind === "heal"
              ? !damage && positive(e.amount)
              : damage && nat(e.power),
          ),
        item.itemId,
      );
    }
  }
  for (const [id, count] of Object.entries(c.entry.bag ?? {})) {
    const item = items.get(id);
    check(
      item &&
        item.kind !== "quest" &&
        positive(count) &&
        count <= item.stackLimit,
      "/entry/bag/" + id,
    );
  }
  for (const shop of c.shops) {
    const ids = new Set<string>();
    for (const { itemId, buy, sell } of shop.offers) {
      const item = items.get(itemId);
      check(
        item &&
          item.kind !== "quest" &&
          !ids.has(itemId) &&
          (buy !== undefined || sell !== undefined) &&
          (buy === undefined || nat(buy)) &&
          (sell === undefined || nat(sell)),
        shop.shopId + "/" + itemId,
      );
      ids.add(itemId);
    }
  }
  for (const s of c.skills)
    check(
      nat(s.mpCost) &&
        s.effects.length &&
        s.effects.every((e) =>
          e.kind === "heal" ? positive(e.amount) : nat(e.power),
        ),
      s.skillId,
    );
  for (const a of c.actors)
    a.levels.forEach((l, i) => {
      check(
        l.level === i + 1 &&
          nat(l.minXp) &&
          (!i || l.minXp > a.levels[i - 1].minXp) &&
          l.learn.every((id) => skills.has(id)),
        a.actorId,
      );
    });
  for (const stats of [
    ...c.actors.flatMap((a) => a.levels),
    ...c.enemies.map((e) => e.stats),
  ])
    check(
      positive(stats.maxHp) &&
        [stats.maxMp, stats.attack, stats.defense, stats.speed].every(nat),
      "stats",
    );
  for (const e of c.enemies) {
    check(
      e.skills.every((id) => skills.has(id)) &&
        e.actions.some((a) => a.action === "basic") &&
        e.actions.every(
          (a) =>
            positive(a.weight) &&
            (a.action === "basic" || e.skills.includes(a.action.skillId)),
        ) &&
        positive(e.actions.reduce((n, a) => n + a.weight, 0)),
      e.enemyId,
    );
  }
  for (const b of c.battles) {
    const { xpEach, money, drops } = b.reward;
    check(
      b.enemies.length &&
        b.enemies.every((id) => enemies.has(id)) &&
        nat(xpEach) &&
        nat(money),
      b.battleId,
    );
    for (const d of drops) {
      const item = items.get(d.itemId);
      check(
        item &&
          item.kind !== "quest" &&
          positive(item.stackLimit) &&
          positive(d.count) &&
          d.chance >= 0 &&
          d.chance <= 1,
        b.battleId + "/drops",
      );
    }
  }
  return {
    maps,
    scenes,
    events,
    actors,
    items,
    battles,
    enemies,
    skills,
    shops,
  };
}
export type Catalog = ReturnType<typeof validate>;
