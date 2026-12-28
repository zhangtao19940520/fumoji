import { fieldMask } from "../render/fieldMask";
import { twinLunge } from "../render/depth/twin";
import { TwinLight } from "./TwinLight";
import { CoopImpact, CoopTrail, coopVariant } from "./CoopLight";
import meiBattle from "../render/art/mei-battle.png";
import { duoStance, soloStance, swordLunge } from "../render/depth/sword";
import { footing } from "../render/surfaces";
import { battleAudio, soundTrack } from "../render/audio/battle";
import wildlife from "../render/art/wildlife.png";
import { highPassFrame } from "../render/highPassArt";
import { SpellLight } from "./SpellLight";
import { sideJournal, wildlifeArt } from "../content/chapterExtras";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { SessionContext, useGame } from "../app/session";
import { platforms } from "../content/descent";
import { chapter, inVillageChapter } from "../content/chapter";
import type { GameView } from "../engine/state";
import { exitLocked } from "../engine/explore";
import type { BattleBeat } from "../engine/battle";
import { Projectile } from "./Projectile";
import {
  hitStopEnd,
  isThrust,
  release,
  impact,
  timeline,
  projectile,
  type Playback,
  type Strike,
  type TwinStrike,
} from "../render/depth/replay";

const names = new Map(chapter.scenes.map((s) => [s.sceneId, s.name]));
const rooms = new Set(
  chapter.scenes.filter((s) => s.mapId.startsWith("2-")).map((s) => s.sceneId),
);
const nameOf = (id: string) => names.get(id) ?? "下山";
type Battle = Extract<GameView["panel"], { mode: "battle" }>;
function showTag(anchor: HTMLElement) {
  const tip = anchor.querySelector("em")!;
  tip.showPopover();
  const rect = anchor.getBoundingClientRect();
  const center = rect.left + rect.width / 2;
  tip.style.left =
    Math.max(
      8,
      Math.min(
        center - tip.offsetWidth / 2,
        window.innerWidth - tip.offsetWidth - 8,
      ),
    ) + "px";
  tip.style.top = rect.top - tip.offsetHeight - 6 + "px";
}
function StatusTags({ unit }: { unit: Battle["units"][number] }) {
  if (!unit.hp || !unit.tags?.length) return null;
  return (
    <div className="statusTags">
      {unit.tags.map((tag) => (
        <abbr
          key={tag.label}
          className={tag.tone}
          tabIndex={0}
          onPointerEnter={(e) => showTag(e.currentTarget)}
          onPointerLeave={(e) =>
            e.currentTarget.querySelector("em")!.hidePopover()
          }
          onFocus={(e) => showTag(e.currentTarget)}
          onBlur={(e) => e.currentTarget.querySelector("em")!.hidePopover()}
          aria-label={tag.label + "，" + tag.description}
        >
          {tag.label}
          <em popover="manual" role="tooltip">
            {tag.description}
          </em>
        </abbr>
      ))}
    </div>
  );
}
function FighterInfo({
  unit,
  bottom,
}: {
  unit: Battle["units"][number];
  bottom: number;
}) {
  const meter = (label: string, value: number, max: number) => (
    <div
      className="fighterMeter"
      role="meter"
      aria-label={label}
      aria-valuenow={Math.max(0, value)}
      aria-valuetext={value < 0 ? String(value) : undefined}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <i style={{ width: (Math.max(0, value) / max) * 100 + "%" }} />
      <small>
        {value}/{max}
      </small>
    </div>
  );
  return (
    <div className="fighterInfo" style={{ bottom: bottom + "%" }}>
      <StatusTags unit={unit} />
      <b>{unit.name}</b>
      {meter("生命", unit.hp, unit.maxHp)}
      {unit.maxMp > 0 && meter("真气", unit.mp, unit.maxMp)}
    </div>
  );
}
type Targeting = {
  ids: string[];
  current?: string;
  focus: (id: string) => void;
  choose: (id: string) => void;
};

