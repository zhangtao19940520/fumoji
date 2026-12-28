import * as T from "three";

const unit = (n) => Math.max(0, Math.min(1, n));

// Drops start from rest. The first impact leaves just enough energy for a short bounce.
export function dropHeight(t) {
  if (t < 0) return 1;
  if (t < 1) return 1 - t * t;
  const bounce = unit((t - 1) / 0.32);
  return 0.1024 * bounce * (1 - bounce);
}

// Geometry and materials are owned by the landscape's scene traversal.
export function drawSword(scene, sword, portals, row, contact) {
  const origin = sword.body.position.clone();
  const links = [];
  const ring = new T.TorusGeometry(0.105, 0.024, 6, 16);
  const gold = new T.MeshBasicMaterial({
    color: 0xffda84,
    transparent: true,
    depthWrite: false,
  });
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: contact,
      color: 0xffc353,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flash.renderOrder = 8100;
  scene.add(flash);
  portals.forEach((p, i) => {
    const angle = Math.atan2(p.y - sword.y, p.x - sword.x);
    for (let j = 0; j < 9; j++) {
      const link = new T.Mesh(ring, gold);
      link.scale.set(1, 0.54, 1);
      link.renderOrder = 8000;
      scene.add(link);
      links.push({ link, angle, i, j });
    }
  });
  return (age) => {
    const pull = unit((age - 0.24) / 0.83);
    const lift = pull * pull;
    const fade = 1 - unit((age - 0.85) / 0.45);
    sword.body.position.y =
      origin.y + lift * 1.75 + 0.038 * Math.sin(age * 72) * fade;
    sword.body.material.opacity = fade;
    sword.body.visible = sword.shade.visible = sword.caster.visible = age < 1.3;
    sword.caster.position.y = sword.body.position.y;
    flash.visible = age < 1.16;
    flash.position.copy(origin);
    flash.position.y += 0.4 + lift;
    flash.material.opacity = Math.sin(Math.PI * unit((age - 0.2) / 0.96));
    flash.scale.setScalar(1.4 + lift * 4);
    gold.opacity = fade;
    for (const { link, angle, i, j } of links) {
      const t = unit((age - 0.29 - 0.028 * i - 0.022 * j) / 0.72);
      const d = 0.22 + j * 0.2 + t * (1.7 - 0.1 * j);
      link.visible = t < 1 && age < 1.3;
      link.position.set(
        sword.x + Math.cos(angle) * d,
        0.12 +
          0.65 * (1 - j / 9) * (1 - t) +
          t * (3.6 + 0.45 * (j % 3) - 5 * t),
        (sword.y + Math.sin(angle) * d) * row,
      );
      link.rotation.set(
        -1.25 + (j % 2) * 0.9 + t * (3 + i),
        t * j,
        angle + t * 7,
      );
    }
  };
}

export function collapse(scene, rocks, add, frame, contact, row) {
  const debris = rocks.map((r, i) => ({
    item: r,
    delay: 0.14 + i * 0.32,
    duration: 0.58,
  }));
  // The keystone lands behind the two solid actors and closes the dark arch.
  const keystone = add(6.5, 3.84, frame(0, 8), 2.32);
  keystone.body.material.color.setHex(0xa5a097);
  debris.push({ item: keystone, delay: 0.36, duration: 0.58 });
  for (let i = 0; i < 13; i++) {
    const x = 6.5 + Math.sin(7.1 * i) * 1.08;
    const item = add(
      x,
      4.06 + 0.16 * Math.cos(i * 4),
      frame(0, 8),
      0.3 + (0.42 * (i % 4)) / 3,
    );
    item.body.material.color.setHex(i % 2 ? 0xd2c3a9 : 0x968c80);
    debris.push({ item, delay: 0.075 * i, duration: 0.42 + 0.05 * (i % 3) });
  }
  const clouds = Array.from({ length: 18 }, (_, i) => {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: contact,
        color: i % 2 ? 0xdcc8a6 : 0xb6a890,
        depthWrite: false,
      }),
    );
    puff.renderOrder = 8100;
    scene.add(puff);
    return puff;
  });
  return (age) => {
    for (const { item, delay, duration } of debris) {
      const t = (age - delay) / duration;
      const height = dropHeight(t);
      item.body.visible = t >= 0;
      item.body.position.y = 0.04 + height * 3.9;
      item.body.position.x = item.x + (item.x - 6.5) * height * 0.28;
      item.body.material.rotation = (item.x - 6.5) * height * 1.6;
      item.shade.visible = t > 0.9;
      if (item.caster) item.caster.visible = t >= 1;
    }
    clouds.forEach((p, i) => {
      const t = unit((age - 0.52 - i * 0.045) / 1.1);
      p.visible = t > 0 && t < 1;
      p.material.opacity = 0.61 * Math.sin(Math.PI * t);
      p.position.set(
        6.5 + Math.cos(i * 4) * (0.7 + 1.5 * t),
        0.22 + t * (0.75 + (i % 4) * 0.26),
        4.36 * row,
      );
      p.scale.setScalar(0.5 + 2.45 * t);
    });
  };
}
