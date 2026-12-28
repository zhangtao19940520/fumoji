import type { Replay } from "../../engine/game";
import type { GameView } from "../../engine/state";

export type Playback = {
  view: GameView;
  message: string;
  outcome?: Replay["outcome"];
};
export const beatMs = 560;
export const impact = 0.39;
export const strikeMs = 720;
export const throwMs = 960;
const coopMs = 1000;
export function projectile(beat?: Replay["beats"][number]) {
  if (beat?.thrownWeapon) return "weapon";
  const item = beat?.thrownItem;
  if (!item) return;
  if (item.endsWith("符")) return "seal";
  if (item === "毒铁菱") return "thorn";
  if (item === "七步蛇毒" || item === "六毒蚀脏粉" || item === "青蛇卵")
    return "poison";
  if (item === "勾魂散" || item === "七杳草根" || item === "迷君杉")
    return "powder";
  if (item === "飞蝗石") return "stone";
  if (item === "梅花镖") return "star";
  return "dart";
}
export function isThrust(beat?: Replay["beats"][number]) {
  return beat?.actor === "party:qing" && beat.action === "basic";
}
export function isTwinAttack(beat?: Replay["beats"][number]) {
  return beat?.actor === "party:mei" && beat.action === "basic";
}
const twinStrikes = ["cross", "rush", "dive"] as const;
export type TwinStrike = (typeof twinStrikes)[number];
export function rollTwinStrike(random = Math.random): TwinStrike {
  return twinStrikes[Math.floor(random() * twinStrikes.length)];
}
export const release = 0.18;
export const hitStopEnd = impact + 0.1;
const strikes = ["thrust", "cleave", "rising"] as const;
export type Strike = (typeof strikes)[number];
export function rollStrike(random = Math.random): Strike {
  return strikes[Math.floor(random() * strikes.length)];
}
export function timeline(view: GameView, replay: Replay, start: number) {
  const panel = view.panel;
  if (panel.mode !== "battle") throw Error("缺少战斗起始状态");
  // Roll once per attack, outside the frame loop and the combat RNG.
  const motions = replay.beats.map((beat) =>
    isThrust(beat)
      ? { strike: rollStrike() }
      : isTwinAttack(beat)
        ? { twin: rollTwinStrike() }
        : {},
  );
  const units = panel.units.map((u) => ({ ...u }));
  const log = panel.log.slice(-3);
  const frames: Playback[] = [];
  const save = (message: string, outcome?: Replay["outcome"]) =>
    frames.push({
      message,
      outcome,
      view: {
        ...view,
        party: view.party.map((p, i) => ({
          ...p,
          hp: units[i].hp,
          mp: units[i].mp,
        })),
        panel: {
          ...panel,
          encounter: false,
          units: units.map((u) => ({ ...u })),
          log: log.slice(-3),
        },
      },
    });
  for (const beat of replay.beats) {
    const actor = units.find((u) => u.unitId === beat.actor)!;
    actor.mp = beat.mp;
    const caption = actor.name + " · " + beat.label;
    save(caption);
    if (!beat.changes.length) log.push(caption);
    for (const { target, delta, note, mp, tags } of beat.changes) {
      const unit = units.find((u) => u.unitId === target)!;
      unit.hp += delta;
      if (tags) unit.tags = tags;
      if (mp !== undefined) unit.mp = mp;
      log.push(
        caption +
          " → " +
          unit.name +
          " " +
          (delta > 0 ? "+" : "") +
          (delta || "") +
          (note ?? ""),
      );
    }
    if (beat.actorTags) actor.tags = beat.actorTags;
    save(caption);
  }
  const outcome = replay.outcome;
  if (outcome)
    save({ win: "胜利", lose: "战败", flee: "已撤退" }[outcome], outcome);
  const durationOf = (beat?: Replay["beats"][number]) => {
    if (beat?.coop) return beat.coop.opening ? coopMs : strikeMs;
    if (projectile(beat)) return throwMs;
    if (isThrust(beat) || isTwinAttack(beat)) return strikeMs;
    return beat?.action.startsWith("skill:mrs-") ? 940 : beatMs;
  };
  return (now: number) => {
    let elapsed = Math.max(0, now - start);
    let i = 0;
    while (i < replay.beats.length) {
      const duration = durationOf(replay.beats[i]);
      if (elapsed < duration) break;
      elapsed -= duration;
      i++;
    }
    const beat = replay.beats[i];
    const t = elapsed / durationOf(beat);
    if (beat)
      return {
        frame: frames[i * 2 + Number(t >= impact)],
        beat,
        t,
        strike: motions[i].strike,
        twin: motions[i].twin,
      };
    if (outcome && i === replay.beats.length && t < 1)
      return { frame: frames.at(-1)!, outcome, t };
  };
}