function TargetRing() {
  return (
    <svg
      aria-hidden="true"
      className="targetRing"
      viewBox="0 0 200 52"
      fill="none"
      stroke="currentColor"
    >
      <ellipse cx="100" cy="26" rx="87" ry="19" strokeWidth="2.2" />
      <ellipse
        cx="100"
        cy="26"
        rx="78"
        ry="15"
        strokeWidth="1.2"
        opacity=".8"
      />
      <path
        d="M25 13Q40 6 72 4 M128 4Q160 6 175 13 M25 39Q40 46 72 48 M128 48Q160 46 175 39"
        strokeWidth="2"
      />
      <path
        fill="currentColor"
        d="M1 26 13 20 25 26 13 32Z M199 26 187 20 175 26 187 32Z"
      />
    </svg>
  );
}
function strikePose(t: number, active: boolean, struck: boolean) {
  if (active) {
    const windup = Math.min(1, t / release);
    const snap = Math.min(1, Math.max(0, (t - release) / 0.09));
    const lean =
      (-5 * windup + 14 * snap) * Math.min(1, (1 - t) / (1 - hitStopEnd)) ** 2;
    return `rotate(${lean}deg)`;
  }
  if (!struck) return "none";
  // Hold the contact pose, then kick back and settle.
  const dt = Math.max(0, t - hitStopEnd);
  const kick = Math.min(1, dt / 0.09) * Math.max(0, 1 - dt / 0.48) ** 2;
  return `translate(${kick * 21}%,${-kick * 6}%) rotate(${kick * 16}deg)`;
}

