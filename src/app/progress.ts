import type { StoragePort, SaveSlot, SaveRecord } from "../platform/save";
import { saveSlots } from "../platform/save";
import { snapshots } from "../platform/snapshot";
import type { GameState } from "../engine/state";
import type { ContentPack } from "../content/types";

export type Entry = {
  slot: SaveSlot;
  revision: number;
  summary?: SaveRecord["summary"];
  savedAt?: string;
  thumbnail?: string;
  error?: string;
};
export function problem(e: unknown) {
  if (e instanceof DOMException)
    return e.name === "QuotaExceededError"
      ? "本地空间不足"
      : "无法访问本机存档，请检查存储权限";
  return e instanceof Error ? e.message : "本地存储不可用";
}

export function progress(pack: ContentPack, storage: StoragePort) {
  const { capture, decode } = snapshots(pack);
  let tail = Promise.resolve();
  let autoRevision: number | undefined;
  function queue<T>(job: () => Promise<T>) {
    const result = tail.then(job);
    tail = result.then(
      () => {},
      () => {},
    );
    return result;
  }
  async function read(slot: SaveSlot) {
    const raw = await storage.read(slot);
    return raw === undefined ? undefined : decode(raw, slot);
  }
  return {
    list: () =>
      queue(async () => {
        const result: Entry[] = [];
        for (const slot of saveSlots) {
          try {
            const r = await read(slot);
            result.push({
              slot,
              revision: r?.revision ?? 0,
              summary: r?.summary,
              savedAt: r?.savedAt,
              thumbnail: r?.thumbnail,
            });
          } catch (e) {
            result.push({ slot, revision: 0, error: problem(e) });
          }
        }
        return result;
      }),
    load: (slot: SaveSlot, revision?: number) =>
      queue(async () => {
        const r = await read(slot);
        if (revision !== undefined && revision !== r?.revision)
          throw Error("存档已变更，请刷新列表后重试");
        if (slot === "auto") autoRevision = r?.revision ?? 0;
        return r?.world;
      }),
    save: (
      state: GameState,
      slot: 1 | 2 | 3,
      revision: number,
      thumbnail?: string,
    ) =>
      queue(async () => {
        const old = await read(slot);
        if ((old?.revision ?? 0) !== revision)
          throw Error("存档已变更，请刷新列表后重试");
        await storage.write({
          ...capture(state, slot, revision + 1),
          thumbnail,
        });
      }),
    auto: (state: GameState) =>
      queue(async () => {
        const old = await read("auto");
        if (autoRevision === undefined) {
          if (old) throw Error("请先在菜单中读取自动档");
          autoRevision = 0;
        }
        if ((old?.revision ?? 0) !== autoRevision)
          throw Error("其他标签页已更新自动档，请重新读取");
        await storage.write(capture(state, "auto", autoRevision + 1));
        return ++autoRevision;
      }),
  };
}
