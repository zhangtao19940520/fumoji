import type { ContentPack, EventDef, EventNode } from "../content/types";
export type Op = EventNode["op"];
export const labels: Record<Op, string> = {
  say: "对话",
  choose: "选项",
  branch: "条件",
  flag: "设置标记",
  join: "队员入队",
  rest: "恢复生命",
  money: "金钱增减",
  add: "变量增减",
  item: "物品增减",
  shop: "商店",
  battle: "战斗",
  transfer: "传送",
  end: "结束",
};
export function routes(n: EventNode) {
  const edge = (label: string, to: string, set: (v: string) => void) => ({
    label,
    to,
    set,
  });
  switch (n.op) {
    case "end":
      return [];
    case "choose":
      return n.options.map((o) => edge(o.label, o.next, (v) => (o.next = v)));
    case "branch":
      return [
        edge("成立", n.yes, (v) => (n.yes = v)),
        edge("不成立", n.no, (v) => (n.no = v)),
      ];
    case "battle":
      return [
        edge("胜利", n.win, (v) => (n.win = v)),
        edge("失败", n.lose, (v) => (n.lose = v)),
        edge("撤退", n.flee, (v) => (n.flee = v)),
      ];
    case "item":
      return [
        edge("成功", n.next, (v) => (n.next = v)),
        edge("失败", n.failed, (v) => (n.failed = v)),
      ];
    default:
      return [
        edge(n.op === "shop" ? "离店" : "继续", n.next, (v) => (n.next = v)),
      ];
  }
}
export function freshId(keys: string[], prefix: string) {
  let i = 1;
  while (keys.includes(prefix + i)) i++;
  return prefix + i;
}
export function makeEvent(id: string): EventDef {
  return {
    eventId: id,
    start: "intro",
    nodes: {
      intro: {
        op: "say",
        speaker: "旁白",
        text: "新的故事开始了。",
        next: "end",
      },
      end: { op: "end" },
    },
  };
}
function makeNode(p: ContentPack, op: Op, next: string): EventNode {
  switch (op) {
    case "say":
      return { op, speaker: "旁白", text: "新对话", next };
    case "choose":
      return {
        op,
        text: "请选择",
        options: ["是", "否"].map((label, i) => ({
          id: "opt" + (i + 1),
          label,
          next,
        })),
      };
    case "branch":
      return {
        op,
        test: { flag: p.flags[0] ?? "", equals: true },
        yes: next,
        no: next,
      };
    case "flag":
      return { op, key: p.flags[0] ?? "", value: true, next };
    case "join":
      return { op, actorId: p.actors[0]?.actorId ?? "", next };
    case "rest":
      return { op, next };
    case "money":
      return { op, delta: 1, next };
    case "add":
      return { op, key: Object.keys(p.variables)[0] ?? "", delta: 1, next };
    case "item":
      return {
        op,
        itemId: p.items[0]?.itemId ?? "",
        delta: 1,
        next,
        failed: next,
      };
    case "battle":
      return {
        op,
        battleId: p.battles[0]?.battleId ?? "",
        win: next,
        lose: next,
        flee: next,
      };
    case "shop":
      return { op, shopId: p.shops[0]?.shopId ?? "", next };
    case "transfer": {
      const s =
        p.scenes.find((a) => Object.keys(a.spawns).length) ?? p.scenes[0];
      return {
        op,
        sceneId: s.sceneId,
        spawn: Object.keys(s.spawns)[0] ?? "",
        next,
      };
    }
    case "end":
      return { op };
  }
}
// 插入时保留原来的去向，分支默认汇合至同一节点。
export function insert(
  p: ContentPack,
  e: EventDef,
  from: string,
  port: number,
  op: Op,
) {
  const id = freshId(Object.keys(e.nodes), op);
  const link = routes(e.nodes[from])[port];
  const next = link?.to ?? from;
  e.nodes[id] = makeNode(p, op, next);
  if (link) link.set(id);
  else {
    for (const [key, n] of Object.entries(e.nodes))
      if (key !== id) for (const r of routes(n)) if (r.to === from) r.set(id);
    if (e.start === from) e.start = id;
  }
  return id;
}
export function incoming(e: EventDef, id: string) {
  return Object.keys(e.nodes).filter((k) =>
    routes(e.nodes[k]).some((r) => r.to === id),
  );
}
export function layout(e: EventDef) {
  const coords = new Map<string, { x: number; y: number }>();
  let level = [e.start],
    x = 24,
    height = 0;
  const seen = new Set(level);
  function column(ids: string[]) {
    let y = 24;
    for (const id of ids) {
      coords.set(id, { x, y });
      y += 100 + routes(e.nodes[id]).length * 30;
    }
    height = Math.max(height, y);
    x += 254;
  }
  while (level.length) {
    column(level);
    const next: string[] = [];
    for (const id of level)
      for (const r of routes(e.nodes[id]))
        if (!seen.has(r.to) && Object.hasOwn(e.nodes, r.to)) {
          seen.add(r.to);
          next.push(r.to);
        }
    level = next;
  }
  const detached = Object.keys(e.nodes).filter((id) => !seen.has(id));
  if (detached.length) column(detached);
  return { coords, height, width: x - 42, detached };
}

// 从暂停点和结束节点反向搜索。存在出口的条件循环交给运行时判断。
export function trapped(e: EventDef) {
  const reverse = new Map<string, string[]>(),
    safe = new Set<string>();
  for (const [id, n] of Object.entries(e.nodes)) {
    if (["say", "choose", "battle", "shop", "end"].includes(n.op)) safe.add(id);
    for (const r of routes(n)) {
      const parents = reverse.get(r.to) ?? [];
      parents.push(id);
      reverse.set(r.to, parents);
    }
  }
  for (const id of safe)
    for (const parent of reverse.get(id) ?? []) safe.add(parent);
  return Object.keys(e.nodes).filter((id) => !safe.has(id));
}
