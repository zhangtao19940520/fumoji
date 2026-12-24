import { deviceQuality } from "./quality";
import * as T from "three";
import hero from "../art/alan.webp";
import guardian from "../art/guardian.webp";
import tower from "../art/tower.webp";
import lamp from "../art/lamp.webp";
import { pitch } from "./motion";
import { hall } from "./hall";
import { timeline, impact } from "./replay";
import { walk } from "../walk";
import { towerCell } from "../pier";
import { effects } from "./effects";

const pulse = (t) => Math.sin(Math.PI * T.MathUtils.clamp(t, 0, 1));
export async function createDuel(host, store, fallback, show) {
  const loader = new T.TextureLoader();
  const assets = await Promise.all(
    [tower, hero, guardian, lamp].map((src) => loader.loadAsync(src)),
  );
  if (!host.isConnected) return () => {};
  assets.forEach((t) => (t.colorSpace = T.SRGBColorSpace));
  const [wood, alan, dummy, beacon] = assets;
  const budget = deviceQuality();
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  let lastView;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-7, 7, 4, -4, 0.1, 60);
  camera.rotation.x = -pitch;
  const { lights, moon } = hall(scene, wood, budget.shadow);
  const glow = new T.PointLight(0xff932d, 0, 6);
  scene.add(glow);
  function pose(x, y, w, h, left = false) {
    const map = alan.clone();
    map.repeat.set((left ? -w : w) / alan.image.width, h / alan.image.height);
    map.offset.set(
      (left ? x + w : x) / alan.image.width,
      1 - (y + h) / alan.image.height,
    );
    assets.push(map);
    return map;
  }
  const faces = {
    right: pose(0, 0, 414, 394),
    left: pose(0, 0, 414, 394, true),
    up: pose(0, 823, 414, 423),
    down: pose(0, 400, 414, 416),
  };
  const dash = pose(815, 0, 439, 394),
    escape = pose(414, 0, 401, 394, true);
  function actor(tex) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: tex, depthWrite: false }),
    );
    const shade = new T.Mesh(
      new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x030d20,
        transparent: true,
        opacity: 0.69,
        depthWrite: false,
      }),
    );
    const caster = new T.Mesh(
      new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new T.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        side: T.DoubleSide,
        alphaTest: 0.45,
        map: tex,
      }),
    );
    caster.castShadow = true;
    scene.add(sprite, shade, caster);
    return (x, z, size, map, anchor, hop, opacity, tilt) => {
      const w =
        (size * Math.abs(map.repeat.x / map.repeat.y) * map.image.width) /
        map.image.height;
      sprite.visible = shade.visible = opacity > 0;
      caster.visible = opacity > 0.5;
      sprite.material.opacity = opacity;
      sprite.material.rotation = tilt;
      sprite.material.map = caster.material.map = map;
      sprite.center.set(anchor, 0);
      sprite.position.set(x, 0.06 + hop, z);
      sprite.scale.set(w, size, 1);
      sprite.renderOrder = 10 + z;
      caster.scale.copy(sprite.scale);
      caster.position.set(x + (0.5 - anchor) * w, hop, z);
      shade.material.opacity = 0.65 * opacity;
      shade.position.set(x, 0.05, z);
      shade.scale.set(size * 0.36, 1, size * 0.095);
      const p = sprite.position.clone().project(camera);
      return {
        x: ((p.x + 1) * width) / 2,
        y: ((1 - p.y) * height) / 2,
        h: (size * height) / cameraHeight,
      };
    };
  }
  const player = actor(faces.right),
    enemy = actor(dummy),
    flame = actor(beacon);
  const overlay = document.createElement("canvas");
  overlay.style.cssText = "position:absolute;inset:0;pointer-events:none";
  const ctx = overlay.getContext("2d");
  host.append(canvas, overlay);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const walking = walk(store);
  function click(e) {
    const rect = canvas.getBoundingClientRect();
    if (
      store.getState().view.panel.mode !== "explore" ||
      e.clientY - rect.top < rect.height * 0.29
    )
      return;
    walking.go(
      { x: towerCell(e.clientX - rect.left, rect.width), y: 1 },
      false,
    );
  }
  let raf,
    last = -1000,
    width = 0,
    height = 0,
    cameraHeight = 8,
    zoom = 0,
    play,
    current;
  const unsub = store.subscribe((state, prev) => {
    if (
      state.replay &&
      state.replay !== prev.replay &&
      prev.view.panel.mode === "battle" &&
      !reduced.matches
    ) {
      const now = performance.now();
      play = timeline(prev.view, state.replay, now);
      current = play(now).frame;
      show(current);
    }
  });
  function draw(now) {
    raf = requestAnimationFrame(draw);
    const still = reduced.matches;
    if (now - last < (still ? 80 : budget.interval)) return;
    const dt = Math.min(80, now - last);
    last = now;
    if (walking.tick(now)) return;
    if (document.hidden || document.querySelector("dialog[open]")) return;
    const frame = still ? undefined : play?.(now);
    if (!frame) play = undefined;
    if (current !== frame?.frame) {
      current = frame?.frame;
      show(current);
    }
    const state = store.getState(),
      view = current?.view ?? state.view;
    const battle = view.panel.mode === "battle";
    const time = still ? 0 : now / 1000;
    if (!host.clientWidth || !host.clientHeight) return;
    if (width !== host.clientWidth || height !== host.clientHeight) {
      width = host.clientWidth;
      height = host.clientHeight;
      const dpr = budget.ratio;
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      overlay.width = width * dpr;
      overlay.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    zoom = still
      ? Number(battle)
      : T.MathUtils.damp(zoom, Number(battle), 8, dt / 1000);
    const { beat, t = 0, outcome } = frame ?? {};
    const foe = beat?.actor.startsWith("enemy:");
    const hit = beat?.changes.some((c) => c.delta < 0);
    const recoil = hit ? pulse((t - impact) * 4) : 0;
    const leap = hit ? pulse(t / 0.82) ** 2 : 0;
    const run = beat?.action === "flee";
    const wave = beat?.action === "skill:demo.wave";
    const finish = outcome ? T.MathUtils.smoothstep(t, 0, 0.75) : 0;
    cameraHeight = 8.9 - zoom * 1.06 - recoil * 0.12;
    const span = (cameraHeight * width) / height;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = cameraHeight / 2;
    camera.bottom = -camera.top;
    camera.position.set(
      (foe ? -1 : 1) * recoil * 0.064,
      14 * Math.sin(pitch),
      14 * Math.cos(pitch) - 0.94,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const side = Math.min(2.62, span * 0.238),
      size = Math.min(2.08 + 0.54 * zoom, span * 0.266);
    const travel = side * 1.14 * leap;
    const lost = outcome === "lose" ? finish : 0;
    const won = outcome === "win" ? finish : 0;
    const fled = outcome === "flee" ? 1 : run ? t : 0;
    const facing = battle ? "right" : view.facing;
    const moving = hit && !foe && leap > 0.1;
    const map = fled ? escape : moving ? dash : faces[facing];
    const hx = battle
      ? -side +
        (foe ? -recoil * 0.25 : travel * (wave ? 0.38 : 1)) -
        fled * side
      : side * (view.position.x === 3 && state.defeated ? 0.19 : -0.25);
    const ex = side + (foe ? -travel : 0.23 * recoil);
    const heroPt = player(
      hx,
      0.85 + zoom * 0.42 - (foe ? 0 : leap * 0.16),
      map === dash ? size * 0.98 : size,
      map,
      fled
        ? 0.44
        : moving
          ? 0.56
          : facing === "left"
            ? 0.37
            : facing === "right"
              ? 0.63
              : 0.57,
      foe ? 0 : leap * 0.33,
      1 - fled,
      lost * 0.95 + (foe ? recoil * 0.14 : 0),
    );
    const enemyPt = enemy(
      ex,
      0.1 + zoom * 0.72 + (foe ? leap * 0.37 : 0),
      size * 1.1 + 0.026 * Math.sin(time * 3),
      dummy,
      0.44,
      foe ? leap * 0.36 : 0,
      battle ? 1 - won : Number(!state.defeated),
      -won * 0.84 + (foe ? leap * 0.21 : -recoil * 0.13),
    );
    const lampPt = flame(side, 0.1, size, beacon, 0.5, 0, Number(state.lit), 0);
    lights.forEach((l, i) => (l.intensity = 12 + Math.sin(time * 4 + i) * 1.3));
    glow.position.set(state.lit ? side : hit && !foe ? ex : hx, 1, 0.5);
    glow.color.set(
      foe || state.lit || beat?.action === "guard" ? 0xff841a : 0x46fff2,
    );
    glow.intensity = state.lit
      ? 22 + Math.sin(time * 6) * 3
      : beat
        ? pulse(t) * 15
        : 0;
    const movingShadow = !!frame || Math.abs(zoom - Number(battle)) > 0.005;
    renderer.shadowMap.needsUpdate = movingShadow || lastView !== view;
    lastView = movingShadow ? undefined : view;
    renderer.render(scene, camera);
    effects(
      ctx,
      width,
      height,
      time,
      heroPt,
      enemyPt,
      lampPt,
      state,
      frame,
      lights.map((l) => l.position.clone().project(camera)),
    );
  }
  function destroy() {
    cancelAnimationFrame(raf);
    unsub();
    walking.destroy();
    canvas.removeEventListener("click", click);
    canvas.removeEventListener("webglcontextlost", fallback);
    moon.shadow.dispose();
    scene.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
      o.material?.dispose();
    });
    assets.forEach((t) => t.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    overlay.remove();
  }
  canvas.addEventListener("webglcontextlost", fallback);
  canvas.addEventListener("click", click);
  try {
    draw(performance.now());
  } catch (error) {
    destroy();
    throw error;
  }
  return destroy;
}
