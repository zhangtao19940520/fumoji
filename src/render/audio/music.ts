import { chapter, inVillageChapter } from "../../content/chapter";
import { platforms } from "../../content/descent";
import { gain, useAudioSettings } from "./settings";
import { useEffect } from "react";
import type { GameView } from "../../engine/state";

export const landscapes: Record<string, string> = {
  ...Object.fromEntries(
    chapter.scenes
      .filter((s) => inVillageChapter(s.sceneId))
      .map((s) => [
        s.sceneId,
        s.mapId.startsWith("2-")
          ? "home"
          : s.sceneId === "miasma"
            ? "grave"
            : platforms[s.sceneId]
              ? "pass"
              : "trail",
      ]),
  ),
  garden: "garden",
  court: "court",
  hall: "court",
  shop: "home",
  alchemy: "home",
  master: "home",
  west: "home",
  senior: "home",
  east: "home",
  home: "home",
  kitchen: "home",
  trail: "trail",
  grave: "grave",
  bridge: "bridge",
  ridge: "ridge",
  mouth: "ridge",
  vault: "vault",
  pass: "pass",
  outskirts: "trail",
  wangyou: "court",
  murong: "home",
  ...Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => ["lamp" + (i + 1), "lamp"]),
  ),
};

export function chapterMusic(scene: string, panel: GameView["panel"]) {
  if (panel.mode === "battle" && !panel.encounter)
    return panel.battleId === "guardian" ? "guardian" : "battle";
  return landscapes[scene];
}

// Keep only the current and fading players. Resume exploration after interruptions.
const positions = new Map<string, number>();
export function useMusic(track?: string) {
  useEffect(() => {
    if (!track || typeof Audio === "undefined") return;
    const player = new Audio(
      import.meta.env.BASE_URL + "music/" + track + ".ogg",
    );
    player.loop = true;
    player.volume = 0;
    player.currentTime = positions.get(track) ?? 0;
    let frame = 0,
      envelope = 0;
    function applyVolume() {
      player.volume = envelope * gain(useAudioSettings.getState().music);
    }
    const unsubscribe = useAudioSettings.subscribe(applyVolume);
    function fade(to: number, ms: number) {
      cancelAnimationFrame(frame);
      const start = performance.now(),
        from = envelope;
      function tick() {
        const t = Math.min(1, (performance.now() - start) / ms);
        envelope = from + (to - from) * t;
        applyVolume();
        if (t < 1) frame = requestAnimationFrame(tick);
        else if (!to) {
          player.pause();
          unsubscribe();
        }
      }
      tick();
    }
    const start = () => {
      if (!document.hidden && player.paused) void player.play().catch(() => {});
    };
    function visibility() {
      if (document.hidden) player.pause();
      else start();
    }
    player.onplaying = () => fade(0.32, 850);
    // Browsers may defer the title until the first trusted gesture.
    window.addEventListener("pointerdown", start, true);
    window.addEventListener("keydown", start, true);
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      player.onplaying = null;
      window.removeEventListener("pointerdown", start, true);
      window.removeEventListener("keydown", start, true);
      document.removeEventListener("visibilitychange", visibility);
      if (!["battle", "guardian", "title"].includes(track))
        positions.set(track, player.currentTime);
      if (player.paused || !player.volume) {
        cancelAnimationFrame(frame);
        player.pause();
        unsubscribe();
      } else fade(0, 600);
    };
  }, [track]);
}