function Duel({
  battle,
  beat,
  strike,
  twin,
  t,
  targeting,
}: {
  battle: Battle;
  beat?: BattleBeat;
  strike?: Strike;
  twin?: TwinStrike;
  t: number;
  targeting?: Targeting;
}) {
  const { scene } = useGame();
  const power = Math.sin(t * Math.PI);
  const allies = battle.units.filter((u) => !u.enemy).length;
  useEffect(() => {
    if (allies > 1) new Image().src = meiBattle;
  }, [allies]);
  const group = battle.units.length - allies > 1;
  const host = useRef<HTMLDivElement>(null);
  // Keep the two ranks apart when a tall window narrows the battlefield.
  const [aspect, setAspect] = useState(2);
  const scale = Math.min(1, aspect / 2);
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width && contentRect.height)
        setAspect(contentRect.width / contentRect.height);
    });
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  // Playback keeps the initiating turn until the whole response has resolved.
  const ranks = battle.units.slice(0, allies).map((unit) => {
    const slot =
      allies === 1
        ? soloStance
        : unit.unitId === battle.activeUnitId
          ? duoStance
          : { x: 10, y: 61, height: 32 };
    return { ...slot, height: slot.height * scale };
  });
  const positions = [
    ...ranks.map(({ x, y }) => [x, y]),
    [group ? 84 : 74, 76],
    [68, 52],
    [allies > 1 ? 67 : 62, 92],
  ];
  const changes = beat?.coop?.opening === false ? [] : (beat?.changes ?? []);
  const targets = changes.map((change) => {
    const [x, y] =
      positions[battle.units.findIndex((u) => u.unitId === change.target)];
    return [(x - 50) / 5, (y - 50) / 5];
  });
  const figures = battle.units.map((unit, i) => {
    const baseName = unit.name.split(" ")[0];
    const wild = wildlifeArt[baseName];
    const passArt = unit.enemy && highPassFrame(baseName, false);
    // Atlas padding is specific to the artwork, independent of party size.
    const boss = i === allies && wild === undefined && !passArt;
    const height =
      ranks[i]?.height ??
      scale * (wild !== undefined || passArt ? (group ? 28 : 37) : boss ? 53 : 30);
    const bottom =
      wild === 1
        ? 12
        : wild === 0
          ? -12
          : wild !== undefined
            ? -2
            : boss && !group
              ? -13
              : 0;
    const head =
      wild === 0
        ? 82
        : !unit.enemy || wild !== undefined || passArt
          ? 100
          : boss
            ? 103
            : 91;
    const infoBottom = head + bottom;
    const [x, y] = positions[i];
    return {
      infoBottom,
      wild,
      passArt,
      height,
      bottom,
      center: [x, y - height * (0.5 + bottom / 100)],
    };
  });
  const aim = (id: string) =>
    figures[battle.units.findIndex((u) => u.unitId === id)].center;
  const coop = beat?.coop;
  const coopLight =
    beat && coop?.opening && beat.changes[0]
      ? {
          variant: coopVariant(beat.action),
          sources: coop.participants.map(aim),
          target: aim(beat.changes[0].target),
        }
      : undefined;
  const thrown = projectile(beat);
  const caster =
    thrown && beat
      ? figures[battle.units.findIndex((u) => u.unitId === beat.actor)]
      : undefined;
  const thrust = isThrust(beat);
  const melee = thrust || !!twin;
  const lunge =
    thrust && beat
      ? swordLunge(t, aim(beat.changes[0].target), strike ?? "thrust", ranks[0])
      : undefined;
  const motion = useRef({ beat, t, targets });
  motion.current = { beat, t, targets };
  useEffect(() => {
    let dispose: (() => void) | undefined,
      closed = false;
    import("../render/depth/battleFloor")
      .then(({ battleFloor }) => {
        if (!closed) dispose = battleFloor(host.current!, () => motion.current);
      })
      .catch(console.error);
    return () => {
      closed = true;
      dispose?.();
    };
  }, []);
  return (
    <div className="grotto">
      <div className="arenaFloor" ref={host} />
      <div className="rays" />
      {coopLight && <CoopTrail {...coopLight} t={t} />}
      {battle.units.map((unit, i) => {
        const { wild, height, bottom, passArt } = figures[i];
        const n = group ? 12 + i - allies : 3 + Number(scene.sceneId.slice(4));
        const active = beat?.actor === unit.unitId;
        const hit = beat?.changes.find((c) => c.target === unit.unitId);
        // A later co-op strike can still target a foe that already fell.
        const damage = hit && t >= impact && (unit.hp > 0 || hit.delta < 0);
        const dual =
          active && twin && beat && ranks[i]
            ? twinLunge(t, aim(beat.changes[0].target), twin, ranks[i])
            : undefined;
        const step = dual ?? (i === 0 ? lunge : undefined);
        const attack =
          active &&
          !step &&
          !thrown &&
          beat?.action !== "poison" &&
          beat?.action !== "confused" &&
          !beat?.action.startsWith("skill:") &&
          beat?.changes.some((c) => c.delta < 0);
        const passFrame = passArt && attack && t >= 0.25 && t <= 0.7
          ? highPassFrame(unit.name.split(" ")[0], true)
          : passArt;
        const lean = attack
          ? (unit.enemy ? -1 : 1) *
            Math.min(1, t / 0.38, (1 - t) / 0.62) *
            (group ? 15 : 22)
          : 0;
        const [x, y] = positions[i];
        const focused = targeting?.current === unit.unitId;
        return (
          <div
            key={unit.unitId}
            data-aimed={focused || undefined}
            data-twin={dual ? twin : undefined}
            data-rank={
              unit.enemy || allies === 1
                ? undefined
                : unit.unitId === battle.activeUnitId
                  ? "front"
                  : "rear"
            }
            data-turn={
              (!beat && allies > 1 && battle.activeUnitId === unit.unitId) ||
              undefined
            }
            className={"fighter " + (i > allies ? "guard" : "")}
            style={{
              height: (dual?.height ?? height) + "%",
              left: (step?.left ?? x + lean) + "%",
              transform: step ? `translateX(${step.offset}%)` : undefined,
              top: (step?.top ?? y - (attack ? power * 4 : 0)) + "%",
              opacity: unit.hp || damage ? 1 : 0.13,
              zIndex: thrown && hit ? 96 : step || attack ? 95 : y,
            }}
          >
            {unit.hp > 0 && !dual && (
              <FighterInfo unit={unit} bottom={figures[i].infoBottom} />
            )}
            {focused && <TargetRing />}
            <div
              className="aura"
              style={{
                opacity:
                  active || (coopLight && coop?.participants.includes(unit.unitId))
                    ? power
                    : 0.15,
              }}
            />
            <div
              data-pose={
                dual?.pose ?? (i ? undefined : (step?.pose ?? "ready"))
              }
              className={
                "figure " + (unit.enemy ? "foe" : i ? "plum" : "swordsman")
              }
              style={{
                rotate: step?.tilt,
                transformOrigin: dual
                  ? "center"
                  : step?.tilt
                    ? "50% 42%"
                    : undefined,
                bottom: (i ? bottom : -1) + "%",
                backgroundImage:
                  passFrame
                    ? "url(" + passFrame + ")"
                    : wild !== undefined ? "url(" + wildlife + ")" : undefined,
                backgroundSize: passFrame ? "contain" : wild !== undefined ? "200%" : undefined,
                imageRendering: passFrame ? "pixelated" : undefined,
                backgroundRepeat: passFrame ? "no-repeat" : undefined,
                backgroundPosition:
                  passFrame ? "center bottom" : wild !== undefined
                    ? (wild % 2) * 100 + "% " + Math.floor(wild / 2) * 100 + "%"
                    : unit.enemy
                      ? ((n % 4) * 100) / 3 +
                        "% " +
                        (Math.floor(n / 4) * 100) / 3 +
                        "%"
                      : undefined,
                animationPlayState:
                  (melee || thrown) && t >= impact && t < hitStopEnd
                    ? "paused"
                    : undefined,
                filter:
                  damage && (melee || thrown)
                    ? `brightness(${1 + 2.6 * Math.max(0, 1 - (t - impact) / 0.19)})`
                    : damage
                      ? "brightness(" +
                        (1 +
                          power *
                            (beat?.action.startsWith("skill:") ? 0.55 : 1.7)) +
                        ")"
                      : "",
                transform:
                  thrown || melee
                    ? strikePose(t, active && !melee, !!damage && hit.delta < 0)
                    : damage && hit.delta < 0
                      ? "translateX(" + Math.sin(t * 38) * 6 + "px)"
                      : "none",
              }}
            />
            {!coop && dual && twin && dual.pose === twin && (
              <TwinLight
                move={twin}
                contact={dual.contact}
                tilt={dual.tilt}
                t={t}
              />
            )}
            {!coop && i === 0 && lunge?.pose === "thrust" && (
              <svg
                className="thrustLight"
                data-strike={strike}
                viewBox="0 0 320 80"
                aria-hidden
                style={{
                  rotate: lunge.tilt,
                  transformOrigin: "-15.38% 50%",
                  opacity: Math.min(1, (t - 0.29) * 16, (0.59 - t) * 9),
                }}
              >
                {lunge.direction !== 0 && (
                  <g
                    transform={
                      lunge.direction < 0
                        ? "translate(0 80) scale(1 -1)"
                        : undefined
                    }
                  >
                    <path
                      fill="currentColor"
                      opacity=".36"
                      d="M317 40 Q323 -104 154 -246 Q254 -103 198 40Z"
                    />
                    <path
                      fill="currentColor"
                      d="M318 40 Q313 -136 107 -278 Q291 -132 291 40Z"
                    />
                    <path
                      fill="#fffce0"
                      d="M317 40 Q314 -93 189 -208 Q303 -86 308 40Z"
                    />
                    <path
                      fill="currentColor"
                      d="M327 12Q322 -94 238 -180Q317 -86 327 12 M276 -5Q264 -99 191 -163Q253 -98 276 -5"
                    />
                  </g>
                )}
                <path
                  fill="currentColor"
                  opacity=".65"
                  d="M5 41L250 32L317 40L250 48Z M86 27L252 32L223 34Z M114 55L247 47L211 47Z"
                />
                <path fill="#fffdea" d="M107 40L265 36L318 40L265 44Z" />
                {t >= impact && (
                  <path
                    fill="#fff5c6"
                    d="M265 40L302 35L288 4L311 30L336 10L321 35L364 40L324 45L333 74L311 50L291 82L303 46Z"
                  />
                )}
              </svg>
            )}
            {active && beat?.action === "guard" && (
              <svg
                className="spellLight"
                viewBox="0 0 100 100"
                aria-hidden
                style={{ color: "#ffe7a1", opacity: power }}
              >
                <path
                  d="M50 19L73 27Q75 66 50 78Q25 66 27 27Z"
                  stroke="currentColor"
                  fill="#ffcb702d"
                  strokeWidth="1.4"
                />
                <path
                  d="M50 25L67 31Q68 62 50 71Q32 62 33 31Z"
                  stroke="currentColor"
                  fill="none"
                />
              </svg>
            )}
            {hit && coopLight && <CoopImpact variant={coopLight.variant} t={t} />}
            {hit && !coop && beat?.action.startsWith("skill:") && (
              <SpellLight beat={beat} t={t} delta={hit.delta} />
            )}
            {hit && thrown && beat && caster && (
              <Projectile
                kind={thrown}
                item={beat.thrownWeapon ?? beat.thrownItem!}
                from={caster.center}
                height={caster.height}
                aspect={aspect}
                to={figures[i].center}
                targetHeight={height}
                bottom={bottom}
                t={t}
              />
            )}
            {damage && (
              <>
                {!melee &&
                  !coop &&
                  !thrown &&
                  beat?.action !== "poison" &&
                  !beat?.action.startsWith("skill:") && (
                    <i
                      className={hit.delta < 0 ? "slash" : "recovery"}
                      style={{
                        opacity: power,
                        transform:
                          "scale(" +
                          (0.6 + t) +
                          ") rotate(" +
                          (-70 + t * 60) +
                          "deg)",
                      }}
                    />
                  )}
                <strong
                  style={{
                    bottom: 40 + t * 22 + "%",
                    left: unit.enemy ? "84%" : "18%",
                    fontSize: hit.note ? "21px" : undefined,
                    color:
                      thrown && !hit.delta
                        ? "#fff4b6"
                        : hit.delta < 0
                          ? "#fff1c7"
                          : "#93ffc2",
                  }}
                >
                  {hit.delta > 0 ? "+" : ""}
                  {hit.delta || ""} {hit.note}
                </strong>
              </>
            )}
            {targeting?.ids.includes(unit.unitId) && (
              <button
                className="fighterTarget"
                tabIndex={-1}
                aria-label={"选中" + unit.name}
                onFocus={() => targeting.focus(unit.unitId)}
                onPointerMove={(e) => {
                  if (!focused) e.currentTarget.focus({ preventScroll: true });
                }}
                onClick={() => targeting.choose(unit.unitId)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Mountain({
  pendingDialogue,
  show,
  view,
  targeting,
}: {
  pendingDialogue: boolean;
  show: (frame?: Playback) => void;
  view: GameView;
  targeting?: Targeting;
}) {
  const store = useContext(SessionContext);
  const { map, scene, flags, hint } = useGame();
  const overview = useMemo(
    () => fieldMask(map, scene.spawn),
    [map, scene.spawn],
  );
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [motion, setMotion] = useState<{
    beat?: BattleBeat;
    strike?: Strike;
    twin?: TwinStrike;
    t: number;
  }>({
    t: 0,
  });
  const battle =
    view.panel.mode === "battle" && !view.panel.encounter ? view.panel : null;
  useEffect(() => {
    let raf = 0;
    let noticeTimer: ReturnType<typeof setTimeout> | undefined;
    const audio = battleAudio();
    let nextStep = 0;
    let lastSurface: ReturnType<typeof footing> | undefined;
    const unsubscribe = store.subscribe((s, prev) => {
      const a = prev.view.position,
        b = s.view.position;
      const now = performance.now();
      if (
        !prev.busy &&
        prev.view.panel.mode === "explore" &&
        prev.scene.sceneId === s.scene.sceneId &&
        Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1
      ) {
        const surface = footing(s.map, b, s.scene.sceneId);
        if (now >= nextStep || surface !== lastSurface) {
          audio.play(surface);
          lastSurface = surface;
          nextStep = now + 175;
        }
      }
      if (
        s.view.panel.mode === "battle" &&
        s.view.panel.encounter &&
        prev.view.panel.mode !== "battle"
      )
        audio.play("alert");
      if (
        !s.replay ||
        s.replay === prev.replay ||
        prev.view.panel.mode !== "battle"
      )
        return;
      const track = soundTrack(s.replay, audio.play);
      const replay = s.replay;
      const first = replay.beats[0];
      function begin() {
        if (!first || matchMedia("(prefers-reduced-motion: reduce)").matches) {
          track.instant();
          show(undefined);
          return;
        }
        const start = performance.now(),
          play = timeline(prev.view, replay, start);
        function tick(now: number) {
          const step = play(now);
          track.tick(step?.beat, step?.t ?? 0);
          show(step?.frame);
          setMotion({
            beat: step?.beat,
            strike: step?.strike,
            twin: step?.twin,
            t: step?.t ?? 0,
          });
          if (step) raf = requestAnimationFrame(tick);
        }
        tick(start);
      }
      if (first?.retreatFailed) {
        // Keep the encounter scene mounted until the notice has been read.
        show({ view: prev.view, message: first.label });
        noticeTimer = setTimeout(begin, 1100);
      } else begin();
    });
    return () => {
      unsubscribe();
      clearTimeout(noticeTimer);
      audio.dispose();
      cancelAnimationFrame(raf);
    };
  }, [store, show]);
  const bridgeOpen = scene.sceneId === "pass" && flags.includes("complete");
  const sealed = scene.sceneId === "mouth" && flags.includes("sword");
  const lampState =
    scene.sceneId === "vault" || scene.sceneId.startsWith("lamp")
      ? flags
          .filter((f) => /^lamp[1-8]$/.test(f))
          .sort()
          .join(",")
      : "";
  useEffect(() => {
    if (battle) return;
    const el = host.current!;
    let disposed = false,
      destroy: (() => void) | undefined;
    setLoading(true);
    import("../render/depth/landscape")
      .then(({ landscape }) => {
        if (disposed) return;
        return landscape(el, store, {
          nameOf,
          isRoom: (id) => rooms.has(id),
          go: () => {},
        }).then((stop) => {
          if (disposed) stop();
          else {
            destroy = stop;
            setLoading(false);
          }
        });
      })
      .catch((e) => {
        console.error(e);
        setError("场景加载失败，请重启客户端");
      });
    return () => {
      disposed = true;
      destroy?.();
    };
  }, [store, !!battle, lampState, sealed, bridgeOpen]);
  const pos = view.position;
  const { active, done } = sideJournal(flags, scene.sceneId);
  const nextGate =
    scene.sceneId === "wangyou"
      ? flags.includes("F204")
        ? "eastRoad"
        : flags.includes("F202")
          ? "south"
          : "murong"
      : undefined;
  return (
    <>
      {motion.beat?.retreatFailed && (
        <div className="retreatFlash" aria-hidden />
      )}
      {battle ? (
        <Duel battle={battle} {...motion} targeting={targeting} />
      ) : (
        <div
          ref={host}
          data-rewards={pendingDialogue || undefined}
          className="stage world"
          aria-label={scene.name}
        >
          {(error || loading) && (
            <span role="status">{error || "正在进入" + scene.name + "…"}</span>
          )}
        </div>
      )}
      {!battle && (
        <nav className="guide" aria-label="场景向导">
          <div className="region">
            <small>
              {scene.sceneId === "cityRoad"
                ? "石梦城"
                : scene.sceneId === "miasma" || scene.sceneId === "hunter"
                  ? "毒瘴林"
                  : inVillageChapter(scene.sceneId) && !platforms[scene.sceneId]
                    ? "忘忧村"
                    : "三清山"}
              　/　
              {pos.x}，{pos.y}
            </small>
            <h2>{scene.name}</h2>
          </div>
          <svg
            className="overview"
            viewBox={[-1, -1, map.width + 2, map.height + 2].join(" ")}
            role="img"
            aria-label="小地图"
          >
            <path
              fill="#94aea0"
              d={overview
                .map((r, y) =>
                  Array.from(
                    r.matchAll(/0+/g),
                    (m) =>
                      "M" +
                      m.index +
                      " " +
                      y +
                      "h" +
                      m[0].length +
                      "v1h-" +
                      m[0].length +
                      "z",
                  ).join(""),
                )
                .join("")}
            />
            {[...scene.exits, ...scene.triggers].map((e) =>
              "to" in e && exitLocked(e, flags) ? (
                <path
                  key={e.id}
                  d={`M${e.x} ${e.y}l1 1m-1 0l1 -1`}
                  stroke="#e8ad98"
                  strokeWidth=".25"
                />
              ) : (
                <rect
                  key={e.id}
                  x={e.x}
                  y={e.y}
                  width="1"
                  height="1"
                  fill={
                    "to" in e && sealed && e.to === "vault"
                      ? "#586461"
                      : "to" in e && e.to.startsWith("lamp")
                        ? flags.includes(e.to)
                          ? "#ffe66b"
                          : "#425665"
                        : "#ffbe66"
                  }
                />
              ),
            )}
            {nextGate &&
              scene.exits
                .filter((e) => e.to === nextGate)
                .map((e) => (
                  <rect
                    key={"guide-" + e.id}
                    x={e.x}
                    y={e.y}
                    width="1"
                    height="1"
                    fill="#fff2ac"
                    stroke="#fff2ac"
                    strokeWidth=".55"
                  />
                ))}
            {scene.objects
              .filter((o) => o.presentation !== "hidden")
              .map((o) => (
                <circle
                  key={o.id}
                  cx={o.x + 0.5}
                  cy={o.y + 0.5}
                  r=".55"
                  fill={
                    sealed && o.id.startsWith("落石") ? "#586461" : "#ffdf91"
                  }
                />
              ))}
            <circle
              cx={pos.x + 0.5}
              cy={pos.y + 0.5}
              r=".8"
              fill="#32ffdc"
              stroke="#082e2c"
              strokeWidth=".3"
            />
          </svg>
          <small>当前任务</small>
          <p>{hint}</p>
          {(scene.sceneId === "vault" || scene.sceneId.startsWith("lamp")) && (
            <div className="lampProgress" aria-label="八灯状态">
              {Array.from({ length: 8 }, (_, i) => (
                <span
                  key={i}
                  aria-current={
                    scene.sceneId === "lamp" + (i + 1) ? "location" : undefined
                  }
                  aria-label={`灯洞${i + 1} ${flags.includes("lamp" + (i + 1)) ? "已亮" : "未亮"}`}
                  data-lit={flags.includes("lamp" + (i + 1))}
                >
                  {i + 1}
                </span>
              ))}
            </div>
          )}
          {active.length + done.length > 0 && (
            <section aria-label="支线任务" className="sideJournal">
              <div className="journalTitle">
                支线任务
                <span>
                  {active.length ? `在办 ${active.length}` : "全部完成"}
                </span>
              </div>
              <div
                className="journalList"
                tabIndex={0}
                aria-label="任务列表"
                role="group"
              >
                {active.map(({ id, name, hint, ready, progress, total }) => (
                  <div key={id} className="journalEntry" data-ready={ready}>
                    <div>
                      <strong>{name}</strong>
                      <span>{ready ? "待交差" : `${progress} / ${total}`}</span>
                    </div>
                    <p>{hint}</p>
                  </div>
                ))}
                {done.length > 0 && (
                  <details>
                    <summary>已完成（{done.length}）</summary>
                    {done.map(({ id, name }) => (
                      <div key={id}>✓　{name}</div>
                    ))}
                  </details>
                )}
              </div>
            </section>
          )}
        </nav>
      )}
    </>
  );
}
