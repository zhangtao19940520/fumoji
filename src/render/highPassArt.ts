const frames = import.meta.glob<string>(
  "../../docs/原版资料/图集/monster-art/acp-3-{13,20,21,22,23,42}/frame-0[12].png",
  { eager: true, import: "default", query: "?url" },
);
const sprites = new Map([
  ["怪妖坛子", "42"],
  ["蝴蝶仙子", "20"],
  ["怨妇幻妖2", "21"],
  ["怨妇幻妖3", "22"],
  ["怨妇幻妖4", "23"],
  ["怨妇幻妖7", "13"],
]);

export function highPassFrame(name: string, attacking: boolean) {
  const sprite = sprites.get(name);
  if (!sprite) return undefined;
  const folder = "../../docs/原版资料/图集/monster-art/acp-3-" + sprite;
  return (
    (attacking && frames[folder + "/frame-02.png"]) ||
    frames[folder + "/frame-01.png"]
  );
}
