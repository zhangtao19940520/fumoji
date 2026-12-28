import { expect, it } from "vitest";
import { audioSettings, gain } from "../src/render/audio/settings";

it("分开保存两路音量和静音，重启后取消静音还原音量", () => {
  let saved: string | null = null;
  const storage = () => ({
    getItem: () => saved,
    setItem: (_: string, value: string) => {
      saved = value;
    },
  });
  const { change } = audioSettings(storage).getState();
  change("music", { volume: 42 });
  change("effects", { volume: 17 });
  change("music", { muted: true });
  const store = audioSettings(storage);
  expect(gain(store.getState().music)).toBe(0);
  expect(gain(store.getState().effects)).toBe(0.17);
  store.getState().change("effects", { muted: true });
  store.getState().change("music", { muted: false });
  const { music, effects } = audioSettings(storage).getState();
  expect(gain(music)).toBe(0.42);
  expect(effects).toEqual({ volume: 17, muted: true });
});

it("本机存储不可用时保留本次修改并提示", () => {
  const store = audioSettings(() => {
    throw Error("Unavailable");
  });
  expect(gain(store.getState().music)).toBe(1);
  store.getState().change("effects", { volume: 0 });
  expect(store.getState().failed).toBe(true);
  expect(gain(store.getState().effects)).toBe(0);
});

it("忽略损坏的音量，限制范围", () => {
  const store = audioSettings(() => ({
    getItem: () =>
      JSON.stringify({
        music: { volume: -5 },
        effects: { volume: "NaN", muted: "false" },
      }),
    setItem: () => {},
  }));
  expect(gain(store.getState().music)).toBe(0);
  expect(gain(store.getState().effects)).toBe(1);
});
