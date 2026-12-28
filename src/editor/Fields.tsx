import type { ContentPack, EventNode, Condition } from "../content/types";
import { freshId } from "./eventModel";

export function selectField(
  title: string,
  value: string,
  options: string[],
  set: (v: string) => void,
) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {!options.includes(value) && <option value="">请选择</option>}
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
export function Fields({
  pack: p,
  node,
  save,
}: {
  pack: ContentPack;
  node: EventNode;
  save: (n: EventNode) => void;
}) {
  const n = structuredClone(node);
  const put = (v: Partial<EventNode>) => save(Object.assign(n, v));
  const text = (
    title: string,
    value: string,
    set: (v: string) => void,
    multi = false,
  ) => (
    <label>
      {title}
      {multi ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <input value={value} onChange={(e) => set(e.target.value)} />
      )}
    </label>
  );
  const number = (title: string, value: number, set: (v: number) => void) => (
    <label>
      {title}
      <input
        type="number"
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
  const toggle = (title: string, value: boolean, set: (b: boolean) => void) => (
    <label>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />{" "}
      {title}
    </label>
  );
  const items = p.items.map((i) => i.itemId),
    vars = Object.keys(p.variables);
  switch (n.op) {
    case "say":
      return (
        <>
          {text("说话人", n.speaker, (speaker) => put({ speaker }))}
          {text("台词", n.text, (text) => put({ text }), true)}
        </>
      );
    case "choose":
      return (
        <>
          {text("问题", n.text, (text) => put({ text }), true)}
          {n.options.map((o, i) => (
            <div className="optionRow" key={o.id}>
              {text("选项 " + (i + 1), o.label, (v) => {
                o.label = v;
                save(n);
              })}
              <button
                disabled={n.options.length === 1}
                aria-label={"删除选项 " + (i + 1)}
                onClick={() => {
                  n.options.splice(i, 1);
                  save(n);
                }}
              >
                ×
              </button>
            </div>
          ))}
          <button
            onClick={() =>
              put({
                options: [
                  ...n.options,
                  {
                    id: freshId(
                      n.options.map((o) => o.id),
                      "opt",
                    ),
                    label: "新选项",
                    next: n.options[0].next,
                  },
                ],
              })
            }
          >
            ＋ 添加选项
          </button>
        </>
      );
    case "branch": {
      const t = n.test;
      const set = (test: Condition) => put({ test });
      return (
        <>
          {selectField(
            "条件类型",
            "flag" in t ? "标记" : "variable" in t ? "变量" : "物品",
            ["标记", "变量", "物品"],
            (v) =>
              set(
                v === "标记"
                  ? { flag: p.flags[0] ?? "", equals: true }
                  : v === "变量"
                    ? { variable: vars[0] ?? "", atLeast: 1 }
                    : { itemId: items[0] ?? "", atLeast: 1 },
              ),
          )}
          {"flag" in t ? (
            <>
              {selectField("标记", t.flag, p.flags, (flag) =>
                set({ ...t, flag }),
              )}
              {toggle("要求已设置", t.equals, (equals) =>
                set({ ...t, equals }),
              )}
            </>
          ) : (
            <>
              {"variable" in t
                ? selectField("变量", t.variable, vars, (variable) =>
                    set({ ...t, variable }),
                  )
                : selectField("物品", t.itemId, items, (itemId) =>
                    set({ ...t, itemId }),
                  )}
              {number("至少", t.atLeast, (atLeast) => set({ ...t, atLeast }))}
            </>
          )}
        </>
      );
    }
    case "flag":
      return (
        <>
          {selectField("标记", n.key, p.flags, (key) => put({ key }))}
          {toggle("设置标记（取消则清除）", n.value, (value) => put({ value }))}
        </>
      );
    case "join":
      return selectField(
        "队员",
        n.actorId,
        p.actors.map((a) => a.actorId),
        (actorId) => put({ actorId }),
      );
    case "rest":
      return (
        <>
          {toggle("全队恢复（默认仅队首）", !!n.party, (party) =>
            put({ party }),
          )}
          {toggle("同时回满真气", !!n.restoreMp, (restoreMp) =>
            put({ restoreMp }),
          )}
        </>
      );
    case "money":
      return number("铜钱增减", n.delta, (delta) => put({ delta }));
    case "add":
      return (
        <>
          {selectField("变量", n.key, vars, (key) => put({ key }))}
          {number("增减值", n.delta, (delta) => put({ delta }))}
        </>
      );
    case "item":
      return (
        <>
          {selectField("物品", n.itemId, items, (itemId) => put({ itemId }))}
          {number("数量（负数扣除）", n.delta, (delta) => put({ delta }))}
        </>
      );
    case "shop":
      return selectField(
        "商店",
        n.shopId,
        p.shops.map((s) => s.shopId),
        (shopId) => put({ shopId }),
      );
    case "battle":
      return (
        <>
          {selectField(
            "战斗",
            n.battleId,
            p.battles.map((b) => b.battleId),
            (battleId) => put({ battleId }),
          )}
          {toggle("战前恢复", !!n.restBefore, (restBefore) =>
            put({ restBefore }),
          )}
        </>
      );
    case "transfer": {
      const spawns = (id: string) =>
        Object.keys(p.scenes.find((s) => s.sceneId === id)!.spawns);
      return (
        <>
          {selectField(
            "场景",
            n.sceneId,
            p.scenes.map((s) => s.sceneId),
            (sceneId) => put({ sceneId, spawn: spawns(sceneId)[0] ?? "" }),
          )}
          {selectField("落点", n.spawn, spawns(n.sceneId), (spawn) =>
            put({ spawn }),
          )}
        </>
      );
    }
    case "end":
      return <p>结束事件，返回探索。</p>;
  }
}
