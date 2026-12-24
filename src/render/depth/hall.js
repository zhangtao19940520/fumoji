import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The lantern chamber is viewed down the same axis as the pier.
export function hall(scene, wood, shadowSize) {
  const groups = new Map();
  const ink = 0x18253b,
    copper = 0xc68343,
    edge = 0xffce77,
    red = 0x842e24,
    jade = 0x236478;
  function add(g, color, x, y, z, a = 0) {
    if (!groups.has(color)) groups.set(color, []);
    groups
      .get(color)
      .push((g.index ? g.toNonIndexed() : g).rotateY(a).translate(x, y, z));
  }
  const box = (x, y, z, w, h, d, c, a) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z, a);
  const post = (x, y, z, r, h, c) =>
    add(new T.CylinderGeometry(r, r, h, 8), c, x, y, z);
  const flat = (g, c, y) => add(g.rotateX(-Math.PI / 2), c, 0, y, 0);
  // Use only the lacquered floorboards from the existing hall painting.
  wood.repeat.set(1, 0.435);
  const boards = new T.MeshStandardMaterial({ map: wood, roughness: 0.55 });
  const floor = new T.PlaneGeometry(22, 17);
  const uv = floor.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0.81 + uv.getY(i) * 0.19);
  flat(floor, boards, -0.56);
  for (const [r, y, h, c] of [
    [5.1, -0.48, 0.16, ink],
    [5, -0.39, 0.06, copper],
    [4.88, -0.23, 0.28, jade],
    [4.86, -0.09, 0.06, edge],
    [4.75, -0.045, 0.08, ink],
  ]) {
    add(new T.CylinderGeometry(r, r, h, 16).scale(1, 1, 0.82), c, 0, y, 0);
  }
  flat(new T.CircleGeometry(4.64, 16).scale(1, 0.82, 1), boards, 0);
  for (const r of [4.54, 4.47, 4.1]) {
    flat(
      new T.RingGeometry(r - 0.027, r, 16).scale(1, 0.82, 1),
      r === 4.47 ? edge : copper,
      0.012,
    );
  }
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32;
    box(
      4.25 * Math.sin(a),
      0.015,
      3.49 * Math.cos(a),
      i % 4 ? 0.027 : 0.09,
      0.018,
      i % 4 ? 0.095 : 0.22,
      i % 4 ? copper : edge,
      a,
    );
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = -0.1 - i * 0.135,
        z = sign * (3.75 + i * 0.32);
      box(0, y - 0.1, z, 3.3, 0.2, 0.36, ink);
      box(0, y, z, 3.3, 0.025, 0.04, copper);
    }
    for (const z of [-5.25, 5.25]) {
      for (const y of [-0.26, 0.19, 0.28])
        box(sign * 4.9, y, z, 6.5, 0.075, 0.12, y === 0.28 ? copper : red);
      for (let i = 0; i < 12; i++) {
        const x = sign * (1.65 + i * 0.58);
        box(x, -0.13, z, 0.095, 0.7, 0.095, red);
        if (i % 3 === 0) {
          post(x, -0.05, z, 0.15, 1, ink);
          post(x, 0.42, z, 0.18, 0.09, copper);
          post(x, 0.54, z, 0.1, 0.18, edge);
        }
      }
    }
    for (const z of [-3.48, 3.48]) {
      const x = sign * 5.66;
      for (const [r, y, h, c] of [
        [0.62, -0.45, 0.21, ink],
        [0.56, -0.31, 0.08, copper],
        [0.46, -0.1, 0.37, ink],
        [0.36, 1.12, 2.2, red],
        [0.4, 0.25, 0.14, copper],
        [0.42, 2, 0.18, copper],
        [0.56, 2.2, 0.22, ink],
        [0.6, 2.34, 0.08, edge],
      ])
        post(x, y, z, r, h, c);
      box(x, 0.92, z + 0.34, 0.1, 1.36, 0.05, copper);
    }
  }
  const fire = new T.MeshBasicMaterial({ color: 0xffe08b });
  const lights = [];
  for (const sign of [-1, 1])
    for (const z of [-3.83, 3.95]) {
      const x = sign * 3.52;
      post(x, -0.36, z, 0.4, 0.4, ink);
      post(x, 0.03, z, 0.16, 0.7, copper);
      post(x, 0.33, z, 0.36, 0.15, ink);
      post(x, 0.68, z, 0.28, 0.56, fire);
      post(x, 0.95, z, 0.37, 0.085, copper);
      add(new T.ConeGeometry(0.49, 0.3, 8), ink, x, 1.13, z);
      post(x, 1.31, z, 0.08, 0.19, edge);
      for (let i = 0; i < 8; i++)
        post(
          x + 0.28 * Math.sin((i * Math.PI) / 4),
          0.67,
          z + 0.28 * Math.cos((i * Math.PI) / 4),
          0.024,
          0.56,
          red,
        );
      const light = new T.PointLight(0xff852e, 10, 5);
      light.position.set(x, 1.02, z * 0.88);
      lights.push(light);
      scene.add(light);
    }
  for (const [c, parts] of groups) {
    const m = new T.Mesh(
      mergeGeometries(parts),
      typeof c === "number" ? new T.MeshStandardMaterial({ color: c }) : c,
    );
    m.receiveShadow = true;
    m.castShadow = c !== fire && c !== boards;
    scene.add(m);
  }
  const moon = new T.DirectionalLight(0xbbeaff, 2);
  moon.position.set(-3, 9, -6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(shadowSize, shadowSize);
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.018;
  Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7 });
  moon.shadow.camera.updateProjectionMatrix();
  scene.add(moon, new T.HemisphereLight(0xacdfff, 0x67477d, 1.25));
  return { lights, moon };
}
