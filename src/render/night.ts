import {
  Assets,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Text,
  Texture,
  type Application,
} from "pixi.js";
import type { useSession } from "../app/session";
import { camera, cell, foot, height } from "./pier";
import { walk } from "./walk";
import type { Point } from "../content/types";
import background from "./art/harbor.webp";
import hero from "./art/alan.webp";
import people from "./art/people.webp";

import towerArt from "./art/tower.webp";
import lampArt from "./art/lamp.webp";
import guardianArt from "./art/guardian.webp";

export async function loadNight() {
  return Promise.all(
    [background, hero, people, towerArt, guardianArt, lampArt].map((url) =>
      Assets.load<Texture>(url),
    ),
  );
}
export function night(
  app: Application,
  store: typeof useSession,
  assets: Texture[],
) {
  const [water, alan, npcs] = assets;
  const world = app.stage.addChild(new Container());
  world.addChild(new Sprite(water));
  const fx = world.addChild(new Graphics()),
    floor = world.addChild(new Graphics());
  const crowd = world.addChild(new Container());
  crowd.sortableChildren = true;
  const lights = world.addChild(new Graphics());
  const { scene, view } = store.getState();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function frame(tex: Texture, x: number, y: number, w: number, h: number) {
    return new Texture({
      source: tex.source,
      frame: new Rectangle(x, y, w, h),
    });
  }
  const poses = [0, 400, 823].map((y, i) =>
    [0, 414, 815].map((x, j) =>
      frame(alan, x, y, [414, 401, 439][j], [394, 416, 423][i]),
    ),
  );
  function character(pos: Point, tex: Texture, h: number, flip: boolean) {
    const root = crowd.addChild(new Container()),
      f = foot(pos);
    root.position.set(f.x, f.y);
    root.zIndex = f.y;
    root.addChild(
      new Graphics()
        .ellipse(0, -2, 72, 13)
        .fill({ color: 0x150f24, alpha: 0.48 })
        .ellipse(0, -3, 44, 8)
        .fill({ color: 0x0e081a, alpha: 0.55 }),
    );
    const sprite = root.addChild(new Sprite(tex));
    sprite.anchor.set(0.5, 1);
    sprite.scale.set(((flip ? -1 : 1) * h) / tex.height, h / tex.height);
    return { root, sprite };
  }
  const player = character(view.position, poses[0][0], 202, false);
  player.root.addChildAt(
    new Graphics()
      .ellipse(0, 0, 69, 15)
      .stroke({ color: 0x8fffee, width: 3, alpha: 0.85 }),
    1,
  );
  const marker = player.root.addChild(
    new Graphics()
      .poly([-17, 0, 0, 16, 17, 0, 0, 6])
      .fill(0xffe4a2)
      .stroke({ color: 0x522d21, width: 2 }),
  );
  const merchant = frame(npcs, 115, 0, 554, npcs.height),
    keeper = frame(npcs, 1200, 0, 668, npcs.height);
  const actors = scene.objects.map((o, i) => {
    const old = o.id === "keeper";
    const { root, sprite } = character(
      o,
      old ? keeper : merchant,
      old ? 201 : 186,
      old,
    );
    const name = old ? "守塔人" : o.id === "merchant" ? "商人" : o.id;
    const label = new Text({
      text: name,
      style: {
        fontFamily: "system-ui",
        fontSize: 29,
        fontWeight: "600",
        fill: 0xffedbf,
      },
    });
    label.anchor.set(0.5);
    const w = Math.min(174, label.width + 36);
    label.scale.set(Math.min(1, 140 / label.width));
    const plate = root.addChild(new Container());
    plate.addChild(
      new Graphics()
        .roundRect(-w / 2, -22, w, 44, 10)
        .fill({ color: 0x0c182a, alpha: 0.88 })
        .stroke({ width: 2, color: 0xddae65 }),
    );
    plate.addChild(label);
    plate.y = old ? -232 : -217;
    const shine = root.addChild(new Sprite(sprite.texture));
    shine.anchor.copyFrom(sprite.anchor);
    shine.scale.copyFrom(sprite.scale);
    shine.blendMode = "add";
    shine.tint = 0xffcc72;
    const ring = root.addChildAt(
      new Graphics()
        .ellipse(0, -2, 78, 18)
        .stroke({ color: 0xffdc7d, width: 5 }),
      1,
    );
    return { o, root, sprite, plate, i, shine, ring };
  });
  for (const p of scene.triggers) {
    const { x, y } = foot(p);
    floor.circle(x, y, 18).stroke({ width: 3, color: 0xffda9d });
  }
  const exits = scene.exits.map((p) => {
    const sign = world.addChild(new Container());
    const arrows = sign.addChild(new Graphics());
    const { x, y } = foot(p);
    for (const dx of [-16, 6])
      arrows
        .moveTo(dx, -36)
        .lineTo(dx + 19, -17)
        .lineTo(dx, 2)
        .stroke({ width: 8, color: 0xffe2a1 });
    const label = sign.addChild(
      new Text({
        text: p.to === "demo.beacon" ? "灯塔" : "出口",
        style: {
          fontSize: 30,
          fontFamily: "system-ui",
          fill: 0xffedae,
          stroke: { color: 0x2a1831, width: 6 },
        },
      }),
    );
    label.anchor.set(0.5);
    label.position.set(0, -72);
    sign.y = y;
    return { x, sign, p };
  });
  const start = foot(view.position);
  let from = start,
    end = start,
    began = -1000,
    step = 0,
    last = 0;
  const walking = walk(store);
  let left = 0,
    span = 0;
  function click(event: MouseEvent) {
    const { view, busy } = store.getState();
    if (!span || busy || view.panel.mode !== "explore") return;
    const rect = app.canvas.getBoundingClientRect();
    const x = left + ((event.clientX - rect.left) * span) / rect.width,
      y = ((event.clientY - rect.top) * height) / rect.height;
    const npc = actors.find(
      ({ root }) =>
        Math.abs(x - root.x) < 83 && y >= root.y - 254 && y <= root.y + 12,
    );
    const exit = exits.find(
      ({ sign }) =>
        Math.abs(sign.x - x) < 62 && y >= sign.y - 108 && y <= sign.y + 20,
    );
    const target = npc?.o ?? exit?.p ?? cell({ x, y });
    walking.go(target, !!npc);
  }
  app.canvas.addEventListener("click", click);
  function draw(now: number) {
    const { view, blocker } = store.getState();
    if (walking.tick(now)) return;
    const dest = foot(view.position);
    if (dest.x !== end.x || dest.y !== end.y) {
      from = { x: player.root.x, y: player.root.y };
      began = now;
      end = dest;
      step++;
      if (Math.abs(from.x - end.x) > 380 || Math.abs(from.y - end.y) > 230)
        began -= 200;
    }
    const t = reduced.matches ? 1 : Math.min(1, (now - began) / 175);
    if (t === 1 && now - last < (reduced.matches ? 120 : 33) && last > began)
      return;
    last = now;
    const x = from.x + (end.x - from.x) * t,
      y = from.y + (end.y - from.y) * t;
    const lens = camera(x, app.screen.width / app.screen.height);
    left = lens.left;
    span = lens.span;
    world.scale.set(app.screen.width / span);
    world.x = -left * world.scale.x;
    for (const { sign, x } of exits)
      sign.x = Math.max(left + 55, Math.min(x, left + span - 55));
    player.root.position.set(x, y);
    player.root.zIndex = y + 1;
    const row = view.facing === "up" ? 2 : view.facing === "down" ? 1 : 0;
    const col = t < 0.9 && t > 0.05 ? 1 + (step % 2) : 0;
    const sprite = player.sprite;
    sprite.texture = poses[row][col];
    const flip = view.facing === "left" ? -1 : 1;
    sprite.anchor.x = row === 0 ? [0.63, 0.56, 0.56][col] : 0.57;
    sprite.scale.set(
      (flip * 202) / sprite.texture.height,
      202 / sprite.texture.height,
    );
    sprite.y = 2 - Math.sin(t * Math.PI) * 9;
    const time = reduced.matches ? 0 : now / 1000;
    marker.y = -236 + 5 * Math.sin(time * 3);
    for (const { root, plate, sprite, i, o, shine, ring } of actors) {
      plate.visible =
        Math.abs(x - root.x) > 96 || Math.abs(y - root.y) > 256 || y > root.y;
      sprite.y = shine.y = 1.6 * Math.sin(time * 2 + i);
      shine.visible = ring.visible = o.id === blocker;
      shine.alpha = 0.62 + 0.14 * Math.sin(time * 4);
    }
    fx.clear();
    lights.clear();
    for (let i = 0; i < 66; i++) {
      const phase = time * 1.8 + i * 4.63;
      const x = 382 + ((i * 173) % 1032) + 6 * Math.sin(phase),
        y = 385 + ((i * 23) % 48);
      fx.rect(x, y, 5 + (i % 18), 2).fill({
        color: i % 3 ? 0xb3efff : 0xffca73,
        alpha: 0.35 + 0.32 * Math.sin(phase),
      });
    }
    for (let i = 0; i < 22; i++) {
      const y = (i * 201 + time * (22 + (i % 7))) % 942,
        x = 1660 - ((i * 359 + time * 34) % 1660) + 18 * Math.sin(i + time);
      lights
        .ellipse(x, y, 3 + (i % 4), 1.4 + Math.abs(Math.sin(time + i)) * 2)
        .fill({ color: 0xffb1cd, alpha: 0.75 });
    }
    for (const [lx, ly] of [
      [74, 242],
      [262, 276],
      [1548, 349],
    ])
      for (let i = 1; i <= 8; i++)
        fx.circle(lx, ly, i * 13).fill({
          color: 0xffaa37,
          alpha: 0.023 + 0.011 * Math.sin(time * 3 + lx),
        });
    app.render();
  }
  return {
    draw,
    cancel: walking.cancel,
    destroy() {
      walking.destroy();
      app.canvas.removeEventListener("click", click);
      world.destroy({ children: true });
      for (const tex of [...poses.flat(), merchant, keeper]) tex.destroy(false);
    },
  };
}
