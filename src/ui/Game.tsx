import { inVillageChapter } from "../content/chapter";
import { StoryArt, storyCue } from "./StoryArt";
import { chapterMusic, useMusic } from "../render/audio/music";
import { portraitOf } from "../render/depth/residents";
import { facingTarget } from "../engine/explore";
import { ItemRise } from "./ItemRise";
import { Mountain } from "./Mountain";
import type { Playback } from "../render/depth/replay";
import { usePierControls } from "./usePierControls";
import { BattleCommands, BattleReport } from "./BattleCommands";
import { Icon } from "./Icon";
import { Shop } from "./Shop";
import { Menu } from "./Menu";
import { Pack } from "./Pack";
import {
  Fragment,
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
    <div className="stage depth" ref={host} aria-label={name}>
      {loading && <span role="status">正在布置{name}…</span>}
    </div>
  );
}
export function Game({ onTitle }: { onTitle?: () => void } = {}) {
  const session = useGame();
  const { mountain, map, scene, hint, dispatch, warning } = session;
  const [playing, show] = useState<Playback>();
  const { view, message } = playing ?? session;
  useMusic(mountain ? chapterMusic(scene.sceneId, view.panel) : undefined);
  const [dismissed, dismiss] = useState<typeof session.replay>();
  const rewards =
    (!playing || playing.outcome === "win") && session.replay !== dismissed
      ? session.replay?.rewards
      : undefined;
  const canDismissGrowth = mountain && !!rewards?.growth.length;
  // The engine may already be waiting at the first line of a victory event.
  const pendingDialogue =
    mountain && !!rewards && view.panel.mode === "dialogue";
  useEffect(() => {
    if (
      !rewards ||
      playing ||
      (view.panel.mode !== "explore" && !pendingDialogue)
    )
      return;
    const id = setTimeout(
      () => dismiss(session.replay),
      rewards.growth.length ? 6000 : 2300,
    );
    return () => clearTimeout(id);
  }, [rewards, playing, session.replay, view.panel.mode, pendingDialogue]);
  const inTower = isTower(map, scene);
  const { panel } = view;
  const rendered =
    !!onTitle &&
    (mountain ||
      inTower ||
      (isPier(map) &&
        scene.sceneId === "demo.harbor" &&
        panel.mode !== "battle"));
  const overhead = !inTower && rendered && panel.mode === "explore";
  const { press, release } = usePierControls(
    useContext(SessionContext),
    overhead,
  );
  const [failed, setFailed] = useState(false);
  const fallback = useCallback(() => {
    show(undefined);

    setFailed(true);
  }, []);
  const battle = panel.mode === "battle" ? panel : null;
  const leader =
    (mountain && battle && !battle.encounter
      ? view.party.find(
          (member) => "party:" + member.actorId === battle.activeUnitId,
        )
      : undefined) ?? view.party[0];
  const hudParty =
    !battle && mountain && inVillageChapter(scene.sceneId)
      ? view.party
      : [leader];
  const dialog = panel.mode === "dialogue" && !pendingDialogue ? panel : null;
  const cue =
    mountain && dialog ? storyCue(dialog.eventId, dialog.nodeId) : undefined;
  const speaker = dialog?.speaker;
  const speakerPortrait =
    mountain && speaker && speaker !== leader.name
      ? portraitOf(
          ["游人", "三清弟子"].includes(speaker)
            ? (facingTarget(scene, view.position, view.facing)?.id ?? "")
            : speaker,
        )
      : undefined;
  const actions = useRef<HTMLDivElement>(null);
  const [focusedTarget, setFocusedTarget] = useState<string>();
  const [selection, selectAction] = useState<{
    turn: string;
    page?: string;
    action?: string;
  }>();
  const menu = selection?.turn === battle?.turnId ? selection : undefined;
  const selected = menu?.action;
  const page = menu?.page;
  const encounter = battle?.encounter;
  const [sheet, setSheet] = useState<"角色" | "背包">();
  const [automatic, setAutomatic] = useState(false);
  const inCombat = !!(mountain && battle && !encounter && !rewards);
  const toggleAuto = useCallback(() => {
    selectAction(undefined);
    setFocusedTarget(undefined);
    setAutomatic((on) => !on);
  }, []);
  // Use the engine's legal target order, including after an enemy falls.
  const attack =
    inCombat && automatic && !playing
      ? battle?.actions.find((a) => a.id === "basic" && !a.disabled)
      : undefined;
  const turnId = battle?.turnId;
  useEffect(() => {
    if (!attack || !turnId || session.busy) return;
    const timer = setTimeout(
      () =>
        dispatch({
          type: "battleAction",
          turnId,
          actionId: attack.id,
          targets: attack.targetIds,
        }),
      450,
    );
    return () => clearTimeout(timer);
  }, [attack, turnId, dispatch, session.busy]);
  const commands = battle?.actions.filter((a, index, list) => {
    if (!mountain || encounter) return true;
    if (playing) return false;
    if (selected) return a.id === selected && !a.disabled;
    if (!page) return false;
    if (!a.id.startsWith(page + ":")) return false;
    const first = list.findIndex((b) => b.id === a.id && !b.disabled);
    return index === (first < 0 ? list.findIndex((b) => b.id === a.id) : first);
  });
  const aiming = !!(mountain && selected && !playing && commands?.[0]?.pick);
  function back() {
    if (selected && battle) selectAction({ turn: battle.turnId, page });
    else selectAction(undefined);
  }
  function useAction(action: NonNullable<typeof battle>["actions"][number]) {
    if (!battle || playing || action.disabled) return;
    if (battle.encounter && view.party.length > 1) setAutomatic(false);
    if (mountain && !selected && (action.pick || action.consumesWeapon)) {
      selectAction({ turn: battle.turnId, page, action: action.id });
      return;
    }
    selectAction(undefined);
    dispatch({
      type: "battleAction",
      turnId: battle.turnId,
      actionId: action.id,
      targets: action.targetIds,
    });
  }
  const prompt = dialog?.promptId ?? battle?.turnId;
  useEffect(() => {
    if (prompt)
      actions.current
        ?.querySelector<HTMLButtonElement>("button:enabled")
        ?.focus({ preventScroll: true });
  }, [prompt, !!playing, selected, page, automatic]);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (
        canDismissGrowth &&
        e.key === " " &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        if (!e.repeat) dismiss(session.replay);
        return;
      }
      if (pendingDialogue) {
        if (e.key === " " || e.key === "Enter") e.preventDefault();
        return;
      }
      const direction =
        keys[e.key] ??
        (
          { KeyW: "up", KeyA: "left", KeyS: "down", KeyD: "right" } as Record<
            string,
            Facing
          >
        )[e.code];
      if (overhead && !direction) release();

      if (document.querySelector("dialog[open]") || panel.mode === "shop")
        return;
      if (
        inCombat &&
        (e.code === "KeyF" || (automatic && e.key === "Escape"))
      ) {
        e.preventDefault();
        if (!e.repeat) toggleAuto();
        return;
      }
      if (
        inCombat &&
        e.target instanceof HTMLButtonElement &&
        e.target.classList.contains("autoBattle") &&
        (e.key === "Enter" || e.key === " ")
      ) {
        e.preventDefault();
        if (!e.repeat) toggleAuto();
        return;
      }
      if (/^[1-5]$/.test(e.key) && !e.repeat) {
        actions.current
          ?.querySelector<HTMLButtonElement>(`[data-key="${e.key}"]`)
          ?.click();
      }
      if (e.key === "Escape" && (selected || page)) {
        e.preventDefault();
        back();
        return;
      }
      if (e.code === "KeyM" && !e.repeat) {
        document.getElementById("menuButton")?.click();
        return;
      }
      if ((e.code === "KeyC" || e.code === "KeyB") && !e.repeat) {
        document
          .querySelector<HTMLButtonElement>(
            e.code === "KeyC"
              ? ".packButton[aria-keyshortcuts=C]"
              : ".packButton[aria-keyshortcuts=B]",
          )
          ?.click();
        return;
      }
      if (
        !prompt &&
        e.target instanceof HTMLButtonElement &&
        e.target.classList.contains("packButton") &&
        (e.key === "Enter" || e.key === " ")
      )
        return;
      const confirm = e.key === "Enter" || e.key === " ";
      if (!direction && !confirm) return;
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
              (direction === "left" || direction === "up" ? -1 : 1) +
              buttons.length) %
              buttons.length
          ]?.focus();
      } else if (overhead && direction) {
        if (!e.repeat) press(e.key, direction);
      } else if (direction) dispatch({ type: "move", direction });
      else if (!e.repeat) dispatch({ type: "interact" });
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [
    prompt,
    canDismissGrowth,
    session.replay,
    pendingDialogue,
    dispatch,
    panel.mode,
    overhead,
    press,
    release,
    selected,
    page,
    inCombat,
    automatic,
    toggleAuto,
  ]);
  return (
    <main
      onContextMenu={(event) => {
        if (!mountain || !battle || encounter) return;
        event.preventDefault();
        if (!playing && (selected || page)) back();
      }}
      className={
        "game " +
        (mountain
          ? "moonlit mountain"
          : isTower(map, scene) || (isPier(map) && !battle)
            ? "moonlit"
            : "")
      }
    >
      <header className="hud">
        {hudParty.map((member) => (
          <Fragment key={member.actorId}>
            <div
              className="portrait"
              aria-hidden="true"
              style={
                member !== view.party[0] ? portraitOf(member.name) : undefined
              }
            />
            <div
              className="leader"
              data-battle={(mountain && battle && !encounter) || undefined}
            >
              <b>{member.name}</b> <small>Lv.{member.level}</small>
              <div className="gauge">
                <i style={{ width: (100 * member.hp) / member.maxHp + "%" }} />
                生命 {member.hp}/{member.maxHp}
              </div>
              <div className="gauge mp">
                <i
                  style={{
                    width: (100 * Math.max(0, member.mp)) / Math.max(1, member.maxMp) + "%",
                  }}
                />
                真气 {member.mp}/{member.maxMp}
              </div>
            </div>
          </Fragment>
        ))}
        <div className="chapter">
          {mountain ? "伏魔记" : "潮港纪事"}
          <small>
            {!mountain
              ? "第一章　雾夜航灯"
              : inVillageChapter(scene.sceneId)
                ? "第二章　忘忧村"
                : "第一章　三清山初试"}
          </small>
        </div>
        {inCombat ? (
          <button
            className="autoBattle"
            aria-label="自动战斗"
            aria-pressed={automatic}
            aria-keyshortcuts="F"
            onClick={toggleAuto}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M3 11a9 9 0 0 1 15-6l2 2m0-5v5h-5M21 13a9 9 0 0 1-15 6l-2-2m0 5v-5h5" />
              <path
                fill="currentColor"
                stroke="none"
                d="M12 6l3.5 6-3.5 6-3.5-6z"
              />
            </svg>
            自动战斗 · {automatic ? "开" : "关"} <kbd>F</kbd>
          </button>
        ) : (
          <div className="cash" aria-label={"铜钱 " + view.money}>
            <i />
            {view.money}
          </div>
        )}
        {panel.mode === "explore" ? (
          <Menu onTitle={onTitle} />
        ) : (
          <span>
            {battle
              ? encounter
                ? "遭遇"
                : battle.round === 0
                  ? "迎战"
                  : "第 " + battle.round + " 回合"
              : panel.mode === "shop"
                ? "商铺"
                : pendingDialogue
                  ? "战斗胜利"
                  : "对话"}
          </span>
        )}
      </header>
      <div
        className="arena"
        ref={aiming ? actions : undefined}
        inert={!!(mountain && (dialog || encounter))}
      >
        {panel.mode !== "shop" && !playing && <ItemRise />}
        {mountain ? (
          <Mountain
            pendingDialogue={pendingDialogue}
            key={scene.sceneId}
            show={show}
            view={view}
            targeting={
              aiming && commands
                ? {
                    ids: commands.flatMap((a) => a.targetIds),
                    current: focusedTarget,
                    focus: setFocusedTarget,
                    choose(id) {
                      const action = commands.find(
                        (a) => a.targetIds[0] === id,
                      );
                      if (action) useAction(action);
                    },
                  }
                : undefined
            }
          />
        ) : rendered && !failed ? (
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
        {rewards && (
          <Victory
            rewards={rewards}
            onDismiss={
              canDismissGrowth ? () => dismiss(session.replay) : undefined
            }
          />
        )}
        {failed && (
          <span className="depthFailure" role="status">
            场景加载失败
          </span>
        )}
        {!mountain && !battle && !rewards && (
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
        {mountain &&
          battle &&
          !encounter &&
          !playing &&
          !rewards &&
          !attack &&
          !aiming && (
            <div
              className="battleCommands"
              data-team={view.party.length > 1 || undefined}
              ref={actions}
              key={battle.turnId}
            >
              <BattleCommands
                battle={battle}
                commands={commands ?? []}
                page={page}
                selected={selected}
                open={(page) => selectAction({ turn: battle.turnId, page })}
                choose={useAction}
                back={back}
              />
            </div>
          )}
        {!mountain && battle && !encounter && !rewards && (
          <div className="vitals">
            {battle.units.map((u) => (
              <div key={u.unitId} className={u.enemy ? "enemy" : ""}>
                <b>{u.name}</b> {u.hp}/{u.maxHp} <span>HP</span>
                <progress value={u.hp} max={u.maxHp} />
                {u.maxMp > 0 && (
                  <small>
                    {u.mp}/{u.maxMp} 真气
                  </small>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {warning && <p role="alert">{warning}</p>}
      {mountain && battle && !encounter ? (
        <BattleReport
          battle={battle}
          automatic={!!attack || (automatic && !!playing)}
          playing={!!playing}
          message={message}
          page={page}
          selected={selected}
        />
      ) : (
        <aside className={message ? "objective feedback" : "objective"}>
          <i aria-hidden="true">◆</i>
          <span aria-live="polite">
            {(encounter
              ? "前方出现敌人"
              : selected
                ? "请选择目标"
                : rewards
                  ? rewards.growth.join(" · ") || "战斗胜利"
                  : message) ||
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
                  : "选择行动"
                : leader.name +
                  "　" +
                  "↑→↓←"[["up", "right", "down", "left"].indexOf(view.facing)]}
          </span>
        </aside>
      )}
      {cue && <StoryArt key={"art-" + dialog?.promptId} cue={cue} />}
      {pendingDialogue ? null : panel.mode === "shop" ? (
        <Shop />
      ) : battle ? (
        mountain && encounter && playing ? (
          <div className="retreatNotice" role="status">
            <strong>{playing.message}</strong>
          </div>
        ) : mountain && !encounter ? null : (
          <article
            className="combat"
            key={battle.turnId}
            role={mountain && encounter ? "dialog" : undefined}
            aria-modal={mountain && encounter ? true : undefined}
            aria-label={mountain && encounter ? "遭遇敌人" : undefined}
          >
            <strong>
              {encounter ? "遭遇敌人" : playing ? "战况" : "选择行动"}
            </strong>
            <p aria-live="polite">
              {encounter
                ? battle.units
                    .filter((u) => u.enemy)
                    .map((u) => u.name)
                    .join("、")
                : battle.log.join("\n") || "选择行动"}
            </p>
            {mountain && encounter && battle.battleId === "guardian" && (
              <p className="guardianAdvice">
                护灯兽会封招。可用群毒牵制三敌，投掷备用剑先攻护剑神。重伤时用玉蓝草。
              </p>
            )}
            <div ref={actions} className={encounter ? "encounterChoices" : ""}>
              {commands?.map((a) => (
                <button
                  disabled={!!playing || a.disabled}
                  key={JSON.stringify([a.id, a.targetIds])}
                  onClick={() => useAction(a)}
                >
                  <Icon id={a.id} />
                  {a.label}
                </button>
              ))}
            </div>
          </article>
        )
      ) : dialog ? (
        <article
          role="dialog"
          aria-modal={mountain || undefined}
          aria-label={dialog.speaker ?? "选择回应"}
          className={
            cue ||
            (mountain &&
              (["murong", "miasma", "wangyou"].includes(scene.sceneId) ||
                /^2-1[0-7]$/.test(map.mapId))) ||
            (mountain &&
              session.flags.includes("sword") &&
              (scene.sceneId === "vault" || scene.sceneId === "mouth"))
              ? "sceneStory"
              : undefined
          }
          key={dialog.promptId}
        >
          {(speakerPortrait ||
            ["守塔人", "无机子"].includes(dialog.speaker ?? "") ||
            dialog.speaker === leader.name) && (
            <span
              style={speakerPortrait}
              className={
                "portrait speaker " +
                (["守塔人", "无机子"].includes(dialog.speaker ?? "")
                  ? "keeper"
                  : "")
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
          {!onTitle && (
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
          )}

          <div className="keytips">
            {[
              "WASD / 方向键　移动",
              "空格　" + session.action,
              "C 角色",
              "B 背包",
              "M 菜单",
              ...(mountain ? ["滚轮　缩放"] : []),
            ].join("　　")}
          </div>
          <div className="tools">
            <button
              className="talk"
              data-inspect={
                (mountain && session.action === "调查") || undefined
              }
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
              {session.action}
            </button>
            <button
              className="packButton"
              aria-keyshortcuts="C"
              onClick={() => setSheet("角色")}
            >
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <circle cx="12" cy="7" r="4" />
                <path d="M3 21q0-8 9-8t9 8ZM8 14l4 5 4-5" />
              </svg>
              角色
            </button>
            <button
              className="packButton"
              aria-keyshortcuts="B"
              onClick={() => setSheet("背包")}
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
          {sheet && <Pack initial={sheet} close={() => setSheet(undefined)} />}
        </footer>
      )}
    </main>
  );
}
