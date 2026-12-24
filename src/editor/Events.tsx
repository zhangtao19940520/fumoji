import { useState, type ReactNode } from "react";
import type { ContentPack, EventDef } from "../content/types";
import { Graph } from "./Graph";
import { Fields, selectField } from "./Fields";
import {
  incoming,
  insert,
  labels,
  makeEvent,
  routes,
  type Op,
} from "./eventModel";

export type Selection = { event: string; node?: string };
export function Events({
  pack: p,
  selection,
  choose,
  replace,
  history,
  status,
  report,
  bindings,
}: {
  pack: ContentPack;
  selection: Selection;
  choose: (s: Selection) => void;
  replace: (p: ContentPack) => void;
  history: ReactNode;
  status: ReactNode;
  report: (s: string) => void;
  bindings: { label: string; apply: (id: string) => void }[];
}) {
  const [kind, setKind] = useState<Op>("say"),
    [port, setPort] = useState(0);
  const [name, setName] = useState("");
  const e = p.events.find((a) => a.eventId === selection.event) ?? p.events[0];
  const id =
    selection.node !== undefined && e && Object.hasOwn(e.nodes, selection.node)
      ? selection.node
      : e?.start;
  function open(event: string, node?: string) {
    choose({ event, node });
    setPort(0);
    report("");
  }
  function edit(fn: (a: EventDef) => void) {
    const draft = structuredClone(p);
    fn(draft.events.find((a) => a.eventId === e.eventId)!);
    replace(draft);
  }
  function add(type: string) {
    const key = name.trim(),
      d = structuredClone(p);
    if (!/^[a-zA-Z0-9._-]+$/.test(key) || Object.hasOwn(Object.prototype, key))
      return report("请使用英文、数字、点、短横线或下划线，避开保留名");
    if (type === "事件") {
      if (p.events.some((a) => a.eventId === key))
        return report("事件 ID 已存在");
      d.events.push(makeEvent(key));
      open(key);
    } else if (type === "标记") {
      if (p.flags.includes(key)) return report("标记已存在");
      d.flags.push(key);
    } else {
      if (Object.hasOwn(p.variables, key)) return report("变量已存在");
      d.variables[key] = 0;
    }
    setName("");
    replace(d);
  }
  const refs = p.scenes.flatMap((s) =>
    [...s.objects, ...s.triggers]
      .filter((o) => ("interact" in o ? o.interact : o.eventId) === e?.eventId)
      .map((o) => s.name + " · " + o.id),
  );
  const n = e?.nodes[id],
    out = n ? routes(n) : [],
    slot = Math.min(port, Math.max(0, out.length - 1));
  const parents = e ? incoming(e, id).filter((k) => k !== id) : [];
  function connect(i: number, target: string) {
    edit((a) => routes(a.nodes[id])[i].set(target));
  }
  return (
    <div className="layout events">
      <div className="pane">
        <h2>事件库 · {p.events.length}</h2>
        {p.events.map((a) => (
          <button
            className="scene"
            key={a.eventId}
            aria-pressed={a === e}
            onClick={() => open(a.eventId)}
          >
            {a.eventId}
            <small>{Object.keys(a.nodes).length} 个节点</small>
          </button>
        ))}
        <h2>新建</h2>
        <label>
          唯一标识
          <input
            placeholder="story.visit"
            value={name}
            onChange={(ev) => setName(ev.target.value)}
          />
        </label>
        <div className="tools">
          {["事件", "标记", "变量"].map((t) => (
            <button key={t} onClick={() => add(t)}>
              ＋ {t}
            </button>
          ))}
        </div>
        <p>标记默认关闭，变量初值为 0。</p>
        {e && (
          <>
            <h2>场景引用</h2>
            <p>{refs.join("、") || "未绑定"}</p>
            {bindings.map((bind, i) => (
              <button key={i} onClick={() => bind.apply(e.eventId)}>
                绑定至{bind.label}
              </button>
            ))}
            <button
              disabled={!!refs.length}
              onClick={() => {
                if (confirm("删除事件 " + e.eventId + "？")) {
                  replace({ ...p, events: p.events.filter((a) => a !== e) });
                  open("");
                }
              }}
            >
              删除事件
            </button>
          </>
        )}
      </div>
      <div className="work">
        <div className="bar">
          <strong>{e?.eventId ?? "请先新建事件"}</strong>
          {history}
        </div>
        {status}
        {e && (
          <>
            <div className="bar insert">
              {out.length ? (
                <select
                  aria-label="插入位置"
                  value={slot}
                  onChange={(ev) => setPort(+ev.target.value)}
                >
                  {out.map((r, i) => (
                    <option key={i} value={i}>
                      {id} · {r.label} 后
                    </option>
                  ))}
                </select>
              ) : (
                <span>在 {id} 前</span>
              )}
              <select
                aria-label="节点类型"
                value={kind}
                onChange={(ev) => setKind(ev.target.value as Op)}
              >
                {Object.entries(labels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button
                className="primary"
                onClick={() =>
                  edit((a) => open(e.eventId, insert(p, a, id, slot, kind)))
                }
              >
                ＋ 插入节点
              </button>
            </div>
            <Graph
              key={e.eventId}
              event={e}
              id={id}
              focus={(node) => open(e.eventId, node)}
              connect={connect}
            />
            <p>
              ◆ 为入口。插入节点会沿用原去向。编辑仅保留在内存中，请及时导出。
            </p>
          </>
        )}
      </div>
      {e && (
        <div className="pane">
          <h2>节点属性 · {labels[n.op]}</h2>
          {selectField("选择节点", id, Object.keys(e.nodes), (node) =>
            open(e.eventId, node),
          )}
          <button
            disabled={id === e.start}
            onClick={() => edit((a) => (a.start = id))}
          >
            {id === e.start ? "◆ 当前入口" : "设为入口"}
          </button>
          <Fields
            key={e.eventId + "/" + id}
            pack={p}
            node={n}
            save={(node) => edit((a) => (a.nodes[id] = node))}
          />
          {out.length > 0 && <h2>后续节点</h2>}
          {out.map((r, i) => (
            <div className="optionRow" key={i}>
              {selectField(r.label, r.to, Object.keys(e.nodes), (v) =>
                connect(i, v),
              )}
              <button
                aria-label={"跳转至 " + r.to}
                onClick={() => open(e.eventId, r.to)}
              >
                →
              </button>
            </div>
          ))}
          <h2>节点管理</h2>
          {parents.length > 0 && <p>来自 {parents.join("、")}</p>}
          <button
            disabled={id === e.start || !!parents.length}
            onClick={() =>
              edit((a) => {
                delete a.nodes[id];
                open(e.eventId);
              })
            }
          >
            删除节点
          </button>
          {(id === e.start || !!parents.length) && (
            <p>删除前请更换入口或移除指向该节点的连线。</p>
          )}
        </div>
      )}
    </div>
  );
}
