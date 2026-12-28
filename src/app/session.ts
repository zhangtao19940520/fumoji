import { pickupAction } from "../content/chapterExtras";
import { facingTarget } from "../engine/explore";
import { interpret } from "../engine/events";
import { validate } from "../content/validate";
import { createContext, useContext } from "react";
import { indexedSaves, type SaveSlot } from "../platform/save";
import { problem, progress } from "./progress";
import { create } from "zustand";
import { chapter, objective } from "../content/chapter";
import data from "../../content/demo.json";
import type { ContentPack } from "../content/types";
import { createGame, type Command, type Replay } from "../engine/game";

export function createSession(
  pack: ContentPack,
  storage = indexedSaves(),
  preview = false,
  previewEvent?: string,
) {
  const mountain = pack === chapter;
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
    gain?: { key: number; id: string; label: string; money?: number },
  ) {
    const { world } = state;
    const { view, map, scene } = game.project(state);
    const facingObject = facingTarget(scene, view.position, view.facing);
    const action =
      (mountain && facingObject && pickupAction(facingObject)) || "交谈";
    const blocker =
      blocked && view.panel.mode === "explore" && facingObject?.solid
        ? facingObject.id
        : undefined;
    const hint = preview
      ? "场景试玩 · " + scene.name
      : mountain
        ? objective(scene.sceneId, world.flags, world.position)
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
      mountain,
      gain,
      flags: world.flags,
      view,
      map,
      scene,
      action,
      message:
        mountain && blocked && action === "调查"
          ? "此处有异 · 按空格调查"
          : blocker
            ? mountain
              ? action + " · " + blocker
              : "可与面前的人交谈"
            : message,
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
    onSceneFrame: (canvas: HTMLCanvasElement) => void;
    warning: string;
    busy: boolean;
    list: typeof files.list;
    boot: () => Promise<void>;
    load: (slot: SaveSlot, revision: number) => Promise<void>;
    save: (slot: 1 | 2 | 3, revision: number) => Promise<void>;
    clearGain: () => void;
    restart: () => void;
  };
  return create<
    Controls & ReturnType<typeof project> & { dispatch: (cmd: Command) => void }
  >((set, get) => {
    let pending: ((canvas?: HTMLCanvasElement) => void) | undefined;
    let updating = Promise.resolve();
    function nextFrame() {
      pending?.();
      const requested = state;
      return new Promise<string | undefined>((resolve) => {
        const finish = (canvas?: HTMLCanvasElement) => {
          clearTimeout(timeout);
          pending = undefined;
          if (!canvas || requested !== state) return resolve(undefined);
          try {
            const small = document.createElement("canvas");
            small.width = 320;
            small.height = Math.round((320 * canvas.height) / canvas.width);
            const ctx = small.getContext("2d");
            if (!ctx) return resolve(undefined);
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(canvas, 0, 0, small.width, small.height);
            resolve(small.toDataURL("image/jpeg", 0.85));
          } catch {
            resolve(undefined);
          }
        };
        const timeout = setTimeout(finish, 2000);
        pending = finish;
      });
    }
    function updateAutoImage(saved: Promise<number>) {
      // Write gameplay immediately. Only read pixels once movement settles.
      if (mountain && storage.attachAutoThumbnail) {
        updating = Promise.all([saved, nextFrame()])
          .then(async ([revision, image]) => {
            if (image) await storage.attachAutoThumbnail?.(revision, image);
          })
          .catch(() => {}); // A failed preview must not invalidate a save.
      }
    }
    function autosave() {
      if (!started || !get().view.canSave) return;
      const saved = files.auto(state);
      updateAutoImage(saved);
      saved.then(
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
            project(
              mountain
                ? ""
                : slot === "auto"
                  ? "已继续上次进度"
                  : "已读取存档 " + slot,
            ),
          );
          if (slot === "auto") {
            set({ warning: "" });
            if (revision !== undefined)
              updateAutoImage(Promise.resolve(revision));
          } else autosave();
        }
      } finally {
        set({ busy: false });
      }
    }
    return {
      busy: false,
      warning: "",
      onSceneFrame: (canvas) => pending?.(canvas),
      list: async () => {
        await updating;
        return files.list();
      },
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
          await files.save(
            state,
            slot,
            revision,
            mountain && typeof document !== "undefined"
              ? await nextFrame()
              : undefined,
          );
        } finally {
          set({ busy: false });
        }
      },
      clearGain: () => set({ gain: undefined }),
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
        let gain =
          state.flow.mode === result.state.flow.mode ? get().gain : undefined;
        const { world, sequence: key } = result.state;
        const money = world.money - state.world.money;
        if (
          mountain &&
          (cmd.type === "interact" ||
            cmd.type === "advance" ||
            cmd.type === "choose" ||
            (cmd.type === "trade" && cmd.side === "buy"))
        ) {
          const item = pack.items.find(
            ({ itemId }) =>
              (world.bag[itemId] ?? 0) > (state.world.bag[itemId] ?? 0),
          );
          if (item) {
            const id = item.itemId;
            const count = world.bag[id] - (state.world.bag[id] ?? 0);
            gain = { key, id, label: item.name + " ×" + count };
          }
        }
        if (mountain && money > 0) {
          gain =
            gain?.key === key
              ? { ...gain, money }
              : { key, id: "money", label: "铜钱 +" + money };
        }
        pending?.();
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
            gain,
          ),
        );
        autosave();
      },
    };
  });
}
export const useSession =
  new URLSearchParams(globalThis.location?.search).get("pack") === "demo"
    ? createSession(data as unknown as ContentPack)
    : createSession(chapter, indexedSaves("fumoji-pc"));

export const SessionContext = createContext(useSession);
export function useGame() {
  const store = useContext(SessionContext);
  return store();
}
