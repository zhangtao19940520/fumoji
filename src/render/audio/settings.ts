import { create } from "zustand";

type Channel = "music" | "effects";
type Level = { volume: number; muted: boolean };
type Settings = Record<Channel, Level>;
const key = "fumoji.audio.v1";

export function gain(level: Level) {
  return level.muted ? 0 : level.volume / 100;
}

function level(value?: Partial<Level>): Level {
  const v = value?.volume;
  return {
    volume:
      typeof v === "number" && Number.isFinite(v)
        ? Math.max(0, Math.min(100, Math.round(v)))
        : 100,
    muted: value?.muted === true,
  };
}

export function audioSettings(
  storage: () => Pick<Storage, "getItem" | "setItem">,
) {
  let saved: Partial<Settings> | null = null;
  try {
    saved = JSON.parse(storage().getItem(key) ?? "null");
  } catch {
    // Unavailable or invalid preferences should never block startup.
  }
  return create<
    Settings & {
      failed: boolean;
      change: (channel: Channel, patch: Partial<Level>) => void;
    }
  >((set, get) => ({
    music: level(saved?.music),
    effects: level(saved?.effects),
    failed: false,
    change(channel, patch) {
      const { music, effects } = get();
      const next = { music, effects };
      next[channel] = level({ ...next[channel], ...patch });
      let failed = false;
      try {
        storage().setItem(key, JSON.stringify(next));
      } catch {
        failed = true;
      }
      set({ ...next, failed });
    },
  }));
}

export const useAudioSettings = audioSettings(() => localStorage);
