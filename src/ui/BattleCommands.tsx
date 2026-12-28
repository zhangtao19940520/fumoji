import { useLayoutEffect, useRef } from "react";
import type { GameView } from "../engine/state";
import { Icon } from "./Icon";
import "./battleCommands.css";

type Battle = Extract<GameView["panel"], { mode: "battle" }>;
type Action = Battle["actions"][number];
type Context = { battle: Battle; page?: string; selected?: string };
const wheel = [
  ["basic", "攻击", 97, 19],
  ["skill", "法术", 88, 49],
  ["item", "背包", 67, 75],
  ["guard", "防御", 31, 93],
] as const;
const teamWheel = [
  ["basic", "攻击", 97, 12],
  ["skill", "法术", 93, 35],
  ["item", "背包", 79, 59],
  ["guard", "防御", 60, 79],
  ["coop", "合击", 25, 94],
] as const;

export function BattleCommands({
  battle,
  page,
  selected,
  commands,
  choose,
  open,
  back,
}: Context & {
  commands: Action[];
  choose: (a: Action) => void;
  open: (page: string) => void;
  back: () => void;
}) {
  const coop = battle.actions.find((a) => a.id === "coop");
  if (!page && !selected)
    return (
      <div className="commandArc" role="group" aria-label="战斗指令">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path fill="#050a0ee8" d="M98 0Q99 89 0 99Q100 100 98 0" />
          <path
            fill="none"
            stroke="#fff5de"
            strokeWidth=".48"
            d="M98 0Q99 91 0 98"
          />
          <path
            fill="none"
            stroke="#fff5de"
            strokeWidth=".12"
            d="M99 10Q95 92 5 99"
          />
        </svg>
        {(coop ? teamWheel : wheel).map(([id, label, x, y], i) => (
          <button
            key={id}
            aria-label={id === "coop" ? coop?.label : label}
            title={id === "coop" ? coop?.hint : undefined}
            data-key={i + 1}
            disabled={(id === "skill" && battle.sealed) || (id === "coop" && coop?.disabled)}
            style={{ left: x + "%", top: y + "%" }}
            onPointerMove={(e) =>
              e.currentTarget.focus({ preventScroll: true })
            }
            onClick={() =>
              id === "skill" || id === "item"
                ? open(id)
                : choose(battle.actions.find((a) => a.id === id)!)
            }
          >
            <b>{id === "coop" ? coop?.label : label}</b>
            <i>{id === "skill" && battle.sealed ? "封" : i + 1}</i>
            <span>
              <svg
                className="emblem"
                aria-hidden="true"
                viewBox="0 0 32 32"
                fill="currentColor"
              >
                {id === "basic" || id === "coop" ? (
                  [1, -1].map((d) => (
                    <path
                      key={d}
                      transform={d === 1 ? "" : "translate(32 0) scale(-1 1)"}
                      d="M3 2L9 5L23 21L26 18L28 20L25 23L30 28L28 30L23 25L20 28L18 26L21 23L5 9Z"
                    />
                  ))
                ) : id === "skill" ? (
                  <>
                    <circle cx="16" cy="16" r="4" />
                    {[0, 72, 144, 216, 288].map((angle) => (
                      <path
                        key={angle}
                        transform={"rotate(" + angle + " 16 16)"}
                        d="M16 10Q9 9 15 1Q14 5 21 5Q25 5 26 9Q22 7 20 9Q18 11 16 10"
                      />
                    ))}
                  </>
                ) : id === "item" ? (
                  <path
                    fillRule="evenodd"
                    d="M11 9L8 4L14 5Q16 -1 18 5L24 3L21 9ZM10 10H22V12H10ZM10 13H22C40 31 -7 36 10 13M16 15L10 21L16 27L22 21ZM16 18L19 21L16 24L13 21Z"
                  />
                ) : (
                  <path
                    fillRule="evenodd"
                    d="M16 1Q22 6 29 6Q28 23 16 31Q4 23 3 6Q10 6 16 1M16 5Q11 8 7 9Q8 20 16 27Q24 20 25 9Q20 8 16 5M16 8L22 11Q20 19 16 23Z"
                  />
                )}
              </svg>
            </span>
          </button>
        ))}
      </div>
    );
  // Target picking happens on the battlefield. Only a single weapon throw needs confirmation here.
  const title = selected ? "确认投掷" : page === "skill" ? "法术" : "背包";
  return (
    <div className="inkList" role="group" aria-label={title}>
      <h2>{title}</h2>
      <div className="inkRows" key={selected ?? page}>
        {!commands.length && <p>暂无可用物品</p>}
        {commands.map((a) => {
          const [name, ...cost] = a.label.split(" · ")[0].split(" ");
          const target = battle.units.find((u) => u.unitId === a.targetIds[0]);
          const detail = selected ? "→ " + target?.name : cost.join(" ");
          return (
            <button
              key={selected ? a.targetIds[0] : a.id}
              disabled={a.disabled}
              onPointerMove={(e) =>
                e.currentTarget.focus({ preventScroll: true })
              }
              onClick={() => choose(a)}
            >
              <Icon
                id={
                  selected
                    ? "basic"
                    : page === "skill"
                      ? "skill"
                      : name.startsWith("投掷")
                        ? "weapon"
                        : "item"
                }
              />
              <b>{name}</b>
              <span>{detail}</span>
              {!selected && a.hint && <small>{a.hint}</small>}
            </button>
          );
        })}
      </div>
      <button className="inkBack" onClick={back}>
        返回 <kbd>Esc</kbd>
      </button>
    </div>
  );
}

export function BattleReport({
  battle,
  selected,
  page,
  playing,
  automatic,
  message,
}: Context & { automatic: boolean; playing: boolean; message?: string }) {
  const feed = useRef<HTMLDivElement>(null);
  const latest = battle.log.join("\n");
  useLayoutEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [latest]);
  const throwing =
    selected && battle.actions.find((a) => a.id === selected)?.consumesWeapon;
  const blockedCoop = battle.actions.find((a) => a.id === "coop" && a.disabled);
  return (
    <footer className="battleReport">
      <b>战报</b>
      <div ref={feed} className="battleFeed" aria-live="polite">
        {battle.log.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div>
        {playing
          ? message
          : automatic
            ? "全队普通攻击"
            : selected
              ? throwing
                ? "投掷后将永久消耗这件武器"
                : "点击场上角色选择目标"
              : page === "skill"
                ? "群体或仅有一个目标时直接施放"
                : page
                  ? "选择物品"
                  : blockedCoop
                    ? (
                        <span role="status">
                          {blockedCoop.label} · {blockedCoop.hint}
                        </span>
                      )
                    : "选择行动"}
        {automatic ? (
          <small>F / Esc 恢复手动</small>
        ) : (
          !playing && (
            <small>
              {!page && !selected
                ? battle.actions.some((a) => a.id === "coop")
                  ? "1–5 快选　"
                  : "1–4 快选　"
                : "右键 / Esc 返回　"}↑ ↓
              切换　空格确认
            </small>
          )
        )}
      </div>
    </footer>
  );
}
