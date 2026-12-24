import { trapped } from "./eventModel";
import { Events, type Selection } from "./Events";
import { useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import data from "../../content/demo.json";
import { Game } from "../ui/Game";
import { createSession, SessionContext } from "../app/session";
import type { ContentPack, SceneDef, MapDef, Point } from "../content/types";
import type { SaveRecord } from "../platform/save";
import { at, paint, brushes, checkPack, blank, type Brush } from "./model";
import "../ui/style.css";
import "./studio.css";

function choice(
  label: string,
  value: string,
  options: string[],
  change: (v: string) => void,
  optional = false,
) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {(optional || !options.includes(value)) && (
          <option value="">{optional ? "无" : "请选择"}</option>
        )}
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
function preview(pack: ContentPack, id: string, eventId?: string) {
  const slots = new Map<SaveRecord["slot"], SaveRecord>();
  const store = createSession(
    { ...pack, entry: { ...pack.entry, sceneId: id } },
    {
      async read(slot) {
        return slots.get(slot);
      },
      async write(record) {
        slots.set(record.slot, record);
      },
    },
    true,
    eventId,
  );
  void store.getState().boot();
  return store;
}
function Editor() {
  const [selection, choose] = useState<Selection>();
  const [pack, set] = useState<ContentPack>(() => checkPack(data));
  const [index, select] = useState(0),
    [point, pick] = useState<Point>(pack.scenes[0].spawn);
  const [brush, tool] = useState<Brush>("查看"),
    [key, nameKey] = useState("gate");
  const [notice, tell] = useState(""),
    [play, start] = useState<ReturnType<typeof preview>>();
  const back = useRef<ContentPack[]>([]),
    forward = useRef<ContentPack[]>([]);
  const file = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const error = useMemo(() => {
    try {
      checkPack(pack);
      for (const e of pack.events) {
        const stuck = trapped(e);
        if (stuck.length)
          return (
            e.eventId + " · 自动执行路径没有出口，请检查 " + stuck.join("、")
          );
      }
      return "";
    } catch (e) {
      return String(e);
    }
  }, [pack]);
  const s = pack.scenes[index],
    m = pack.maps.find((a) => a.mapId === s.mapId)!;
  function replace(next: ContentPack, i = index) {
    back.current = [...back.current.slice(-49), pack];
    forward.current = [];
    set(next);
    select(i);
    tell("");
  }
  function travel(undo: boolean) {
    const [from, to] = undo
      ? [back.current, forward.current]
      : [forward.current, back.current];
    const next = from.pop();
    if (!next) return;
    to.push(pack);
    set(next);
    const i = Math.min(index, next.scenes.length - 1);
    select(i);
    pick(next.scenes[i].spawn);
    tell("");
  }
  function edit(
    fn: (scene: SceneDef, map: MapDef, draft: ContentPack) => void,
  ) {
    const draft = structuredClone(pack),
      scene = draft.scenes[index];
    try {
      fn(
        scene,
        draft.maps.find((a) => a.mapId === scene.mapId)!,
        draft,
      );
      replace(draft);
    } catch (e) {
      tell(String(e));
    }
  }
  const match = at(point),
    obj = s.objects.find(match),
    tr = s.triggers.find(match),
    exit = s.exits.find(match);
  const events = pack.events.map((e) => e.eventId),
    assets = Object.keys(pack.assets);
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(checkPack(pack), null, 2) + "\n"], {
        type: "application/json",
      }),
    );
    a.download = "content.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const history = (
    <>
      {" "}
      <button disabled={!back.current.length} onClick={() => travel(true)}>
        撤销
      </button>
      <button disabled={!forward.current.length} onClick={() => travel(false)}>
        重做
      </button>
    </>
  );
  const status = (
    <p role="status" className={error || notice ? "bad" : "good"}>
      {notice || error || "✓　内容校验通过"}
    </p>
  );

  const event = selection
    ? (pack.events.find((a) => a.eventId === selection.event) ?? pack.events[0])
    : undefined;
  if (play)
    return (
      <SessionContext.Provider value={play}>
        <div className="trial">
          <button onClick={() => start(undefined)}>← 返回编辑</button>　临时试玩
          · 退出后清除试玩存档
        </div>
        <Game />
      </SessionContext.Provider>
    );
  return (
    <div className="studio">
      <div className="bar">
        <strong>
          ◈　潮汐　<span>内容编辑器</span>
        </strong>
        <button aria-pressed={!selection} onClick={() => choose(undefined)}>
          场景
        </button>
        <button
          aria-pressed={!!selection}
          onClick={() =>
            choose({ event: obj?.interact ?? tr?.eventId ?? events[0] ?? "" })
          }
        >
          事件
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const next = checkPack(JSON.parse(await f.text()));
              replace(next, 0);
              if (selection) choose({ event: next.events[0]?.eventId ?? "" });
              pick(next.scenes[0].spawn);
              tool("查看");
            } catch (e) {
              tell("导入失败 · " + String(e));
            }
          }}
        />
        <button onClick={() => file.current?.click()}>导入</button>
        <button disabled={!!error} onClick={download}>
          导出 JSON
        </button>
        <button
          className="primary"
          disabled={!!error || (!!selection && !event)}
          onClick={() => {
            try {
              const store = preview(pack, s.sceneId, event?.eventId);
              start(() => store);
            } catch (e) {
              tell(String(e));
            }
          }}
        >
          {selection ? "▶ 试玩事件" : "▶ 试玩本场景"}
        </button>
      </div>
      {selection ? (
        <Events
          pack={pack}
          selection={selection}
          choose={choose}
          replace={replace}
          history={history}
          status={status}
          report={tell}
          bindings={[
            ...(obj
              ? [
                  {
                    label: s.name + " · " + obj.id,
                    apply: (id: string) => {
                      edit((a) => (a.objects.find(match)!.interact = id));
                      choose(undefined);
                    },
                  },
                ]
              : []),
            ...(tr
              ? [
                  {
                    label: s.name + " · " + tr.id,
                    apply: (id: string) => {
                      edit((a) => (a.triggers.find(match)!.eventId = id));
                      choose(undefined);
                    },
                  },
                ]
              : []),
          ]}
        />
      ) : (
        <div className="layout">
          <div className="pane">
            <h2>场景库 · {pack.scenes.length}</h2>
            {pack.scenes.map((a, i) => (
              <button
                className="scene"
                key={a.sceneId}
                aria-pressed={index === i}
                onClick={() => {
                  select(i);
                  pick(a.spawn);
                  tool("查看");
                }}
              >
                {a.name}
                <small>{a.sceneId}</small>
              </button>
            ))}
            <button
              className="scene"
              onClick={() => dialog.current?.showModal()}
            >
              ＋ 新建场景
            </button>
            <dialog ref={dialog}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    next = structuredClone(pack);
                  try {
                    blank(
                      next,
                      String(f.get("id")),
                      String(f.get("name")),
                      Number(f.get("w")),
                      Number(f.get("h")),
                    );
                    replace(next, next.scenes.length - 1);
                    pick(next.scenes.at(-1)!.spawn);
                    tool("查看");
                    dialog.current?.close();
                    e.currentTarget.reset();
                  } catch (e) {
                    alert(String(e));
                  }
                }}
              >
                <h2>新建场景</h2>
                <label>
                  唯一标识
                  <input required name="id" />
                </label>
                <label>
                  场景名称
                  <input name="name" />
                </label>
                <label>
                  宽度
                  <input
                    type="number"
                    name="w"
                    min="3"
                    max="9"
                    defaultValue="9"
                  />
                </label>
                <label>
                  高度
                  <input
                    type="number"
                    name="h"
                    min="3"
                    max="5"
                    defaultValue="5"
                  />
                </label>
                <button type="button" onClick={() => dialog.current?.close()}>
                  取消
                </button>{" "}
                <button className="primary">创建</button>
              </form>
            </dialog>
            <h2>内容包</h2>
            <label>
              版本
              <input
                value={pack.contentVersion}
                onChange={(e) =>
                  edit((_, __, d) => (d.contentVersion = e.target.value))
                }
              />
            </label>
            {choice(
              "开局场景",
              pack.entry.sceneId,
              pack.scenes.map((a) => a.sceneId),
              (v) => edit((_, __, d) => (d.entry.sceneId = v)),
            )}
            <details>
              <summary>资源索引 · {assets.length}</summary>
              {assets.map((k) => (
                <div key={k}>
                  <label>
                    {k}
                    <input
                      value={pack.assets[k]}
                      onChange={(e) =>
                        edit((_, __, d) => (d.assets[k] = e.target.value))
                      }
                    />
                  </label>
                  <button
                    onClick={() => edit((_, __, d) => delete d.assets[k])}
                  >
                    移除
                  </button>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    k = String(f.get("key")).trim();
                  if (!k || assets.includes(k)) return tell("资源键为空或重复");
                  edit(
                    (_, __, d) =>
                      (d.assets = { ...d.assets, [k]: String(f.get("path")) }),
                  );
                  e.currentTarget.reset();
                }}
              >
                <input name="key" placeholder="资源键" required />
                <input name="path" placeholder="相对路径" required />
                <button>添加资源</button>
              </form>
              <p>仅管理引用，试玩使用内置绘图。</p>
            </details>
          </div>
          <div className="work">
            <div className="bar">
              <strong>
                {s.name}　
                <small>
                  {m.width} × {m.height}
                </small>
              </strong>
              {history}{" "}
            </div>
            <div className="tools">
              {brushes.map((b) => (
                <button
                  key={b}
                  aria-pressed={brush === b}
                  onClick={() => tool(b)}
                >
                  {b}
                </button>
              ))}
            </div>
            {brush === "落点" && (
              <label>
                落点名 · 同名将移动
                <input value={key} onChange={(e) => nameKey(e.target.value)} />
              </label>
            )}
            <div className="board">
              <div
                className="tiles"
                style={{
                  gridTemplateColumns: "repeat(" + m.width + ",1fr)",
                  width: (100 * m.width) / Math.max(m.width, 9) + "%",
                }}
              >
                {m.blocked.map((row, y) =>
                  Array.from(row, (cell, x) => {
                    const p = { x, y },
                      here = at(p),
                      a = s.objects.find(here),
                      t = s.triggers.find(here),
                      z = s.exits.find(here);
                    const tags = [
                      here(s.spawn) && "生",
                      Object.values(s.spawns).some(here) && "落",
                      a && "人",
                      t && "触",
                      z && "出",
                    ].filter(Boolean);
                    return (
                      <button
                        key={x + "," + y}
                        aria-label={x + "," + y}
                        title={[x + "," + y, a?.id, t?.eventId, z?.to]
                          .filter(Boolean)
                          .join(" · ")}
                        className={
                          (cell === "1" ? "wall " : "") +
                          (match(p) ? "selected" : "")
                        }
                        onClick={() => {
                          pick(p);
                          if (brush !== "查看")
                            edit((sc, map, d) =>
                              paint(d, sc, map, p, brush, key),
                            );
                        }}
                      >
                        {tags.join("")}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>
            <div className="legend">
              深色 阻挡　浅色 通行　生 出生　落 落点　人 角色　触 触发　出 出口
            </div>
            {status}{" "}
            <p>
              点选画笔后点击格子。擦除会移除该格的角色、触发器、出口和命名落点。刷新前请导出。
            </p>
          </div>
          <div className="pane">
            <h2>场景属性</h2>
            <label>
              名称
              <input
                value={s.name}
                onChange={(e) => edit((a) => (a.name = e.target.value))}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.allowSave}
                onChange={(e) => edit((a) => (a.allowSave = e.target.checked))}
              />{" "}
              允许存档
            </label>
            {choice(
              "地图图像",
              m.imageKey ?? "",
              assets,
              (v) =>
                edit((_, map) => {
                  if (v) map.imageKey = v;
                  else delete map.imageKey;
                }),
              true,
            )}
            <h2>
              格子　X {point.x}　Y {point.y}
            </h2>
            <p>
              {m.blocked[point.y][point.x] === "1" ? "阻挡" : "通行"}{" "}
              {match(s.spawn) && " · 出生点"}
            </p>
            {Object.entries(s.spawns)
              .filter(([, p]) => match(p))
              .map(([k]) => (
                <p key={k}>
                  落点 · {k}{" "}
                  <button onClick={() => edit((a) => delete a.spawns[k])}>
                    移除
                  </button>
                </p>
              ))}
            {obj && (
              <>
                <label>
                  角色 ID
                  <input
                    value={obj.id}
                    onChange={(e) =>
                      edit((a) => (a.objects.find(match)!.id = e.target.value))
                    }
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={obj.solid}
                    onChange={(e) =>
                      edit(
                        (a) =>
                          (a.objects.find(match)!.solid = e.target.checked),
                      )
                    }
                  />{" "}
                  占格
                </label>
                <button onClick={() => choose({ event: obj.interact })}>
                  编辑交互事件
                </button>
                {choice("交互事件", obj.interact, events, (v) =>
                  edit((a) => (a.objects.find(match)!.interact = v)),
                )}
                {choice(
                  "角色图像",
                  obj.spriteKey ?? "",
                  assets,
                  (v) =>
                    edit((a) => {
                      const o = a.objects.find(match)!;
                      if (v) o.spriteKey = v;
                      else delete o.spriteKey;
                    }),
                  true,
                )}
                <button
                  onClick={() =>
                    edit(
                      (a) => (a.objects = a.objects.filter((o) => !match(o))),
                    )
                  }
                >
                  移除角色
                </button>
              </>
            )}
            {tr && (
              <>
                <button onClick={() => choose({ event: tr.eventId })}>
                  编辑踩格事件
                </button>
                {choice("踩格事件", tr.eventId, events, (v) =>
                  edit((a) => (a.triggers.find(match)!.eventId = v)),
                )}
                {choice(
                  "已有标记时跳过",
                  tr.unlessFlag ?? "",
                  pack.flags,
                  (v) =>
                    edit((a) => {
                      const t = a.triggers.find(match)!;
                      if (v) t.unlessFlag = v;
                      else delete t.unlessFlag;
                    }),
                  true,
                )}
                <button
                  onClick={() =>
                    edit(
                      (a) => (a.triggers = a.triggers.filter((o) => !match(o))),
                    )
                  }
                >
                  移除触发器
                </button>
              </>
            )}
            {exit && (
              <>
                {choice(
                  "目的场景",
                  exit.to,
                  pack.scenes.map((a) => a.sceneId),
                  (v) =>
                    edit((a) => {
                      const z = a.exits.find(match)!;
                      z.to = v;
                      z.spawn =
                        Object.keys(
                          pack.scenes.find((d) => d.sceneId === v)!.spawns,
                        )[0] ?? "";
                    }),
                )}
                {choice(
                  "目标落点",
                  exit.spawn,
                  Object.keys(
                    pack.scenes.find((a) => a.sceneId === exit.to)!.spawns,
                  ),
                  (v) => edit((a) => (a.exits.find(match)!.spawn = v)),
                )}
                {choice(
                  "通行所需标记",
                  exit.requiresFlag ?? "",
                  pack.flags,
                  (v) =>
                    edit((a) => {
                      const z = a.exits.find(match)!;
                      if (v) z.requiresFlag = v;
                      else delete z.requiresFlag;
                    }),
                  true,
                )}
                <button
                  onClick={() =>
                    edit((a) => (a.exits = a.exits.filter((o) => !match(o))))
                  }
                >
                  移除出口
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Editor />);
