import * as T from "three";
import cavern from "../art/cavern.webp";
import { impact } from "./replay";

// Normalized stage coordinates match the fighters' foot anchors in the HUD.
// Only the lower part of the painting is projected onto the illuminated floor.
export function battleFloor(host, read) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  host.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-10, 10, 5, -5, 0.1, 100);
  const pitch = Math.PI / 6;
  camera.position.set(0, 20 * Math.sin(pitch), 20 * Math.cos(pitch));
  camera.lookAt(0, 0, 0);
  const ground = new T.PlaneGeometry(20, 10).rotateX(-Math.PI / 2);
  const tex = new T.TextureLoader().load(cavern);
  tex.colorSpace = T.SRGBColorSpace;
  // Same crop as background-size 100% 130% and background-position 50% 60%.
  tex.offset.y = 0.12 / 1.3;
  tex.repeat.y = 0.5 / 1.3;
  const deck = new T.Mesh(ground, new T.MeshLambertMaterial({ map: tex }));
  deck.position.z = 5;
  scene.add(deck);
  const sky = new T.HemisphereLight(0xe3f5ff, 0x7688a8, 2.7);
  const lamps = [-8.4, 8.4].map((x) => {
    const light = new T.PointLight(0xff962b, 44, 7);
    light.position.set(x, 1.35, 0.3);
    scene.add(light);
    return light;
  });
  const burst = new T.PointLight(0x93ecff, 0, 9);
  scene.add(sky, burst);
  const shards = new T.InstancedMesh(
    new T.OctahedronGeometry(0.038),
    new T.MeshBasicMaterial({
      color: 0xffda87,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
    100,
  );
  const dot = new T.Object3D();
  shards.frustumCulled = false;
  scene.add(shards);
  const observer = new ResizeObserver(() =>
    renderer.setSize(host.clientWidth, host.clientHeight, false),
  );
  observer.observe(host);
  let raf,
    last = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - last < 16 || document.hidden) return;
    last = now;
    const time = reduced.matches ? 0 : now * 0.001;
    const { t, beat, targets } = read();
    const f = !targets.length ? 0 : Math.max(0, (t - impact) / (1 - impact));
    const healing = beat?.changes[0]?.delta > 0;
    burst.color.set(
      healing
        ? 0x6affaf
        : beat?.action.startsWith("skill")
          ? 0x73e4ff
          : 0xffac4b,
    );
    burst.position.set(targets[0]?.[0] ?? 0, 1.2, targets[0]?.[1] ?? 0);
    burst.intensity = f > 0 ? 115 * (1 - f) ** 3 : 0;
    lamps.forEach(
      (lamp, i) =>
        (lamp.intensity =
          34 + 5 * Math.sin(6 * time + i) + 3 * Math.cos(11 * time)),
    );
    shards.count = f > 0 ? 100 : 30;
    for (let i = 0; i < shards.count; i++) {
      const angle = i * 2.4;
      if (i < 30) {
        dot.position.set(
          8.4 * (i % 2 ? 1 : -1) + Math.sin(angle + time) * 0.5,
          (time + angle) % 3,
          0.3 + Math.sin(i),
        );
        dot.scale.setScalar(0.3 + 0.28 * Math.sin(i + time * 4));
      } else {
        const [x, z] = targets[i % targets.length] ?? [0, 0];
        const speed = 1.5 + (i % 8) * 0.47;
        dot.position.set(
          x + Math.cos(angle) * speed * f,
          1 + f * (4 + (i % 5)) - 5 * f * f,
          z + Math.sin(angle) * speed * f,
        );
        dot.scale.set(0.55, 2, 0.55).multiplyScalar(1 - f);
      }
      dot.rotation.z = angle + time;
      dot.updateMatrix();
      shards.setMatrixAt(i, dot.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    tex.dispose();
    ground.dispose();
    deck.material.dispose();
    shards.dispose();
    shards.material.dispose();
    shards.geometry.dispose();
    renderer.domElement.remove();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
