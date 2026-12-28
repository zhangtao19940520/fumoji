import type { Versions } from "../content/types";
import type { World } from "../engine/state";
export type SaveRecord = Versions & {
  saveVersion: number;
  slot: 1 | 2 | 3 | "auto";
  revision: number;
  savedAt: string;
  thumbnail?: string;
  summary: { sceneName: string; leaderName: string; level: number };
  world: World;
};

export type SaveSlot = SaveRecord["slot"];
export const saveSlots = ["auto", 1, 2, 3] as const;
export interface StoragePort {
  attachAutoThumbnail?(revision: number, image: string): Promise<void>;
  read(slot: SaveSlot): Promise<unknown>;
  write(record: SaveRecord): Promise<void>;
}
export function indexedSaves(name = "fumoji-h5"): StoragePort {
  let db: IDBDatabase | undefined;
  function connect() {
    return new Promise<IDBDatabase>((resolve, reject) => {
      if (db) return resolve(db);
      const open = indexedDB.open(name, 1);
      open.onupgradeneeded = () =>
        open.result.createObjectStore("slots", { keyPath: "slot" });
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(Error("请关闭其他游戏标签页后重试"));
      open.onsuccess = () => {
        const connection = open.result;
        db = connection;
        connection.onversionchange = () => {
          connection.close();
          db = undefined;
        };
        connection.onclose = () => {
          db = undefined;
        };
        resolve(connection);
      };
    });
  }
  async function transact(
    slot: SaveSlot,
    record?: SaveRecord,
    image?: { revision: number; url: string },
  ) {
    const connection = await connect();
    return new Promise<unknown>((resolve, reject) => {
      const tx = connection.transaction(
        "slots",
        record || image ? "readwrite" : "readonly",
      );
      const store = tx.objectStore("slots");
      const req = store.get(slot);
      let conflict = false;
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () =>
        reject(conflict ? Error("存档已变更，请刷新列表后重试") : tx.error);
      req.onsuccess = () => {
        // Never let a delayed frame overwrite newer progress or advance the slot revision.
        if (image) {
          if (req.result?.revision === image.revision && !req.result.thumbnail)
            store.put({ ...req.result, thumbnail: image.url });
          return;
        }
        if (!record) return;
        const current = req.result;
        if (
          (current === undefined ? 0 : current?.revision) !==
          record.revision - 1
        ) {
          conflict = true;
          tx.abort();
          return;
        }
        store.put(record);
      };
    });
  }
  return {
    async attachAutoThumbnail(revision, url) {
      await transact("auto", undefined, { revision, url });
    },
    read: (slot) => transact(slot),
    async write(record) {
      await transact(record.slot, record);
    },
  };
}
