import { expect, it } from "vitest";
import * as T from "three";
import { chapter } from "../src/content/chapter";
import { drawSword, dropHeight } from "../src/render/depth/caveEffects";
import { shrine } from "../src/render/depth/mountainArt";

it("八灯灯室及同场传送不绘制主洞锁链", () => {
  for (const room of chapter.scenes.filter((s) =>
    /^lamp[1-8]$/.test(s.sceneId),
  )) {
    let links = 0;
    const brush = new Proxy(
      {
        ellipse() {
          links++;
        },
      },
      {
        get(target, key) {
          return target[key] ?? (() => {});
        },
      },
    );
    shrine(brush, 80, room, []);
    expect(links, room.name).toBe(0);
  }
});

it("落石从静止加速，接地回弹后停稳", () => {
  expect(dropHeight(-1)).toBe(1);
  expect(dropHeight(0.5)).toBe(0.75);
  expect(dropHeight(1)).toBe(0);
  expect(dropHeight(1.16)).toBeGreaterThan(0);
  expect(dropHeight(1.4)).toBe(0);
  expect(dropHeight(5)).toBe(0);
});

it("拔剑后剑身和锁链都消失，跳过演出也得到相同终态", () => {
  for (const skip of [true, false]) {
    const scene = new T.Scene();
    const sword = {
      x: 16,
      y: 11,
      body: new T.Sprite(),
      caster: new T.Object3D(),
      shade: new T.Object3D(),
    };
    const update = drawSword(
      scene,
      sword,
      [{ x: 10, y: 9 }],
      1,
      new T.Texture(),
    );
    if (!skip) {
      update(0.6);
      expect(sword.body.position.y).toBeGreaterThan(0);
      expect(scene.children.some((c) => c.isMesh && c.visible)).toBe(true);
    }
    update(3);
    expect(
      sword.body.visible || sword.caster.visible || sword.shade.visible,
    ).toBe(false);
    expect(scene.children.some((c) => c.isMesh && c.visible)).toBe(false);
  }
});
