import { expect, it } from "vitest";
import { soundTrack } from "../src/render/audio/battle";
import { impact } from "../src/render/depth/replay";

const hit = {
  actor: "a",
  label: "攻击",
  mp: 0,
  action: "basic",
  changes: [
    { target: "b", delta: -10 },
    { target: "c", delta: -20 },
  ],
};
it("群体命中与扣血同帧，重复帧不叠音，同一角色再次行动会重新发声", () => {
  const cues: string[] = [];
  const next = { ...hit };
  const track = soundTrack({ beats: [hit, next], outcome: "win" }, (c) =>
    cues.push(c),
  );
  track.tick(hit, 0);
  track.tick(hit, impact - 0.01);
  expect(cues).toEqual(["slash"]);
  track.tick(hit, impact);
  track.tick(hit, 0.9);
  expect(cues).toEqual(["slash", "hit"]);
  track.tick(next, 0.6);
  track.tick(undefined, 0);
  track.tick(undefined, 1);
  expect(cues).toEqual(["slash", "hit", "slash", "hit", "win"]);
});
it("撤退没有动画也播放音效，减少动态效果时不叠放整轮音效", () => {
  const cues: string[] = [];
  soundTrack({ beats: [], outcome: "flee" }, (c) => cues.push(c)).instant();
  soundTrack({ beats: [{ ...hit, action: "skill:mrs-1-44" }, hit] }, (c) =>
    cues.push(c),
  ).instant();
  expect(cues).toEqual(["flee", "swarm"]);
});
it("防御和毒发不会额外播放剑击，恢复道具在生效时播放回复声", () => {
  const cues: string[] = [];
  const beats = [
    { ...hit, action: "guard", changes: [] },
    { ...hit, action: "poison" },
    { ...hit, action: "item:tea", changes: [{ target: "a", delta: 5 }] },
  ];
  const track = soundTrack({ beats }, (c) => cues.push(c));
  for (const beat of beats) track.tick(beat, 0.55);
  expect(cues).toEqual(["guard", "poison", "item", "restore"]);
});

it("雷咒合击只播放一次施法和雷击音，后续队员只播放扣血命中音", () => {
  const cues: string[] = [];
  const participants = ["a", "d", "e"];
  const opening = {
    ...hit,
    action: "skill:mrs-1-26",
    coop: { participants, opening: true },
  };
  const followUp = {
    ...opening,
    actor: "d",
    coop: { participants, opening: false },
  };
  const noDamage = {
    ...followUp,
    actor: "e",
    changes: [{ target: "b", delta: 0 }],
  };
  const beats = [opening, followUp, noDamage];
  const track = soundTrack({ beats }, (cue) => cues.push(cue));
  for (const beat of beats) {
    track.tick(beat, 0);
    track.tick(beat, impact);
  }
  expect(cues).toEqual(["cast", "thunder", "hit"]);
});

it("飞剑只触发一次破空和重击，命中停顿期间不叠音", () => {
  const cues: string[] = [];
  const sword = {
    ...hit,
    action: "item:铁剑",
    thrownWeapon: "铁剑",
    changes: hit.changes.slice(0, 1),
  };
  const track = soundTrack({ beats: [sword] }, (cue) => cues.push(cue));
  track.tick(sword, 0);
  track.tick(sword, impact - 0.01);
  expect(cues).toEqual(["throw"]);
  track.tick(sword, impact);
  track.tick(sword, impact + 0.05);
  expect(cues).toEqual(["throw", "pierce"]);
});

it("柳清风普攻出剑和命中分开发声", () => {
  const cues: string[] = [];
  const sword = {
    ...hit,
    actor: "party:qing",
    changes: hit.changes.slice(0, 1),
  };
  const track = soundTrack({ beats: [sword] }, (cue) => cues.push(cue));
  track.tick(sword, 0);
  track.tick(sword, impact);
  expect(cues).toEqual(["thrust", "hit"]);
});

it.each(["blade", "铁剑", "钨龙剑"])(
  "普攻和精简动画均带出装备 %s，投掷优先取背包兵器",
  (weapon) => {
    const attack = { ...hit, actor: "party:qing", weapon };
    const thrown = { ...attack, action: "item:铁剑", thrownWeapon: "铁剑" };
    const cues: string[] = [];
    const track = soundTrack({ beats: [attack, thrown] }, (cue, item) =>
      cues.push(cue + "/" + item),
    );
    track.tick(attack, impact);
    track.tick(thrown, impact);
    track.instant();
    expect(cues).toEqual([
      "thrust/" + weapon,
      "hit/" + weapon,
      "throw/铁剑",
      "pierce/铁剑",
      "hit/" + weapon,
    ]);
  },
);

it.each([
  ["六毒蚀脏粉", "poison"],
  ["七步蛇毒", "poison"],
  ["梅花镖", "pierce"],
  ["召雷符", "magic"],
])("%s 投掷只响一次落点音效，不播放治疗音", (item, cue) => {
  const beat = {
    ...hit,
    action: "item:" + item,
    thrownItem: item,
    changes: hit.changes.map((c) => ({ ...c, delta: 0 })),
  };
  const cues: string[] = [];
  const track = soundTrack({ beats: [beat] }, (c) => cues.push(c));
  track.tick(beat, 0);
  track.tick(beat, impact);
  track.tick(beat, impact + 0.05);
  expect(cues).toEqual(["throw", cue]);
});
