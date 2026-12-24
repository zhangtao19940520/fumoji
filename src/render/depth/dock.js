import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Bake the stationary timberwork into one draw per finish.
export function buildDock(scene, art) {
  const batches = new Map(),
    paints = new Map();
  const paint = (color) => {
    if (!paints.has(color))
      paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.74 }));
    return paints.get(color);
  };
  function add(g, m, x, y, z, angle = 0) {
    if (typeof m === "number") m = paint(m);
    if (!batches.has(m)) batches.set(m, []);
    const shape = g.index ? g.toNonIndexed() : g;
    batches.get(m).push(shape.rotateZ(angle).translate(x, y, z));
  }
  const box = (x, y, z, w, h, d, m, a) =>
    add(new T.BoxGeometry(w, h, d), m, x, y, z, a);
  const pole = (x, y, z, r, h, m) =>
    add(new T.CylinderGeometry(r, r, h, 12), m, x, y, z);
  const gold = 0xc88a46,
    beam = 0x622919,
    timber = 0x874a30,
    dark = 0x321e24;
  const glow = new T.MeshBasicMaterial({ color: 0xffda82 });
  const plank = art.clone();
  plank.repeat.set(0.42, 0.013);
  plank.offset.set(0.36, 0.31);
  const wood = new T.MeshStandardMaterial({ map: plank, roughness: 0.55 });
  box(0, -0.245, 0, 14, 0.34, 6.25, dark);
  for (let i = 0; i < 25; i++) {
    const z = -3 + 0.25 * i;
    for (let j = -2; j <= 2; j++) {
      const x = j * 3.6 + ((i % 3) - 1) * 0.95;
      const l = Math.max(-7, x - 1.79),
        r = Math.min(7, x + 1.79);
      if (r <= l) continue;
      box((l + r) / 2, -0.057, z, r - l, 0.114, 0.242, wood);
      for (const u of [l + 0.06, r - 0.06])
        pole(u, 0.003, z, 0.016, 0.008, dark);
    }
  }
  for (const z of [-3.14, 3.14]) {
    box(0, -0.15, z, 14, 0.31, 0.15, timber);
    box(0, -0.07, z, 14, 0.045, 0.168, gold);
    for (let i = -3; i <= 3; i++) {
      const x = i * 2.2,
        top = z < 0 ? 0.55 : 0.24;
      pole(x, top - 0.6, z, 0.135, 1.2, beam);
      pole(x, top, z, 0.145, 0.04, timber);
      for (let k = 1; k < 4; k++)
        pole(x, top - k * 0.049, z, 0.15, 0.036, gold);
      if (i < 3) {
        const rope = new T.QuadraticBezierCurve3(
          new T.Vector3(x, top - 0.1, z),
          new T.Vector3(x + 1.1, top - 0.67, z + 0.12),
          new T.Vector3(x + 2.2, top - 0.1, z),
        );
        add(new T.TubeGeometry(rope, 16, 0.025, 5, false), 0xb47842, 0, 0, 0);
      }
    }
  }
  const lights = [];
  const halo = document.createElement("canvas");
  halo.width = halo.height = 128;
  const ctx = halo.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffbd58eb");
  gradient.addColorStop(0.28, "#ff7c266e");
  gradient.addColorStop(1, "#ff510000");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const aura = new T.SpriteMaterial({
    map: new T.CanvasTexture(halo),
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  function lantern(x, y, z) {
    const shine = new T.Sprite(aura);
    shine.position.set(x, y + 0.09, z + 0.25);
    shine.scale.setScalar(1.7);
    scene.add(shine);
    pole(x, y, z, 0.157, 0.32, new T.MeshBasicMaterial({ color: 0xff752a }));
    for (let k = -3; k <= 3; k++) pole(x, y + k * 0.046, z, 0.162, 0.013, glow);
    for (const d of [-1, 1]) pole(x, y + d * 0.18, z, 0.12, 0.05, gold);
    pole(x, y - 0.33, z, 0.025, 0.22, 0xd32c16);
    const light = new T.PointLight(0xff922f, 9, 4, 1.7);
    light.userData = { shine, base: z > 0 ? 3.1 : 10 };
    light.position.set(x, y - 0.12, z + 0.16);
    lights.push(light);
    scene.add(light);
  }
  // Shore-side tea stall with a swept tiled awning.
  const sx = -5.86;
  box(sx, 0.1, -3.58, 4, 0.26, 2.3, timber);
  box(sx, 1.41, -4.45, 3.75, 2.65, 0.16, beam);
  box(sx, 1.56, -4.34, 3.42, 1.44, 0.08, glow);
  for (let i = -9; i <= 9; i++)
    box(sx + i * 0.19, 1.56, -4.28, 0.038, 1.5, 0.06, beam);
  for (let i = -2; i <= 2; i++)
    box(sx, 1.56 + i * 0.27, -4.26, 3.6, 0.041, 0.06, beam);
  for (const x of [sx - 1.7, sx + 1.7]) {
    pole(x, 1.44, -2.59, 0.108, 2.8, beam);
    for (const y of [0.4, 2.44]) pole(x, y, -2.59, 0.121, 0.1, gold);
    lantern(x, 2.14, -2.28);
  }
  box(sx, 0.66, -2.75, 3.45, 0.87, 0.52, beam);
  box(sx, 1.12, -2.75, 3.64, 0.085, 0.68, timber);
  for (let i = 0; i < 9; i++)
    pole(
      sx - 1.35 + i * 0.32,
      1.25,
      -2.7,
      0.111,
      0.18,
      i % 2 ? 0xffd39b : 0x4b7088,
    );
  box(sx, 2.65, -2.62, 4, 0.17, 0.28, beam);
  for (let i = -16; i <= 16; i++) {
    const x = sx + i * 0.132,
      h = 0.38 * (i / 16) ** 4;
    for (let j = 0; j < 9; j++) {
      const y = 2.78 + h + 0.014 * j * j,
        z = -2.18 - j * 0.27;
      box(x, y - 0.06, z, 0.136, 0.25, 0.33, 0x23314a);
      box(x, y + 0.069, z, 0.044, 0.05, 0.32, 0x516184);
    }
    box(x, 2.7 + h, -2.02, 0.135, 0.06, 0.05, gold);
  }
  for (const x of [-2.69, 3.91]) {
    pole(x, 0.98, -3.12, 0.054, 2, beam);
    box(x + 0.22, 1.96, -3.12, 0.75, 0.073, 0.08, timber);
    pole(x + 0.49, 1.85, -3.12, 0.014, 0.25, gold);
    lantern(x + 0.49, 1.56, -3.12);
  }
  for (const [x, z, y] of [
    [-6.28, -1, 0],
    [-5.58, -1, 0],
    [-5.93, -1, 0.72],
    [5.8, -1, 0],
    [6.45, -1, 0],
    [6.2, -1, 0.72],
    [6.1, -0.23, 0],
  ]) {
    box(x, y + 0.36, z, 0.66, 0.69, 0.66, timber);
    for (const d of [-1, 1]) {
      box(x, y + 0.36 + d * 0.28, z, 0.71, 0.082, 0.71, beam);
      box(x + d * 0.24, y + 0.36, z, 0.05, 0.7, 0.71, gold);
    }
    box(x, y + 0.36, z + 0.34, 0.79, 0.075, 0.035, beam, 0.77);
  }
  // Steps to the beacon and paired bollard lamps frame the east passage.
  for (let i = 0; i < 7; i++) {
    box(7.21 + i * 0.44, 0.02 + i * 0.04, 1.9, 0.43, 0.16, 1.55, wood);
  }
  for (const [x, z] of [
    [-6.6, 3.14],
    [-2.2, 3.14],
    [4.4, 3.14],
    [6.6, 0.83],
    [6.6, 2.92],
  ]) {
    pole(x, 0.38, z, 0.094, 0.85, beam);
    pole(x, 0.78, z, 0.19, 0.08, gold);
    lantern(x, 1.02, z);
    box(x, 1.24, z, 0.46, 0.062, 0.46, dark);
    pole(x, 1.31, z, 0.06, 0.09, gold);
  }
  // Moored wooden fishing skiff with ribs, oar and a woven cabin.
  for (let i = -10; i <= 10; i++) {
    const x = 1.06 + i * 0.19,
      d = 1.06 - 0.89 * (i / 10) ** 4;
    box(x, -0.26, -4.45, 0.19, 0.18, d, timber);
    for (const side of [-1, 1])
      box(x, -0.1, -4.45 + side * d * 0.5, 0.2, 0.24, 0.085, beam);
    if (i % 4 === 0) box(x, -0.106, -4.45, 0.098, 0.1, d, gold);
    if (i >= 1 && i < 8)
      for (let k = -4; k <= 4; k++)
        box(
          x,
          0.33 - k * k * 0.023,
          -4.45 + k * 0.13,
          0.19,
          0.085,
          0.155,
          i % 3 ? 0xb47135 : 0x75442c,
        );
  }
  pole(0.13, 0.25, -4.45, 0.034, 0.95, beam);
  lantern(0.13, 0.61, -4.45);
  for (const [mat, parts] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.receiveShadow = true;
    mesh.castShadow = mat.isMeshStandardMaterial && mat !== wood;
    scene.add(mesh);
  }
  return lights;
}
