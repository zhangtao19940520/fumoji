import { useState, useRef, useContext, useEffect } from "react";
import { SessionContext } from "../app/session";
import { Application, Graphics } from "pixi.js";
import { tower } from "../render/tower";
import { isPier, isTower, height } from "../render/pier";
import { night, loadNight } from "../render/night";
import { draw } from "../render/harbor";
export default function Stage() {
  const store = useContext(SessionContext);
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const app = new Application();
    let closed = false,
      dispose = () => {};
    app
      .init({ width: 216, height: 120, autoStart: false, preference: "webgl" })
      .then(() => {
        if (closed) {
          app.destroy(true);
          return;
        }
        const element = host.current!;
        element.append(app.canvas);
        const g = app.stage.addChild(new Graphics());
        let pier: ReturnType<typeof night> | undefined,
          assets: Awaited<ReturnType<typeof loadNight>> | undefined;
        let active = "",
          frame = 0,
          failed = false;
        function loop(now: number) {
          if (!pier || closed) return;
          frame = requestAnimationFrame(loop);
          if (document.hidden || document.querySelector("dialog[open]")) {
            pier.cancel();
            return;
          }
          pier.draw(now);
        }
        const paint = () => {
          const { scene, map, view } = store.getState();
          const duel = view.panel.mode === "battle";
          const mode = failed
            ? ""
            : isTower(map, scene)
              ? "tower"
              : isPier(map) && !duel
                ? "pier"
                : "";
          if (mode !== active) {
            cancelAnimationFrame(frame);
            pier?.destroy();
            pier = undefined;
            active = mode;
          }
          if (mode) {
            if (!assets) return;
            const w = Math.round(
              (height * element.clientWidth) /
                Math.max(1, element.clientHeight),
            );
            if (app.screen.width !== w) app.renderer.resize(w, height);
            if (!pier) {
              g.visible = false;
              pier = (mode === "tower" ? tower : night)(app, store, assets);
              loop(performance.now());
            }
            return;
          }
          g.visible = true;
          if (app.screen.height !== 120) app.renderer.resize(216, 120);
          const scale = duel ? 1.55 : 1;
          g.scale.set(scale);
          g.position.set(108 * (1 - scale), 60 * (1 - scale) + (duel ? 16 : 0));
          draw(g, map, scene, view.position, duel);
          app.render();
        };
        const unsubscribe = store.subscribe((a, b) => {
          if (a.view !== b.view) {
            pier?.cancel();
            paint();
          }
        });
        const observer = new ResizeObserver(paint);
        observer.observe(element);
        dispose = () => {
          unsubscribe();
          observer.disconnect();
          cancelAnimationFrame(frame);
          pier?.destroy();
        };
        paint();
        loadNight()
          .then((result) => {
            if (!closed) {
              assets = result;
              paint();
            }
          })
          .catch(() => {
            if (!closed) {
              failed = true;
              paint();
            }
          });
      })
      .catch(() => {
        if (!closed) setError(true);
      });
    return () => {
      closed = true;
      dispose();
      if (app.renderer) app.destroy(true, { children: true });
    };
  }, [store]);
  return (
    <div className="stage" ref={host} aria-label="游戏画面">
      {error && (
        <button onClick={() => location.reload()}>
          画布加载失败，点击重试
        </button>
      )}
    </div>
  );
}
