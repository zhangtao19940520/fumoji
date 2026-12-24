import { offsets } from "../engine/explore";
import { interpret } from "../engine/events";
import { validate } from "../content/validate";
import { createContext, useContext } from "react";
import { indexedSaves, type SaveSlot } from "../platform/save";
import { problem, progress } from "./progress";
import { create } from "zustand";
import data from "../../content/demo.json";
import type { ContentPack } from "../content/types";
import { createGame, type Command, type Replay } from "../engine/game";

export function createSession(
  pack: ContentPack,
  storage = indexedSaves(),
  preview = false,
  previewEvent?: string,
) {
  const files = progress(pack, storage);
  let started = false;
  const game = createGame(pack);
  let state = game.start();
  let initialMessage = "";
  if (preview && previewEvent !== undefined) {
    const catalog = validate(pack);
    const event = catalog.events.get(previewEvent)!;
    initialMessage = interpret(state, event, event.start, catalog);
  }
  function project(
    message = "",
    battleAction = "",
    blocked = false,
    replay?: Replay,
  ) {
    const { world } = state;
    const { view, map, scene } = game.project(state);
    const [dx, dy] = offsets[view.facing];
    const blocker =
      blocked && view.panel.mode === "explore"
        ? scene.objects.find(
            (o) =>
              o.solid &&
              o.x === view.position.x + dx &&
              o.y === view.position.y + dy,
          )?.id
        : undefined;
    const hint = preview
      ? "场景试玩 · " + scene.name
      : world.flags.includes("demo.returned")
        ? "委托完成 · 已获得潮音贝"
        : scene.sceneId === "demo.beacon"
          ? world.flags.includes("demo.lit")
            ? "向左返回潮港"
            : "向右挑战木偶 · 开战前自动补满"
          : world.flags.includes("demo.lit")
            ? "向左走，找守塔人报平安"
            : world.flags.includes("demo.pass")
              ? "绕过守塔人，从右侧前往灯塔"
              : "左侧是商人，右侧是守塔人";
    return {
      view,
      map,
      scene,
      message: blocker ? "可与面前的人交谈" : message,
      blocker,
      hint,
      battleAction,
      replay,
      blocked,
      lit: world.flags.includes("demo.lit"),
      defeated: world.flags.includes("demo.done"),
    };
  }
  type Controls = {
    warning: string;
    busy: boolean;
    list: typeof files.list;
    boot: () => Promise<void>;
    load: (slot: SaveSlot, revision: number) => Promise<void>;
    save: (slot: 1 | 2 | 3, revision: number) => Promise<void>;
    restart: () => void;
  };
  return create<
    Controls & ReturnType<typeof project> & { dispatch: (cmd: Command) => void }
  >((set, get) => {
    function autosave() {
      if (!started || !get().view.canSave) return;
      files.auto(state).then(
        () => set({ warning: "" }),
        (e) => set({ warning: "自动存档失败 · " + problem(e) }),
      );
    }
    function safe() {
      if (get().busy || state.flow.mode !== "explore")
        throw Error("当前操作尚未完成");
    }
    async function restore(slot: SaveSlot, revision?: number) {
      safe();
      set({ busy: true });
      try {
        const world = await files.load(slot, revision);
        if (world) {
          const next = {
            flow: { mode: "explore" as const },
            world,
            sequence: state.sequence + 1,
          };
          game.project(next);
          state = next;
          set(
            project(slot === "auto" ? "已继续上次进度" : "已读取存档 " + slot),
          );
          if (slot === "auto") set({ warning: "" });
          else autosave();
        }
      } finally {
        set({ busy: false });
      }
    }
    return {
      busy: false,
      warning: "",
      list: files.list,
      async boot() {
        if (started) return;
        started = true;
        if (previewEvent !== undefined) return;
        try {
          await restore("auto");
        } catch (e) {
          set({ warning: "自动档未读取 · " + problem(e) });
        }
      },
      load: restore,
      async save(slot, revision) {
        safe();
        set({ busy: true });
        try {
          await files.save(state, slot, revision);
        } finally {
          set({ busy: false });
        }
      },
      restart() {
        safe();
        state = { ...game.start(), sequence: state.sequence + 1 };
        set(project());
        autosave();
      },
      ...project(initialMessage),
      dispatch: (cmd) => {
        if (get().busy) return;
        const result = game.step(state, cmd);
        if (!result.ok) {
          set({ message: result.reason });
          return;
        }
        state = result.state;
        set(
          project(
            result.message,
            cmd.type === "battleAction" ? cmd.actionId : "",
            cmd.type === "move" &&
              !!result.message &&
              get().scene.sceneId === state.world.sceneId &&
              get().view.position.x === state.world.position.x &&
              get().view.position.y === state.world.position.y,
            result.replay,
          ),
        );
        autosave();
      },
    };
  });
}
export const useSession = createSession(data as unknown as ContentPack);

export const SessionContext = createContext(useSession);
export function useGame() {
  const store = useContext(SessionContext);
  return store();
}
