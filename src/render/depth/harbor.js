import { deviceQuality } from "./quality";
import * as T from "three";
import background from "../art/harbor.webp";
import hero from "../art/alan.webp";
import people from "../art/people.webp";
import { walk } from "../walk";
import { buildDock } from "./dock";

import { deck, tile, stride, follow, obscures, pitch } from "./motion";
import { tide } from "./tide";

function world(point) {
  const { x, z } = deck(point);
  return new T.Vector3(x, 0, z);
}
const clamp = T.MathUtils.clamp;
export async function createHarbor(host, store, fallback) {
  const loader = new T.TextureLoader();
  const [art, alan, peopleArt] = await Promise.all(
    [background, hero, people].map((url) => loader.loadAsync(url)),
  );
  if (!host.isConnected) return () => {};
  const budget = deviceQuality();
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  const canvas = renderer.domElement;
  renderer.setPixelRatio(budget.ratio);
  host.append(canvas);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-7, 7, 4, -4, 0.1, 60);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  let lastView;
  renderer.shadowMap.type = T.PCFShadowMap;
  scene.background = new T.Color(0x0b324c);
  const textures = new Set([art, alan, peopleArt]);
  for (const t of textures) t.colorSpace = T.SRGBColorSpace;
  const sea = tide(art, renderer, budget.reflection);
  scene.add(sea);
  const moon = new T.DirectionalLight(0xa4cfff, 1.72);
  moon.position.set(5, 9, -5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(budget.shadow, budget.shadow);
  Object.assign(moon.shadow.camera, {
    left: -10,
    right: 10,
    bottom: -8,
    top: 8,
    near: 0.1,
    far: 30,
  });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.normalBias = 0.018;
  moon.shadow.bias = -0.00035;
  moon.shadow.radius = 2;
  scene.add(moon, new T.HemisphereLight(0xd2e2ff, 0x9182d5, 0.96));
  const lamps = buildDock(scene, art);
  const petals = new T.InstancedMesh(
    new T.OctahedronGeometry(0.033),
    new T.MeshBasicMaterial({ color: 0xffabcd }),
    budget.petals,
  );
  petals.frustumCulled = false;
  const leaf = new T.Object3D();
  scene.add(petals);
  const walking = walk(store);
  const { view, scene: data } = store.getState();
  function crop(t, x, y, w, h) {
    const map = t.clone();
    textures.add(map);
    map.repeat.set(w / t.image.width, h / t.image.height);
    map.offset.set(x / t.image.width, 1 - (y + h) / t.image.height);
    return { map, ratio: w / h };
  }
  const poses = [0, 400, 823].map((y, i) =>
    [0, 414, 815].map((x, j) =>
      crop(alan, x, y, [414, 401, 439][j], [394, 416, 423][i]),
    ),
  );
  // Three sprites use unsigned scale. Mirror the atlas region and its
  // foot anchor together, sharing the same UVs with the shadow caster.
  function mirror(frame) {
    const map = frame.map.clone();
    textures.add(map);
    map.offset.x += map.repeat.x;
    map.repeat.x *= -1;
    return { map, ratio: frame.ratio };
  }
  const leftPoses = poses[0].map(mirror);
  function actor(p, pose, h, flip = false) {
    const frame = flip ? mirror(pose) : pose;
    const root = new T.Group();
    scene.add(root);
    root.position.copy(world(p));
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: frame.map,
        alphaTest: 0.08,
        depthWrite: false,
      }),
    );
    sprite.center.set(0.5, 0);
    sprite.scale.set(frame.ratio * h, h, 1);
    const shadow = new T.Mesh(
      new T.CircleGeometry(0.49, 40).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x100c23,
        transparent: true,
        opacity: 0.58,
      }),
    );
    shadow.position.y = 0.012;
    shadow.scale.z = 0.57;
    // A vertical alpha-cutout casts the sprite's silhouette without
    // making the shadow turn toward the light like a billboard.
    const caster = new T.Mesh(
      new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new T.MeshBasicMaterial({
        map: frame.map,
        alphaTest: 0.42,
        side: T.DoubleSide,
        colorWrite: false,
        depthWrite: false,
      }),
    );
    caster.castShadow = true;
    caster.scale.copy(sprite.scale);
    sprite.renderOrder = 2 + p.y;
    root.add(shadow, sprite, caster);
    return { root, sprite, p, caster };
  }
  const player = actor(view.position, poses[0][0], 1.51);
  const ring = new T.Mesh(
    new T.RingGeometry(0.51, 0.53, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x96ffec }),
  );
  ring.position.y = 0.018;
  ring.scale.z = 0.67;
  player.root.add(ring);
  function tag(name) {
    const el = document.createElement("div");
    el.className = "tag";
    el.textContent = name;
    host.append(el);
    return el;
  }
  const npcs = data.objects.map((p) => {
    const old = p.id === "keeper";
    return {
      ...actor(
        p,
        crop(
          peopleArt,
          old ? 1200 : 115,
          0,
          old ? 668 : 554,
          peopleArt.image.height,
        ),
        old ? 1.5 : 1.41,
        old,
      ),
      label: tag(old ? "守塔人" : "商人"),
    };
  });
  const highlight = new T.Mesh(
    new T.RingGeometry(0.54, 0.59, 40).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffdf82, depthWrite: false }),
  );
  highlight.scale.z = 0.67;
  scene.add(highlight);
  const blockedMark = new T.Mesh(
    new T.RingGeometry(0.53, 0.58, 40).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xff8d60,
      transparent: true,
      depthWrite: false,
    }),
  );
  let blockedAt = -Infinity;
  scene.add(blockedMark);
  const targetMark = new T.Mesh(
    new T.RingGeometry(0.36, 0.4, 4).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xffdb87,
      transparent: true,
      depthWrite: false,
    }),
  );
  targetMark.visible = false;
  scene.add(targetMark);
  const exit = tag("灯塔  》");
  exit.classList.add("exit");
  let w = 0,
    h = 0,
    raf = 0,
    last = -Infinity,
    focusX,
    focusZ;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = stride(view.position);
  const unsubscribe = store.subscribe((a, b) => {
    if (a.view === b.view || a.scene.sceneId !== data.sceneId) return;
    if (a.blocked) {
      blockedAt = performance.now();
      const { x, z } = deck(a.view.position);
      blockedMark.position.set(x, 0.031, z);
    } else blockedAt = -Infinity;
    if (a.busy || a.view.panel.mode !== "explore") {
      motion.reset(a.view.position);
      focusX = undefined;
    } else motion.enqueue(a.view.position, a.view.facing);
  });
  const project = (pos, y) => {
    const v = pos.clone();
    v.y = y;
    v.project(camera);
    return { x: ((v.x + 1) * w) / 2, y: ((1 - v.y) * h) / 2 };
  };
  function place(label, pos) {
    const x = Math.round(pos.x) + "px",
      y = Math.round(pos.y) + "px";
    if (label.style.left !== x) label.style.left = x;
    if (label.style.top !== y) label.style.top = y;
  }
  function click(e) {
    const { busy, view } = store.getState();
    if (!w || busy || view.panel.mode !== "explore") return;
    const rect = canvas.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    for (const { label, p, root } of npcs) {
      const foot = project(root.position, 0);
      const size = h / 5.12;
      if (
        Math.abs(x - foot.x) < size * 0.42 &&
        y >= foot.y - size - (label.hidden ? 0 : label.offsetHeight + 5) &&
        y <= foot.y + size * 0.22
      ) {
        walking.go(p, true);
        return;
      }
    }
    if (
      Math.abs(x - exit.offsetLeft) < exit.offsetWidth / 2 + 5 &&
      Math.abs(y - exit.offsetTop + exit.offsetHeight / 2) <
        exit.offsetHeight / 2 + 10
    ) {
      walking.go(data.exits[0], false);
      return;
    }
    const ray = new T.Raycaster();
    ray.setFromCamera({ x: (x * 2) / w - 1, y: 1 - (y * 2) / h }, camera);
    const hit = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), 0),
      new T.Vector3(),
    );
    const target = hit && tile(hit.x, hit.z);
    if (target) walking.go(target, false);
  }
  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (walking.tick(now)) return;
    if (document.hidden || document.querySelector("dialog[open]")) return;
    if (now - last < (reduced.matches ? 90 : budget.interval)) return;
    const dt = Math.min(now - last, 100);
    last = now;
    w = host.clientWidth;
    h = host.clientHeight;
    if (!w || !h) return;
    const { view, blocker } = store.getState();
    const current = motion.advance(dt, reduced.matches);
    const { t, index: step } = current,
      facing = current.facing ?? view.facing;
    renderer.shadowMap.needsUpdate = t < 1 || lastView !== view;
    lastView = t < 1 ? undefined : view;
    const pos = player.root.position.copy(world(current));
    const row = facing === "up" ? 2 : facing === "down" ? 1 : 0;
    const col = t > 0.05 && t < 0.9 ? 1 + (step % 2) : 0,
      left = facing === "left",
      frame = (left ? leftPoses : poses[row])[col];
    const s = player.sprite;
    s.material.map = frame.map;
    const anchor = row === 0 ? [0.63, 0.56, 0.56][col] : 0.57;
    s.center.x = left ? 1 - anchor : anchor;
    s.scale.x = 1.51 * frame.ratio;
    s.position.y = Math.sin(Math.PI * t) * 0.065;
    s.renderOrder = 2 + current.y + 0.001;
    player.caster.material.map = frame.map;
    player.caster.scale.copy(s.scale);
    player.caster.position.set((0.5 - s.center.x) * s.scale.x, s.position.y, 0);
    const lens = follow(w / h, pos.x, pos.z);
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio()) ||
      camera.right !== lens.width / 2
    ) {
      renderer.setSize(w, h, false);
      camera.left = -lens.width / 2;
      camera.right = lens.width / 2;
      camera.top = lens.height / 2;
      camera.bottom = -lens.height / 2;
      camera.updateProjectionMatrix();
      focusX = undefined;
    }
    const smooth =
      reduced.matches || focusX === undefined ? 1 : 1 - Math.exp(-dt / 76);
    focusX = T.MathUtils.lerp(focusX ?? lens.x, lens.x, smooth);
    focusZ = T.MathUtils.lerp(focusZ ?? lens.z, lens.z, smooth);
    camera.position.set(
      focusX,
      16 * Math.sin(pitch),
      focusZ + 16 * Math.cos(pitch),
    );
    camera.lookAt(focusX, 0, focusZ);
    camera.updateMatrixWorld();
    const time = reduced.matches ? 0 : now / 1000;
    sea.material.uniforms.clock.value = time;
    sea.material.uniforms.moonX.value = 0.5 - (focusX + 1.18) / lens.width;
    const bump = clamp((now - blockedAt) / 310, 0, 1);
    blockedMark.visible = !blocker && bump < 1;
    blockedMark.material.opacity = 1 - bump;
    blockedMark.scale.set(1 + bump * 0.28, 1, 0.67 + bump * 0.18);
    const goal = walking.destination() ?? (t < 1 ? view.position : undefined);
    targetMark.visible = !!goal;
    if (goal) {
      targetMark.position.copy(world(goal));
      targetMark.position.y = 0.026;
      targetMark.material.opacity = 0.7 + 0.26 * Math.sin(time * 5);
    }
    for (let i = 0; i < petals.count; i++) {
      leaf.position.set(
        9 - ((i * 7.7 + time * 0.51) % 18) + 0.23 * Math.sin(time * 1.6 + i),
        4.8 - ((i * 0.713 + time * 0.33) % 5),
        ((i * 3.769) % 11) - 4 + 0.2 * Math.sin(i + time),
      );
      leaf.rotation.set(i + time * 1.5, i, time + i);
      leaf.scale.set(1.45, 0.64, 0.36);
      leaf.updateMatrix();
      petals.setMatrixAt(i, leaf.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
    lamps.forEach((light, i) => {
      const pulse =
        1 + 0.052 * Math.sin(time * 3 + i) + 0.028 * Math.cos(time * 7 + i * 3);
      light.intensity = light.userData.base * pulse;
      light.userData.shine.scale.setScalar(
        (light.position.z > 0 ? 1.24 : 1.68) * pulse,
      );
    });
    const warmth = lamps.reduce(
      (sum, l) =>
        sum + l.intensity / (1 + pos.distanceToSquared(l.position)) ** 1.6,
      0,
    );
    s.material.color.setRGB(
      0.92 + warmth * 0.22,
      0.94 + warmth * 0.055,
      1 - warmth * 0.06,
    );
    const feet = project(pos, 0);
    highlight.visible = false;
    for (const { root, label, sprite, p } of npcs) {
      const active = p.id === blocker;
      label.classList.toggle("highlight", active);
      if (active) {
        highlight.visible = true;
        highlight.position.copy(root.position);
        highlight.position.y = 0.036;
        const power = 1 + 0.25 * Math.sin(time * 4);
        sprite.material.color.setRGB(
          1 + power * 1.65,
          1 + power * 0.95,
          1 + power * 0.38,
        );
      } else sprite.material.color.setScalar(1);
      const at = project(root.position, 0);
      const covered = obscures(feet, at, h / 5.12);
      sprite.material.opacity = T.MathUtils.lerp(
        sprite.material.opacity,
        covered ? 0.76 : 1,
        smooth,
      );
      label.hidden = covered || at.x < 30 || at.x > w - 30;
      place(label, { x: at.x, y: at.y - h / 5.12 - 4 });
      sprite.position.y = 0.012 * Math.sin(time * 2);
    }
    const point = project(world(data.exits[0]), 0.3);
    if (
      Math.abs(feet.x - clamp(point.x, 39, w - 39)) < h / 10 + 32 &&
      Math.abs(feet.y - point.y) < h / 5
    )
      point.y += h * 0.13;
    place(exit, { x: clamp(point.x, 39, w - 39), y: point.y });
    renderer.render(scene, camera);
  }
  function destroy() {
    cancelAnimationFrame(raf);
    unsubscribe();
    walking.destroy();
    moon.shadow.dispose();
    sea.getRenderTarget?.().dispose();
    canvas.removeEventListener("click", click);
    canvas.removeEventListener("webglcontextlost", fallback);
    scene.traverse((obj) => {
      if (obj.isMesh) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) textures.add(obj.material.map);
        obj.material.dispose();
      }
    });
    petals.dispose();
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    exit.remove();
    npcs.forEach((n) => n.label.remove());
  }
  canvas.addEventListener("click", click);
  canvas.addEventListener("webglcontextlost", fallback);
  try {
    draw(performance.now());
  } catch (error) {
    destroy();
    throw error;
  }
  return destroy;
}
