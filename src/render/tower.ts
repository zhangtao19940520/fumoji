import {
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Text,
  Texture,
  type Application,
} from "pixi.js";
import type { useSession } from "../app/session";
import { height, width, towerCell } from "./pier";

export function tower(
  app: Application,
  store: typeof useSession,
  assets: Texture[],
) {
  const [, alan, , hall, guardian, lampArt] = assets;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = app.stage.addChild(new Container());
  const bg = stage.addChild(new Sprite(hall));
  bg.anchor.set(0.5, 0.75);
  const floor = stage.addChild(new Graphics());
  const lamp = stage.addChild(new Sprite(lampArt));
  lamp.anchor.set(0.5, 1);
  const heroFrame = new Texture({
    source: alan.source,
    frame: new Rectangle(0, 0, 414, 394),
  });
  const hero = stage.addChild(new Sprite(heroFrame)),
    enemy = stage.addChild(new Sprite(guardian));
  hero.anchor.set(0.63, 1);
  enemy.anchor.set(0.44, 1);
  const fx = stage.addChild(new Graphics());
  function label(text: string, size = 36) {
    const t = stage.addChild(
      new Text({
        text,
        style: {
          fontFamily: "system-ui",
          fontSize: size,
          fontWeight: "bold",
          fill: 0xffe2a6,
          stroke: { color: 0x0b1630, width: 7 },
        },
      }),
    );
    t.anchor.set(0.5);
    return t;
  }
  const back = label("‹ 潮港"),
    challenge = label("挑战 ›"),
    hits = [label("", 56), label("", 56)];
  let target = 0,
    next = 0,
    last = -1000,
    zoom = 0,
    turn = "",
    strike = -1000,
    previous: number[] = [];
  function cancel() {
    target = 0;
  }
  function click(e: MouseEvent) {
    const rect = app.canvas.getBoundingClientRect();
    const { view, busy } = store.getState();
    if (
      busy ||
      view.panel.mode !== "explore" ||
      e.clientY - rect.top < rect.height * 0.3
    )
      return;
    target = towerCell(e.clientX - rect.left, rect.width);
    next = 0;
  }
  app.canvas.addEventListener("click", click);
  window.addEventListener("keydown", cancel);
  document.addEventListener("visibilitychange", cancel);
  window.addEventListener("blur", cancel);
  window.addEventListener("pointerdown", cancel);
  function draw(now: number) {
    const { view, lit, defeated, busy, dispatch, battleAction } =
      store.getState();
    const battle = view.panel.mode === "battle" ? view.panel : null;
    if (
      busy ||
      view.panel.mode !== "explore" ||
      document.querySelector("dialog[open]")
    )
      cancel();
    if (target && now >= next) {
      const dest = target,
        dx = dest - view.position.x;
      cancel();
      if (dx) {
        dispatch({ type: "move", direction: dx < 0 ? "left" : "right" });
        if (
          Math.abs(dx) > 1 &&
          store.getState().view.position.x !== view.position.x
        )
          target = dest;
        next = now + 185;
        return;
      }
    }
    if (now - last < 32) return;
    const dt = Math.min(50, now - last);
    last = now;
    const still = reduced.matches,
      time = still ? 0 : now / 1000;
    zoom = still
      ? Number(!!battle)
      : Math.max(0, Math.min(1, zoom + ((battle ? 1 : -1) * dt) / 330));
    const w = app.screen.width,
      mid = w / 2,
      side = w * 0.265;
    bg.position.set(mid, height * 0.75);
    bg.scale.set(
      (width / hall.width) * (1 + zoom * 0.16),
      (height / hall.height) * (1 + zoom * 0.16),
    );
    floor.clear();
    fx.clear();
    const hp = battle?.units.map((u) => u.hp) ?? [];
    if ((battle?.turnId ?? "") !== turn) {
      turn = battle?.turnId ?? "";
      strike = now;
      hits.forEach((t, i) => {
        const diff = hp[i] - previous[i];
        t.text = diff ? (diff > 0 ? "+" : "") + diff : "";
        t.style.fill = diff > 0 ? 0x85ffd1 : 0xffdf90;
      });
      previous = hp;
    }
    const elapsed = now - strike;
    const pulse = (delay: number) =>
      still
        ? 0
        : Math.sin(Math.PI * Math.min(1, Math.max(0, (elapsed - delay) / 260)));
    const attack = hits[1].text ? pulse(0) : 0,
      counter = hits[0].text.startsWith("-") ? pulse(270) : 0;
    const hx =
      mid +
      side * (battle ? -1 : defeated && view.position.x === 3 ? 0.48 : 0) +
      attack * 92 -
      counter * 18;
    const ex = mid + side + attack * 22 - counter * 84;
    hero.position.set(hx, 740 + zoom * 42);
    enemy.position.set(ex, 710);
    enemy.visible = !defeated;
    const scale = Math.min(1, w / 1150);
    const h = (247 + zoom * 106) * scale;
    hero.scale.set(
      ((!battle && view.facing === "left" ? -1 : 1) * h) / 394,
      h / 394,
    );
    enemy.height = h * 1.09 + 4 * Math.sin(time * 3);
    enemy.scale.x = enemy.scale.y;
    for (const actor of [hero, enemy]) {
      if (!actor.visible) continue;
      floor
        .ellipse(actor.x, actor.y - 4, h * 0.4, h * 0.074)
        .fill({ color: 0x040c21, alpha: 0.72 });
    }
    back.visible = challenge.visible = view.panel.mode === "explore";
    back.position.set(mid - side, 714);
    challenge.text = lit ? "航灯已燃" : "挑战 ›";
    challenge.position.set(ex, 780);
    if (!battle) {
      floor
        .ellipse(hx, hero.y, h * 0.37, 17)
        .stroke({ color: 0x91ffe9, width: 3 });
      if (!defeated)
        floor
          .ellipse(ex, 710, h * 0.41, 19)
          .stroke({ color: 0xffbc73, width: 3 });
    }
    lamp.visible = lit;
    if (lit) {
      lamp.position.set(ex, 710);
      lamp.height = 278 * scale;
      lamp.scale.x = lamp.scale.y;
      floor
        .ellipse(ex, 708, 84 * scale, 16)
        .fill({ color: 0x040c21, alpha: 0.7 });
      for (let i = 1; i <= 14; i++)
        floor
          .circle(ex, 710 - lamp.height * 0.73, i * 19 * scale)
          .fill({ color: 0xff9621, alpha: 0.044 + 0.007 * Math.sin(time * 5) });
    }
    for (let i = 0; i < 36; i++) {
      const y = (i * 137 + time * 22) % 820;
      fx.circle(
        ((i * 257) % w) + 12 * Math.sin(time + i),
        860 - y,
        1 + (i % 3),
      ).fill({
        color: lit ? 0xffca6a : 0xafffff,
        alpha: 0.4 + 0.32 * Math.sin(time * 2 + i),
      });
    }
    if (!still && battleAction && elapsed < 550) {
      const t = elapsed / 550,
        alpha = Math.sin(t * Math.PI);
      if (battleAction === "skill:demo.wave") {
        const x = hx + (ex - hx) * Math.min(1, t * 1.65);
        for (let i = 0; i < 3; i++) {
          const k = x - 32 * i;
          fx.moveTo(k - 170, 704)
            .quadraticCurveTo(k + 118, 607, k + 68, 360)
            .quadraticCurveTo(k + 168, 592, k - 170, 704)
            .fill({
              color: [0xe0ffff, 0x47f3ff, 0x229ffc][i],
              alpha: alpha * 0.95,
            });
        }
        for (let i = 0; i < 20; i++) {
          const a = i * 2.4,
            r = t * (140 + (i % 5) * 33);
          fx.circle(
            x + r * Math.cos(a),
            545 + r * Math.sin(a),
            3 + (i % 5),
          ).fill({ color: 0xbafeff, alpha });
        }
      } else if (battleAction === "guard") {
        fx.poly([
          hx,
          382,
          hx + 126,
          430,
          hx + 108,
          619,
          hx,
          742,
          hx - 108,
          619,
          hx - 126,
          430,
        ])
          .fill({ color: 0xfec662, alpha: alpha * 0.23 })
          .stroke({ color: 0xffe392, width: 8, alpha });
      } else if (
        battleAction === "skill:demo.mend" ||
        battleAction.startsWith("item:")
      ) {
        for (let i = 0; i < 9; i++) {
          const x = hx + Math.sin(i * 7) * 140,
            y = 752 - t * 286 - (i % 3) * 45;
          fx.rect(x - 4, y - 15, 8, 30)
            .rect(x - 15, y - 4, 30, 8)
            .fill({ color: 0x78ffbe, alpha });
        }
      }
    }
    hits.forEach((t, i) => {
      const age = elapsed - (i || still ? 0 : 270);
      t.visible = !!battle && !!t.text && age >= 0 && age < 770;
      if (!t.visible) return;
      const x = i ? ex : hx;
      t.position.set(x, 362 - (still ? 0 : age * 0.1));
      const a = i ? attack : counter;
      if (a)
        fx.moveTo(x - 100, 656)
          .quadraticCurveTo(x, 600, x + 106, 458)
          .stroke({ width: 16 * a, color: i ? 0x93fffa : 0xffba73, alpha: a });
    });
    app.render();
  }
  return {
    draw,
    cancel,
    destroy() {
      app.canvas.removeEventListener("click", click);
      window.removeEventListener("keydown", cancel);
      document.removeEventListener("visibilitychange", cancel);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("pointerdown", cancel);
      stage.destroy({ children: true });
      heroFrame.destroy(false);
    },
  };
}
