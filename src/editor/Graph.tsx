import { useState, useRef, useEffect } from "react";
import type { EventDef, EventNode } from "../content/types";
import { layout, labels, routes } from "./eventModel";

function caption(n: EventNode) {
  switch (n.op) {
    case "say":
    case "choose":
      return n.text;
    case "branch":
      return "flag" in n.test
        ? n.test.flag
        : "variable" in n.test
          ? n.test.variable
          : n.test.itemId;
    case "flag":
      return n.key + (n.value ? " ✓" : " ×");
    case "join":
      return n.actorId + " 入队";
    case "rest":
      return (
        (n.party ? "全队" : "队首") +
        (n.restoreMp ? "回满生命和真气" : "回满生命")
      );
    case "money":
      return "铜钱 " + n.delta;
    case "add":
    case "item":
      return (
        (n.op === "add" ? n.key : n.itemId) +
        " " +
        (n.delta > 0 ? "+" : "") +
        n.delta
      );
    case "battle":
      return n.battleId;
    case "shop":
      return n.shopId;
    case "transfer":
      return n.sceneId + " / " + n.spawn;
    case "end":
      return "返回探索";
  }
}
export function Graph({
  event: e,
  id,
  focus,
  connect,
}: {
  event: EventDef;
  id: string;
  focus: (v: string) => void;
  connect: (port: number, target: string) => void;
}) {
  const { coords, width, height, detached } = layout(e);
  const [zoom, scale] = useState(1),
    [link, wire] = useState<{ source: string; i: number }>();
  const pending = link?.source === id ? link.i : undefined;
  const view = useRef<HTMLDivElement>(null);
  const current = coords.get(id)!;
  useEffect(() => {
    if (link && link.source !== id) wire(undefined);
    const box = view.current!;
    box.scrollTo({
      left: (current.x + 91) * zoom - box.clientWidth / 2,
      top: (current.y + 45) * zoom - box.clientHeight / 2,
    });
  }, [id, e.eventId, current.x, current.y, zoom]);
  const port = pending === undefined ? undefined : routes(e.nodes[id])[pending];
  return (
    <>
      <div className="bar graphBar">
        <button onClick={() => scale(Math.max(0.4, zoom - 0.2))}>−</button>
        {Math.round(zoom * 100)}%
        <button onClick={() => scale(Math.min(1.4, zoom + 0.2))}>＋</button>
        {port ? (
          <button className="primary" onClick={() => wire(undefined)}>
            取消连线 · {port.label}
          </button>
        ) : (
          <span>点出口连线，再点目标节点</span>
        )}
      </div>
      <div className="graph" ref={view}>
        <div
          style={{
            width: width * zoom,
            height: height * zoom,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "relative",
              width,
              height,
              transform: "scale(" + zoom + ")",
              transformOrigin: "0 0",
            }}
          >
            <svg width={width} height={height} aria-hidden="true">
              <defs>
                <marker
                  id="arrow"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0 0L6 3L0 6Z" fill="#95bfbf" />
                </marker>
              </defs>
              {[...coords].map(([k, a]) =>
                routes(e.nodes[k]).map((r, i) => {
                  const b = coords.get(r.to);
                  if (!b) return null;
                  const x = a.x + 182,
                    y = a.y + 73 + 30 * i,
                    u = b.x - 2,
                    v = b.y + 26 + (i % 7) * 4;
                  const d =
                    u > x
                      ? `M${x} ${y} C${x + 48} ${y} ${u - 48} ${v} ${u} ${v}`
                      : `M${x} ${y} h18 V${b.y - 12} H${u - 14} V${v} H${u}`;
                  return (
                    <path
                      key={i}
                      d={d}
                      stroke={
                        id === k
                          ? "#75dfc2"
                          : id === r.to
                            ? "#ffbe72"
                            : "#456478"
                      }
                      strokeWidth={id === k ? 2.5 : 1.5}
                      fill="none"
                      markerEnd="url(#arrow)"
                    />
                  );
                }),
              )}
            </svg>
            {[...coords].map(([k, a]) => {
              const n = e.nodes[k];
              return (
                <div
                  key={k}
                  className={"card " + (id === k ? "active" : "")}
                  style={{ left: a.x, top: a.y }}
                >
                  <button
                    className="head"
                    title={k + " · " + caption(n)}
                    aria-label={"节点 " + k}
                    onClick={() => {
                      if (port && pending !== undefined) {
                        connect(pending, k);
                        wire(undefined);
                      } else focus(k);
                    }}
                  >
                    <b>
                      {k === e.start ? "◆ " : ""}
                      {labels[n.op]}
                    </b>
                    　{k}
                    <small>{caption(n)}</small>
                  </button>
                  {routes(n).map((r, i) => (
                    <button
                      className="port"
                      key={i}
                      title={r.label + " → " + r.to}
                      aria-pressed={!!port && id === k && pending === i}
                      onClick={() => {
                        if (k !== id) focus(k);
                        wire(
                          k === id && i === pending
                            ? undefined
                            : { source: k, i },
                        );
                      }}
                    >
                      {r.label} → {r.to}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {detached.length > 0 && (
        <p className="bad">入口无法到达 · {detached.join("、")}</p>
      )}
    </>
  );
}
