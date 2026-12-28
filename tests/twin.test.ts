import { expect, it } from "vitest";
import {
  hitStopEnd,
  impact,
  rollTwinStrike,
  isTwinAttack,
} from "../src/render/depth/replay";
import { duoStance } from "../src/render/depth/sword";
import { twinLunge } from "../src/render/depth/twin";
import { soundTrack } from "../src/render/audio/battle";

it("仅小梅普攻等概率抽取三种双剑招式，双剑只结算一次命中音", () => {
  expect([0, 1 / 3, 2 / 3, 0.999].map((n) => rollTwinStrike(() => n))).toEqual([
    "cross",
    "rush",
    "dive",
    "dive",
  ]);
  const beat = {
    actor: "party:mei",
    action: "basic",
    mp: 0,
    label: "攻击",
    changes: [{ target: "enemy:0", delta: -5 }],
  };
  expect(isTwinAttack(beat)).toBe(true);
  expect(isTwinAttack({ ...beat, actor: "party:qing" })).toBe(false);
  expect(isTwinAttack({ ...beat, action: "item:双手剑" })).toBe(false);
  expect(isTwinAttack({ ...beat, action: "skill:mrs-3-1" })).toBe(false);
  const cues: string[] = [];
  const track = soundTrack({ beats: [beat] }, (cue) => cues.push(cue));
  for (const t of [0, impact, hitStopEnd, 1]) track.tick(beat, t);
  expect(cues).toEqual(["twin", "hit"]);
});

it.each(["cross", "rush", "dive"] as const)(
  "双剑 %s 在不同高度停顿、对准剑尖并归位",
  (move) => {
    for (const height of [duoStance.height, 32]) {
      const stance = { ...duoStance, height };
      for (const target of [
        [68, 38],
        [84, 62],
        [67, 78],
      ]) {
        const at = (t: number) => twinLunge(t, target, move, stance);
        expect(at(0.12).pose).toBe("coil");
        const hit = at(impact);
        expect(hit.pose).toBe(move);
        expect(hit).toEqual(at(hitStopEnd));
        const [dx, dy] = hit.contact.map((p) => (p - 256) / 512);
        const a = parseFloat(hit.tilt);
        expect(hit.left).toBe(target[0]);
        expect(
          hit.offset / 100 + dx * Math.cos(a) - dy * Math.sin(a),
        ).toBeCloseTo(0);
        expect(
          hit.top + hit.height * (dx * Math.sin(a) + dy * Math.cos(a) - 0.5),
        ).toBeCloseTo(target[1]);
        expect(at(1)).toMatchObject({
          pose: "ready",
          left: stance.x,
          top: stance.y,
          height,
        });
        expect(at(1).offset).toBeCloseTo(0);
      }
    }
  },
);
