import { useCallback, useEffect, useRef } from "react";
import type { Facing } from "../content/types";
import type { useSession } from "../app/session";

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
      function step(delay: number) {
        const { busy, view, scene, dispatch } = store.getState();
        if (
          busy ||
          view.panel.mode !== "explore" ||
          scene.sceneId !== "demo.harbor" ||
          document.querySelector("dialog[open]")
        )
          return release();
        const before = view.position;
        dispatch({ type: "move", direction });
        const after = store.getState().view;
        if (
          after.panel.mode !== "explore" ||
          store.getState().scene !== scene ||
          (after.position.x === before.x && after.position.y === before.y)
        )
          return release();
        held.current = { id, timer: window.setTimeout(() => step(185), delay) };
      }
      step(300);
    },
    [store, release],
  );
  useEffect(() => {
    if (!enabled) return;
    const stop = () => release();
    const up = (e: KeyboardEvent) => release(e.key);
    const cancel = store.subscribe((a, b) => {
      if (a.busy || a.scene !== b.scene || a.view.panel.mode !== "explore")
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
