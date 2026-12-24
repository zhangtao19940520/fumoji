import { expect, it } from "vitest";
import raw from "../content/demo.json";
import { createGame } from "../src/engine/game";
import { createSession } from "../src/app/session";
import type { ContentPack, Facing } from "../src/content/types";

const pack = raw as unknown as ContentPack;
const game = createGame(pack);
const talk = { type: "interact" } as const;
function run() {
  const store = createSession(pack);
  const read = () => store.getState();
  const { dispatch } = read();
  function reply(optionId?: string) {
    const panel = read().view.panel;
    if (panel.mode !== "dialogue") throw Error("not waiting");
    const promptId = panel.promptId;
    if (optionId) dispatch({ type: "choose", promptId, optionId });
    else dispatch({ type: "advance", promptId });
  }
  function walk(...steps: Facing[]) {
    for (const direction of steps) dispatch({ type: "move", direction });
  }
  return { read, reply, walk, dispatch };
}
const path: Facing[] = [
  "up",
  "right",
  "right",
  "right",
  "right",
  "down",
  "right",
];
it("locks movement and rejects outdated or invalid responses", () => {
  const first = game.step(game.start(), talk);
  if (!first.ok) throw Error(first.reason);
  const state = first.state;
  expect(game.project(state).view.canSave).toBe(false);
  expect(game.step(state, { type: "move", direction: "up" }).ok).toBe(false);
  const advance = { type: "advance", promptId: "1" } as const;
  const result = game.step(state, advance);
  if (!result.ok) throw Error(result.reason);
  expect(game.step(result.state, advance).ok).toBe(false);
  expect(
    game.step(result.state, {
      type: "choose",
      promptId: "2",
      optionId: "other",
    }).ok,
  ).toBe(false);
  expect(state.sequence).toBe(1);
  expect(state.world.flags).toEqual([]);
});
it("declining leaves the exit locked", () => {
  const { dispatch, reply, read, walk } = run();
  dispatch(talk);
  reply();
  reply("decline");
  reply();
  walk(...path);
  expect(read().view.position).toEqual({ x: 6, y: 3 });
  expect(read().message).toContain("尚未开放");
});
it("checks facing, transfers, lights once and returns for one reward", () => {
  const { dispatch, reply, read, walk } = run();
  walk("down");
  dispatch(talk);
  expect(read().view.panel.mode).toBe("explore");
  walk("right");
  dispatch(talk);
  reply();
  reply("accept");
  reply();
  walk(...path);
  expect(read().view.sceneName).toBe("灯塔");
  walk("right");
  for (const actionId of ["skill:demo.wave", "basic", "basic"]) {
    const panel = read().view.panel;
    if (panel.mode !== "battle") throw Error("expected battle");
    dispatch({
      type: "battleAction",
      turnId: panel.turnId,
      actionId,
      targets: ["enemy:0"],
    });
  }
  expect(read().message).toContain("胜利");
  reply();
  reply();
  walk("left", "right");
  expect(read().view.panel.mode).toBe("explore");
  walk("left", "left", "left", "left");
  expect(read().view.position).toEqual({ x: 4, y: 3 });
  dispatch(talk);
  expect(read().view.panel).toMatchObject({
    text: expect.stringContaining("潮音贝"),
  });
  reply();
  dispatch(talk);
  expect(read().view.panel).toMatchObject({
    text: expect.stringContaining("唱歌"),
  });
  reply();
  expect(read().view.canSave).toBe(true);
});
it("discards all writes on interpreter overflow", () => {
  const data = structuredClone(pack);
  data.events[0].start = "grant";
  data.events[0].nodes.grant = {
    op: "flag",
    key: "demo.pass",
    value: true,
    next: "grant",
  };
  const engine = createGame(data);
  const before = engine.start();
  expect(engine.step(before, talk)).toMatchObject({
    ok: false,
    reason: expect.stringContaining("超限"),
  });
  expect(before).toEqual(engine.start());
});
it("branches on variables, handles inventory overflow and transfers atomically", () => {
  const data = structuredClone(pack);
  data.variables["demo.count"] = 0;
  data.events[0].nodes = {
    status: { op: "add", key: "demo.count", delta: 1, next: "check" },
    check: {
      op: "branch",
      test: { variable: "demo.count", atLeast: 1 },
      yes: "give",
      no: "end",
    },
    give: {
      op: "item",
      itemId: "demo.shell",
      delta: 1,
      next: "give",
      failed: "jump",
    },
    jump: {
      op: "transfer",
      sceneId: "demo.beacon",
      spawn: "gate",
      next: "end",
    },
    end: { op: "end" },
  };
  const engine = createGame(data);
  const before = engine.start();
  const result = engine.step(before, talk);
  expect(result).toMatchObject({
    ok: true,
    state: {
      world: {
        bag: { "demo.shell": 1 },
        sceneId: "demo.beacon",
        variables: { "demo.count": 1 },
      },
    },
  });
  expect(before).toEqual(engine.start());
});
