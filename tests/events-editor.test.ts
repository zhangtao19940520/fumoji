import { it, expect } from "vitest";
import demo from "../content/demo.json";
import { checkPack } from "../src/editor/model";
import {
  trapped,
  makeEvent,
  layout,
  insert,
  routes,
  incoming,
  labels,
  type Op,
} from "../src/editor/eventModel";
import { createSession } from "../src/app/session";

function draft() {
  const pack = checkPack(structuredClone(demo)),
    event = makeEvent("story.test");
  pack.events.push(event);
  pack.variables.score = 0;
  return { pack, event };
}
it("每种节点都可插入、序列化并在双向连接中定位", () => {
  for (const op of Object.keys(labels) as Op[]) {
    const { pack, event } = draft();
    const id = insert(pack, event, "intro", 0, op);
    expect(incoming(event, id)).toEqual(["intro"]);
    expect(routes(event.nodes[id]).every((r) => r.to === "end")).toBe(true);
    expect(layout(event).detached).toEqual(op === "end" ? ["end"] : []);
    expect(checkPack(JSON.parse(JSON.stringify(pack)))).toEqual(pack);
  }
});
it("选项回路可布局，各路径可以独立重连", () => {
  const { pack, event: e } = draft();
  const c = insert(pack, e, "intro", 0, "choose");
  const b = insert(pack, e, c, 1, "battle");
  const reward = insert(pack, e, b, 0, "item");
  routes(e.nodes[b])[2].set("intro");
  routes(e.nodes[reward])[1].set(c);
  expect(routes(e.nodes[b]).map((r) => r.to)).toEqual([reward, "end", "intro"]);
  expect(routes(e.nodes[c]).map((r) => r.to)).toEqual(["end", b]);
  expect(layout(e).coords.size).toBe(5);
  expect(checkPack(pack)).toBe(pack);
});
it("试玩从事件入口开始，离开商店后继续原剧情且不改变内容包", async () => {
  const { pack, event: e } = draft();
  const shop = insert(pack, e, "intro", 0, "shop");
  insert(pack, e, shop, 0, "say");
  e.start = shop;
  const copy = structuredClone(pack);
  const session = createSession(
    pack,
    {
      async read() {
        throw Error("不应读档");
      },
      async write() {},
    },
    true,
    e.eventId,
  );
  await session.getState().boot();
  const panel = session.getState().view.panel;
  if (panel.mode !== "shop") throw Error("未打开商店");
  session
    .getState()
    .dispatch({
      type: "closeShop",
      shopId: panel.shopId,
      revision: panel.revision,
    });
  expect(session.getState().view.panel).toMatchObject({
    mode: "dialogue",
    text: "新对话",
  });
  expect(pack).toEqual(copy);
});
it("拦截无效数值与失效的分支目标", () => {
  const { pack, event: e } = draft();
  e.nodes.intro = { op: "add", key: "score", delta: 0.5, next: "end" };
  expect(() => checkPack(pack)).toThrow(/delta/);
  e.nodes.intro = {
    op: "branch",
    test: { variable: "score", atLeast: 1 },
    yes: "missing",
    no: "end",
  };
  expect(() => checkPack(pack)).toThrow(/missing/);
});
it("自动路径需要出口，允许对话回环和有出口的条件循环", () => {
  const e = makeEvent("story.loop");
  e.nodes.intro = {
    op: "branch",
    test: { flag: "ok", equals: true },
    yes: "intro",
    no: "intro",
  };
  expect(trapped(e)).toEqual(["intro"]);
  e.nodes.intro.no = "end";
  expect(trapped(e)).toEqual([]);
  e.nodes.intro = { op: "say", speaker: "旁白", text: "再见", next: "intro" };
  expect(trapped(e)).toEqual([]);
});
