import type { Playback } from "../render/depth/replay";
import { usePierControls } from "./usePierControls";
import { Icon } from "./Icon";
import { Shop } from "./Shop";
import { Menu } from "./Menu";
import { Pack } from "./Pack";
import {
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useGame, SessionContext } from "../app/session";
import { isPier, isTower } from "../render/pier";
import type { Facing } from "../content/types";

import { Victory } from "./Victory";
const Stage = lazy(() =>
  import("./Stage").catch(() => ({
    default: function Retry() {
      return (
        <div className="stage">
          <button onClick={() => location.reload()}>
            场景加载失败，点击重试
          </button>
        </div>
      );
    },
  })),
);
const keys: Record<string, Facing> = {
  ArrowUp: "up",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "down",
};
function DepthStage({
  fallback,
  tower,
  show,
}: {
  fallback: () => void;
  tower: boolean;
  show: (frame?: Playback) => void;
}) {
  const name = tower ? "灯塔" : "潮港";
  const store = useContext(SessionContext);
  const host = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let closed = false;
    let dispose: (() => void) | undefined;
    async function start() {
      const create = tower
        ? (await import("../render/depth/duel")).createDuel
        : (await import("../render/depth/harbor")).createHarbor;
      if (closed) return;
      const destroy = await create(host.current!, store, fallback, show);
      if (closed) destroy();
      else {
        dispose = destroy;
        setLoading(false);
      }
    }
    start().catch((error) => {
      if (!closed) {
        console.error(error);
        fallback();
      }
    });
    return () => {
      closed = true;
      dispose?.();
    };
  }, [store, fallback, tower, show]);
  return (
    <div className="stage depth" ref={host} aria-label={name + " 2.5D"}>
      {loading && <span role="status">正在布置{name}…</span>}
    </div>
  );
}
export function Game({ onTitle }: { onTitle?: () => void } = {}) {
  const session = useGame();
  const { map, scene, hint, dispatch, warning } = session;
  const [playing, show] = useState<Playback>();
  const { view, message } = playing ?? session;
  const rewards =
    !playing || playing.outcome === "win" ? session.replay?.rewards : undefined;
  const inTower = isTower(map, scene);
  const { panel } = view;
  const compare =
    !!onTitle &&
    (inTower ||
      (isPier(map) &&
        scene.sceneId === "demo.harbor" &&
        panel.mode !== "battle"));
  const [depth, setDepth] = useState(
    () => new URLSearchParams(location.search).get("view") === "2.5d",
  );
  const overhead = !inTower && compare && depth && panel.mode === "explore";
  const { press, release } = usePierControls(
    useContext(SessionContext),
    overhead,
  );
  const [failed, setFailed] = useState(false);
  const fallback = useCallback(() => {
    show(undefined);
    setDepth(false);
    setFailed(true);
  }, []);
  const leader = view.party[0];
  const dialog = panel.mode === "dialogue" ? panel : null;
  const actions = useRef<HTMLDivElement>(null);
  const battle = panel.mode === "battle" ? panel : null;
  const prompt = dialog?.promptId ?? battle?.turnId;
  useEffect(() => {
    if (prompt)
      actions.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [prompt, !!playing]);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (overhead && !keys[e.key]) release();
      const pack = document.querySelector<HTMLDialogElement>("#pack");
      if (document.querySelector("dialog[open]") || panel.mode === "shop")
        return;
      if (e.code === "KeyM" && !e.repeat) {
        document.getElementById("menuButton")?.click();
        return;
      }
      if (pack && e.code === "KeyB" && !e.repeat) {
        pack.showModal();
        return;
      }
      if (
        !prompt &&
        e.target instanceof HTMLButtonElement &&
        (e.target.classList.contains("packButton") ||
          e.target.closest(".compare")) &&
        (e.key === "Enter" || e.key === " ")
      )
        return;
      const confirm = e.key === "Enter" || e.key === " ";
      if (!keys[e.key] && !confirm) return;
      e.preventDefault();
      if (prompt) {
        if (e.repeat) return;
        const buttons = Array.from(
          actions.current?.querySelectorAll<HTMLButtonElement>(
            "button:enabled",
          ) ?? [],
        );
        const i = buttons.findIndex((b) => b === document.activeElement);
        if (confirm) buttons[Math.max(i, 0)]?.click();
        else
          buttons[
            (i +
              (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1) +
              buttons.length) %
              buttons.length
          ]?.focus();
      } else if (overhead && keys[e.key]) {
        if (!e.repeat) press(e.key, keys[e.key]);
      } else if (keys[e.key])
        dispatch({ type: "move", direction: keys[e.key] });
      else if (!e.repeat) dispatch({ type: "interact" });
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [prompt, dispatch, panel.mode, overhead, press, release]);
  return (
    <main
      className={
        "game " +
        (isTower(map, scene) || (isPier(map) && !battle) ? "moonlit" : "")
      }
    >
      <header className="hud">
        <div className="portrait" aria-hidden="true" />
        <div className="leader">
          <b>{leader.name}</b> <small>Lv.{leader.level}</small>
          <div className="gauge">
            <i style={{ width: (100 * leader.hp) / leader.maxHp + "%" }} />
            生命 {leader.hp}/{leader.maxHp}
          </div>
          <div className="gauge mp">
            <i
              style={{
                width: (100 * leader.mp) / Math.max(1, leader.maxMp) + "%",
              }}
            />
            法力 {leader.mp}/{leader.maxMp}
          </div>
        </div>
        <div className="chapter">
          潮港纪事<small>第一章　雾夜航灯</small>
        </div>
        <div className="cash" aria-label={"铜钱 " + view.money}>
          <i />
          {view.money}
        </div>
        {panel.mode === "explore" ? (
          <Menu onTitle={onTitle} />
        ) : (
          <span>
            {battle
              ? "第 " + battle.round + " 回合"
              : panel.mode === "shop"
                ? "商铺"
                : "对话"}
          </span>
        )}
      </header>
      <div className="arena">
        {compare && depth ? (
          <DepthStage
            key={scene.sceneId}
            tower={inTower}
            show={show}
            fallback={fallback}
          />
        ) : (
          <Suspense
            fallback={
              <div className="stage" role="status">
                正在布置场景…
              </div>
            }
          >
            <Stage />
          </Suspense>
        )}
        {rewards && <Victory rewards={rewards} />}
        {compare && !battle && !rewards && (
          <div
            className="compare"
            role="group"
            aria-label={view.sceneName + "画面"}
          >
            {["2D", "2.5D"].map((name, i) => (
              <button
                key={name}
                aria-pressed={depth === !!i}
                onClick={(e) => {
                  setFailed(false);
                  setDepth(!!i);
                  e.currentTarget.blur();
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {compare && failed && (
          <span className="depthFailure" role="status">
            立体画面加载失败，已切回 2D
          </span>
        )}
        {!battle && !rewards && (
          <h1>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            {view.sceneName}
          </h1>
        )}
        {battle && !rewards && (
          <div className="vitals">
            {battle.units.map((u) => (
              <div key={u.unitId} className={u.enemy ? "enemy" : ""}>
                <b>{u.name}</b> {u.hp}/{u.maxHp} <span>HP</span>
                <progress value={u.hp} max={u.maxHp} />
                {u.maxMp > 0 && (
                  <small>
                    {u.mp}/{u.maxMp} MP
                  </small>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {warning && <p role="alert">{warning}</p>}
      <aside className="objective">
        <i aria-hidden="true">◆</i>
        <span aria-live="polite">
          {(rewards ? rewards.growth.join(" · ") || "战斗胜利" : message) ||
            (panel.mode === "shop" ? "只交易背包中的物品" : "") ||
            (battle
              ? "轮到" +
                battle.units.find((u) => u.unitId === battle.activeUnitId)
                  ?.name +
                "行动"
              : dialog
                ? dialog.options.length
                  ? "选择一项回应"
                  : "点击继续或按回车"
                : hint)}
        </span>
        <span>
          {rewards
            ? ""
            : battle
              ? playing
                ? "行动中"
                : "选择招式"
              : "阿澜　" +
                "↑→↓←"[["up", "right", "down", "left"].indexOf(view.facing)]}
        </span>
      </aside>
      {panel.mode === "shop" ? (
        <Shop />
      ) : battle ? (
        <article className="combat" key={battle.turnId}>
          <strong>战况</strong>
          <p aria-live="polite">
            {battle.log.join("\n") ||
              "消耗 MP 施展招式，或防御以减轻下一轮行动前的伤害。"}
          </p>
          <div ref={actions}>
            {battle.actions.map((a) => (
              <button
                disabled={!!playing || a.disabled}
                key={JSON.stringify([a.id, a.targetIds])}
                onClick={() =>
                  dispatch({
                    type: "battleAction",
                    turnId: battle.turnId,
                    actionId: a.id,
                    targets: a.targetIds,
                  })
                }
              >
                <Icon id={a.id} />
                {a.label}
              </button>
            ))}
          </div>
        </article>
      ) : dialog ? (
        <article
          role="dialog"
          aria-label={dialog.speaker ?? "选择回应"}
          key={dialog.promptId}
        >
          {(dialog.speaker === "守塔人" || dialog.speaker === "阿澜") && (
            <span
              className={
                "portrait speaker " +
                (dialog.speaker === "守塔人" ? "keeper" : "")
              }
              aria-hidden="true"
            />
          )}
          <strong>{dialog.speaker ?? "选择回应"}</strong>
          <p aria-live="polite">{dialog.text}</p>
          <div ref={actions}>
            {dialog.options.length ? (
              dialog.options.map((o) => (
                <button
                  key={o.id}
                  onClick={() =>
                    dispatch({
                      type: "choose",
                      promptId: dialog.promptId,
                      optionId: o.id,
                    })
                  }
                >
                  {o.label}
                </button>
              ))
            ) : (
              <button
                onClick={() =>
                  dispatch({ type: "advance", promptId: dialog.promptId })
                }
              >
                继续 ▸
              </button>
            )}
          </div>
        </article>
      ) : (
        <footer className="controls">
          {/* A press can cross a portal. Its trailing click must not move in the next scene. */}
          <div className="pad" key={scene.sceneId}>
            {Object.values(keys).map((dir, i) => (
              <button
                key={dir}
                className={dir}
                aria-label={"向" + "上左右下"[i]}
                style={overhead ? { touchAction: "none" } : undefined}
                onPointerDown={(e) => {
                  if (!overhead || !e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  press(String(e.pointerId), dir);
                }}
                onLostPointerCapture={(e) => release(String(e.pointerId))}
                onPointerUp={(e) => release(String(e.pointerId))}
                onPointerCancel={(e) => release(String(e.pointerId))}
                onClick={(e) => {
                  if (!overhead || !e.detail)
                    dispatch({ type: "move", direction: dir });
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  style={{
                    transform: "rotate(" + [0, -90, 90, 180][i] + "deg)",
                  }}
                >
                  <path
                    d="M3 13 L10 6 L17 13"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                </svg>
              </button>
            ))}
          </div>

          <div className="keytips">
            方向键移动　·　空格交谈
            <br />B 背包　　M 菜单
          </div>
          <div className="tools">
            <button
              className="talk"
              onClick={() => dispatch({ type: "interact" })}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path d="M21 10.5c0 5-4 8-9 8H9l-5 3 1-5C-1 10 4 3 12 3c5 0 9 3 9 7.5Z" />
                <path d="M7 11h2m2 0h2m2 0h2" />
              </svg>
              交谈
            </button>
            <button
              className="packButton"
              aria-keyshortcuts="B"
              onClick={() =>
                document.querySelector<HTMLDialogElement>("#pack")!.showModal()
              }
            >
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <rect x="4" y="5" width="16" height="17" rx="5" />
                <path d="M9 5a3 3 0 0 1 6 0M4 12h16m-9-1h2v4h-2zM8 18h8" />
              </svg>
              背包
            </button>
          </div>
          <Pack />
        </footer>
      )}
    </main>
  );
}
