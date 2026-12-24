import type { Replay } from "../../engine/game";
import type { GameView } from "../../engine/state";

export type Playback = {
  view: GameView;
  message: string;
  outcome?: Replay["outcome"];
};
export const beatMs = 560;
export const impact = 0.39;
export function timeline(view: GameView, replay: Replay, start: number) {
  const panel = view.panel;
  if (panel.mode !== "battle") throw Error("缺少战斗起始状态");
  const units = panel.units.map((u) => ({ ...u }));
  const log: string[] = [];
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
    for (const { target, delta } of beat.changes) {
      const unit = units.find((u) => u.unitId === target)!;
      unit.hp += delta;
      log.push(
        caption + " → " + unit.name + " " + (delta >= 0 ? "+" : "") + delta,
      );
    }
    save(caption);
  }
  const outcome = replay.outcome;
  if (outcome)
    save({ win: "胜利", lose: "战败", flee: "已撤退" }[outcome], outcome);
  return (now: number) => {
    const elapsed = Math.max(0, now - start) / beatMs;
    const i = Math.floor(elapsed),
      t = elapsed - i;
    const beat = replay.beats[i];
    if (beat) return { frame: frames[i * 2 + Number(t >= impact)], beat, t };
    if (outcome && i === replay.beats.length)
      return { frame: frames.at(-1)!, outcome, t };
  };
}
