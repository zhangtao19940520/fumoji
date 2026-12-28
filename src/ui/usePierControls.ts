import { useCallback, useEffect, useRef } from "react";
import type { Facing } from "../content/types";
import type { useSession } from "../app/session";

import { mountainWalkSpeed } from "../render/walk";

// Control the repeat rate ourselves, independent of OS keyboard settings.
// Release capture, a modal, a scene change or a blocked step ends the hold.
export function usePierControls(store: typeof useSession, enabled: boolean) {
  const held = useRef<{ id: string; timer: number } | null>(null);
  const release = useCallback((id?: string) => {
    if (!held.current || (id && held.current.id !== id)) return;
    window.clearTimeout(held.current.timer);
    held.current = null;
  }, []);
  const press = useCallback(
    (id: string, direction: Facing) => {
      release();
      function step() {
        const { busy, view, scene, dispatch } = store.getState();
        if (
          busy ||
          view.panel.mode !== "explore" ||
          document.querySelector("dialog[open]")
        )
          return release();
        const before = view.position;
        dispatch({ type: "move", direction });
        const after = store.getState().view;
        if (
          after.panel.mode !== "explore" ||
          store.getState().scene.sceneId !== scene.sceneId ||
          (after.position.x === before.x && after.position.y === before.y)
        )
          return release();
        const delay = store.getState().mountain ? 105 / mountainWalkSpeed : 185;
        held.current = { id, timer: window.setTimeout(step, delay) };
      }
      step();
    },
    [store, release],
  );
  useEffect(() => {
    if (!enabled) return;
    const stop = () => release();
    const up = (e: KeyboardEvent) => release(e.key);
    const cancel = store.subscribe((a, b) => {
      if (
        a.busy ||
        a.scene.sceneId !== b.scene.sceneId ||
        a.view.panel.mode !== "explore"
      )
        release();
    });
    window.addEventListener("keyup", up);
    window.addEventListener("blur", stop);
    window.addEventListener("pointerdown", stop, true);
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      cancel();
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", stop);
      window.removeEventListener("pointerdown", stop, true);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [store, enabled, release]);
  return { press, release };
}
