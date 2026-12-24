import type { useSession } from "../app/session";
import type { Facing, Point } from "../content/types";
import { pathTo } from "./pier";

export function walk(store: typeof useSession) {
  let nextAt = 0;
  let route: Facing[] = [],
    talk = false,
    auto = false;
  let destination: Point | undefined;
  const stop = () => {
    destination = undefined;
    route = [];
    talk = false;
  };
  const cancel = () => {
    if (!auto) stop();
  };
  window.addEventListener("keydown", stop);
  document.addEventListener("visibilitychange", stop);
  window.addEventListener("blur", stop);
  window.addEventListener("pointerdown", stop);

  function go(target: Point, npc: boolean) {
    const { view, map, scene } = store.getState();
    stop();
    if (!openCell(target)) return;
    route = pathTo(map, scene, view.position, target);
    if (route.length && !npc) destination = target;
    talk = !!npc;
    nextAt = 0;
  }
  function openCell(p: Point) {
    return p.x >= 1 && p.x <= 7 && p.y >= 1 && p.y <= 3;
  }
  function tick(now: number) {
    const { view, busy } = store.getState();
    if (
      view.panel.mode !== "explore" ||
      busy ||
      document.querySelector("dialog[open]")
    )
      stop();
    if (now >= nextAt && route.length) {
      const direction = route.shift()!;
      auto = true;
      const { dispatch } = store.getState();
      dispatch({ type: "move", direction });
      if (
        !route.length &&
        talk &&
        store.getState().view.panel.mode === "explore"
      )
        dispatch({ type: "interact" });
      if (!route.length) destination = undefined;
      auto = false;
      nextAt = now + 185;
      return true;
    }
    return false;
  }
  const unsubscribe = store.subscribe((a, b) => {
    if (a.view !== b.view) cancel();
  });
  return {
    cancel,
    destination: () => destination,
    go,
    tick,
    destroy() {
      unsubscribe();
      window.removeEventListener("keydown", stop);
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("blur", stop);
      window.removeEventListener("pointerdown", stop);
    },
  };
}
