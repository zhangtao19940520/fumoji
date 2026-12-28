import {
  houseRects,
  villagePlan,
  villageGround,
  dressVillage,
} from "./villageExterior";
import villageHouses from "../art/village-houses.webp";
import villageGoods from "../art/village-goods.webp";
import herbBasket from "../art/herb-basket.webp";
import roadsideMilestone from "../art/roadside-milestone.webp";
import { fieldPlan, fieldGround, fieldProps } from "./fields";
import {
  highland as heights,
  approaches,
  valley,
  terrace,
  dressHighland,
} from "./highlands";
import { drawSword, collapse } from "./caveEffects";
import { thresholds, drawThresholds } from "./thresholds";
import { exitGuide } from "./exits";
import { exitLocked } from "../../engine/explore";
import { woodenDeck, stoneSteps } from "../surfaces";
import {
  westApproach,
  lampMouth,
  cavernBed,
  cavePath,
  mountainMap,
  lampTheme,
  landscapeWash,
  shrine,
} from "./mountainArt";
import mouthArt from "../art/valley-mouth.webp";
import wildArt from "../art/mountain.webp";
import { hallSteps, courts, signs, runner, aureole } from "./palace";
import residenceArt from "../art/courts.webp";
import courtArt from "../art/palace.webp";
import villageFolk from "../art/village-folk.webp";
import { residents, folkRect } from "./residents";
import { drawRoomBases, furnish, roomWalls } from "./rooms";
import mei from "../art/mei-village.webp";
import villagers from "../art/villagers.webp";
import furnishings from "../art/furnishings.webp";
import temple from "../art/temple.webp";
import { pickupAction } from "../../content/chapterExtras";
import * as T from "three";
import terrain from "../art/terrain.webp";
import scenery from "../art/scenery.webp";
import cast from "../art/cast.webp";
import qing from "../art/qing.webp";
import { stride, pitch } from "./motion";
import { walk, mountainWalkSpeed } from "../walk";
const villageRoom = /^2-1[0-7]$/;
const villageMaps = new Set(["1-23", "1-24", "1-33"]);

const originals = import.meta.glob(
  "../../../docs/原版资料/图集/maps/{1-[1-9],1-1[0-9],1-2[0-8],1-3[03],2-[1-79],2-1[0-7],3-[1-5]}-*.png",
  { import: "default", eager: true },
);
const row = 1 / Math.sin(pitch);
const clamp = T.MathUtils.clamp;
const images = new Map();
function load(src) {
  if (!src) throw Error("地图底图缺失");
  if (!images.has(src)) images.set(src, new T.ImageLoader().loadAsync(src));
  return images.get(src);
}
const regions = [
  [2, 0, 305, 252],
  [320, 0, 292, 254],
  [635, 0, 302, 258],
  [968, 10, 280, 245],
  [0, 255, 305, 356],
  [312, 321, 342, 265],
  [720, 264, 165, 334],
  [961, 276, 280, 310],
  [22, 616, 265, 305],
  [330, 644, 304, 246],
  [641, 602, 322, 317],
  [1004, 595, 188, 325],
  [37, 982, 239, 222],
  [339, 899, 245, 352],
  [611, 928, 341, 323],
  [1029, 921, 160, 331],
];
function texture(source) {
  const t =
    source instanceof HTMLCanvasElement
      ? new T.CanvasTexture(source)
      : new T.Texture(source);
  t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
// Stable variation across reloads, independent of the encounter RNG.
function meadowNoise(x, y, salt) {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}
function ground(
  map,
  base,
  material,
  data,
  flags,
  decor,
  paths,
  village,
  folkArt,
) {
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d");
  const size = 80,
    w = (canvas.width = map.width * size),
    h = (canvas.height = map.height * size);
  const k = map.mapId,
    indoor = k.startsWith("2-"),
    cave = k.startsWith("3-"),
    court = k === "1-1";
  const quadrant = cave ? 1 : indoor ? 3 : court ? 2 : 0;
  // Mirror alternate patches so the texture joins at identical edge pixels.
  for (let y = 0; y < h; y += 640)
    for (let x = 0; x < w; x += 640) {
      g.save();
      g.translate(x, y);
      if (x % 1280) {
        g.translate(640, 0);
        g.scale(-1, 1);
      }
      if (y % 1280) {
        g.translate(0, 640);
        g.scale(1, -1);
      }
      g.drawImage(
        material,
        (quadrant % 2) * 627,
        Math.floor(quadrant / 2) * 627,
        627,
        627,
        0,
        0,
        640,
        640,
      );
      g.restore();
    }
  if (heights.test(k)) {
    terrace(g, map, data, size, material, meadowNoise);
    return texture(canvas);
  }
  if (k === "1-2") {
    // Bake overlapping pools of shade into the meadow instead of tinting collision cells.
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] === 1) continue;
        const cx = (x + 0.35 + meadowNoise(x, y, 1) * 0.3) * size;
        const cy = (y + 0.3 + meadowNoise(x, y, 2) * 0.3) * size;
        const r = size * (0.86 + meadowNoise(x, y, 3) * 0.34);
        const pool = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        pool.addColorStop(0, "#163416a8");
        pool.addColorStop(0.55, "#263d1c60");
        pool.addColorStop(1, "#263d1c00");
        g.fillStyle = pool;
        g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
    }
    drawThresholds(g, size, material, paths, meadowNoise);
    return texture(canvas);
  }
  if (villageRoom.test(k)) {
    drawRoomBases(g, map, data, size);
    return texture(canvas);
  }
  if (village) villageGround(g, size, data, village, meadowNoise, folkArt);
  const wild = mountainMap(k);
  const lampStyle = lampTheme(data.sceneId);

  if (wild) landscapeWash(g, map, size, meadowNoise, lampStyle);
  if (lampStyle) cavernBed(g, size, map, data, decor, meadowNoise);
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const id = map.tiles[y][x],
        left = x * size,
        top = y * size;
      if (court && x >= 5 && x <= 40 && y >= 3 && y <= 40) continue;
      const deck = woodenDeck(k, x, y);
      if ((wild || village) && !deck) continue;
      if (deck) {
        g.drawImage(
          material,
          628 + 80 * (x % 7),
          628 + 80 * (y % 7),
          80,
          80,
          left,
          top,
          size,
          size,
        );
      } else if (map.blocked[y][x] === "1") {
        g.fillStyle = indoor ? "#28160f36" : court ? "#1a171690" : "#0e324cf9";
        g.fillRect(left, top, size, size);
      } else if (!indoor && !cave && !court && id === 1) {
        g.fillStyle = "#e3c88e49";
        g.fillRect(left, top, size, size);
      }
    }
  if (village) return texture(canvas);
  // Keep every source feature registered to the same 16-pixel tile.
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = court
    ? 0.22
    : indoor
      ? 0.32
      : cave
        ? lampStyle
          ? 0.035
          : 0.36
        : wild
          ? 0.095
          : 0.24;
  g.save();
  if (court) {
    g.beginPath();
    g.rect(0, 0, w, h);
    g.rect(5 * size, 3 * size, 36 * size, 38 * size);
    g.clip("evenodd");
  }
  g.drawImage(base, 0, 0, w, h);
  g.restore();
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  if (court) {
    hallSteps(g, size);
    // Extend the paving under the gate attendant along the west edge.
    g.drawImage(
      canvas,
      6 * size,
      8 * size,
      size,
      size,
      4 * size,
      8 * size,
      size,
      size,
    );
  }
  if (indoor && k !== "2-9") drawRoomBases(g, map, data, size);
  if (indoor) {
    const [wall, right, bottom] = roomWalls[k];
    g.fillStyle = "#100f16cb";
    g.fillRect(0, 0, wall * size, h);
    g.fillRect((right + 1) * size, 0, w, h);
    g.fillRect(wall * size, (bottom + 1) * size, (right - wall + 1) * size, h);
    g.fillStyle = "#28180eed";
    g.fillRect(wall * size, 0, (right - wall + 1) * size, size);
    for (const x of [wall, right])
      for (let y = 0; y <= bottom; y++) {
        if (
          map.blocked[y][x] === "0" ||
          (k === "2-5" && x === wall && y >= 8 && y <= 10)
        )
          continue;
        const trim = g.createLinearGradient(x * size, 0, (x + 1) * size, 0);
        ["#1b1111", "#76452b", "#bb8952", "#734128", "#281616"].forEach(
          (color, i) => trim.addColorStop(i / 4, color),
        );
        g.fillStyle = trim;
        g.fillRect(x * size, y * size, size, size);
        g.strokeStyle = "#2a100e";
        g.strokeRect(x * size, y * size, size, size);
      }
  }
  // Project stair treads on the existing sloping path and bridge approaches.
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const id = map.tiles[y][x];
      if (
        !stoneSteps(k, id) &&
        !paths.some((p) => p.style === "steps" && p.contains(x, y))
      )
        continue;
      for (let j = 0; j < 4; j++) {
        const a = x * size,
          b = y * size + j * 20;
        g.drawImage(
          material,
          80 * (x % 7),
          630 + 80 * (y % 7) + j * 20,
          80,
          20,
          a,
          b,
          size,
          20,
        );
        g.fillStyle = "#7a746671";
        g.fillRect(a, b, size, 20);
        g.fillStyle = "#dacab2b8";
        g.fillRect(a, b, size, 3);
        g.fillStyle = "#332f28cc";
        g.fillRect(a, b + 14, size, 6);
      }
    }
  if (k === "1-4") westApproach(g, size, material, meadowNoise);
  const approach = paths.find((p) => p.style === "ridge");
  if (approach) {
    g.save();
    g.translate(w, (approach.y + 0.5) * size);
    g.scale(-1, 1);
    westApproach(g, size, material, meadowNoise, true);
    g.restore();
  }
  if (cave) cavePath(g, size, map, meadowNoise);
  drawThresholds(g, size, material, paths, meadowNoise);
  if (cave) shrine(g, size, data, flags);
  if (k === "2-7") runner(g, size);
  return texture(canvas);
}
// Shuffle once per scene per app session, independently of gameplay RNG.
const idleDirections = new Map();
function residentDirections(data) {
  if (idleDirections.has(data.sceneId)) return idleDirections.get(data.sceneId);
  const ids = data.objects.map((o) => o.id).filter((id) => residents.has(id));
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const first = Math.random() < 0.5;
  const directions = new Map(ids.map((id, i) => [id, i % 2 ? !first : first]));
  idleDirections.set(data.sceneId, directions);
  return directions;
}

export async function landscape(host, store, onReady) {
  const { map, scene: data, view, flags } = store.getState();
  const directions = residentDirections(data);
  const k = map.mapId,
    cave = k.startsWith("3-"),
    inside = k.startsWith("2-");
  const field = fieldPlan(map, data);
  const baseUrl = Object.entries(originals).find(([path]) =>
    path.includes("/" + k + "-"),
  )?.[1];
  const [base, mats, props, people, hero, locals, furniture, guests] =
    await Promise.all(
      [
        field ? null : load(baseUrl),
        ...[terrain, scenery, cast, qing, villagers, furnishings, temple].map(load),
      ],
    );
  const village = villagePlan(map, data);
  const outskirts = data.sceneId === "outskirts";
  const [houses, goodsArt, folkArt, basketImage, milestoneImage] =
    await Promise.all([
      (village || data.sceneId === "foolRetreat") && load(villageHouses),
      (villageRoom.test(k) || village?.yard) && load(villageGoods),
      (villageRoom.test(k) || village) && load(villageFolk),
      outskirts && load(herbBasket),
      outskirts && load(roadsideMilestone),
    ]);
  const wild = mountainMap(k),
    theme = lampTheme(data.sceneId);
  const decor =
    wild || field || heights.test(k)
      ? await load(wildArt)
      : inside || k === "1-1"
        ? await load(courtArt)
        : null;
  const residences = k === "1-1" ? await load(residenceArt) : null;
  const meiImage =
    directions.has("慕容小梅") || village?.yard ? await load(mei) : null;
  const mouthImage = k === "1-6" ? await load(mouthArt) : null;
  if (!host.isConnected) return () => {};
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const canvas = renderer.domElement;
  host.append(canvas);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 120);
  const sun = new T.DirectionalLight(
    cave ? 0x9acce6 : 0xffedcb,
    cave ? 1.35 : inside ? 1.85 : 2.55,
  );
  const glow = new T.PointLight(cave ? 0xffaa54 : 0xffedaa, cave ? 25 : 10, 8);
  const hemi = new T.HemisphereLight(
    cave ? 0x9ebeff : 0xcfe9ff,
    0x6b4954,
    cave ? 0.83 : 1.3,
  );
  scene.add(sun, sun.target, glow, hemi);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
    near: 0.1,
    far: 55,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.012;
  scene.background = new T.Color(
    villageRoom.test(k)
      ? 0x100e12
      : cave
        ? 0x08101d
        : k === "1-8"
          ? 0x142d41
          : 0x102927,
  );
  const paths = thresholds(data, map);
  const floor = new T.Mesh(
    new T.PlaneGeometry(
      map.width + 2 * (field?.padX ?? 0),
      (map.height + 2 * (field?.padY ?? 0)) * row,
    ).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({
      alphaTest: heights.test(k) ? 0.45 : 0,
      map: field
        ? texture(fieldGround(map, field, mats, meadowNoise))
        : ground(map, base, mats, data, flags, decor, paths, village, folkArt),
    }),
  );
  floor.receiveShadow = true;
  floor.position.set((map.width - 1) / 2, 0, ((map.height - 1) * row) / 2);
  scene.add(floor);
  const textures = new Set([floor.material.map]);
  function propSprite(image) {
    const t = texture(image);
    textures.add(t);
    return { t, ratio: image.width / image.height };
  }
  const basket = basketImage && propSprite(basketImage);
  const milestone = milestoneImage && propSprite(milestoneImage);
  if (heights.test(k)) {
    scene.background = texture(valley(data, decor, meadowNoise));
    textures.add(scene.background);
  }
  const sheets = [props, people, hero, locals, furniture, guests].map(texture);
  if (decor) sheets.push(texture(decor));
  if (houses) sheets[8] = texture(houses);
  if (goodsArt) sheets[9] = texture(goodsArt);
  if (folkArt) sheets[10] = texture(folkArt);
  const meiTexture = meiImage && texture(meiImage);
  if (meiTexture) textures.add(meiTexture);
  const atlas = new Map();
  function frame(sheet, i, flip = false) {
    const key = [sheet, i, flip].join("/");
    if (atlas.has(key)) return atlas.get(key);
    if (sheet === 7) {
      const t = meiTexture.clone();
      textures.add(t);
      if (flip) {
        t.repeat.x = -1;
        t.offset.x = 1;
      }
      const f = { t, ratio: 1 };
      atlas.set(key, f);
      return f;
    }
    const edge = sheet === 2 ? 418 : 313.5;
    const n = sheet === 2 ? 3 : 4;
    const [x, y, w, h] =
      sheet === 10
        ? folkRect(i)
        : sheet === 8
          ? houseRects[i]
          : sheet === 0
            ? regions[i]
            : [
                (i % n) * edge + 3,
                Math.floor(i / n) * edge + 3,
                edge - 6,
                edge - 6,
              ];
    const t = sheets[sheet].clone();
    textures.add(t);
    const { width, height } = t.image;
    t.repeat.set((flip ? -w : w) / width, h / height);
    t.offset.set((flip ? x + w : x) / width, 1 - (y + h) / height);
    const f = { t, ratio: w / h };
    atlas.set(key, f);
    return f;
  }
  const visible = [],
    actors = [],
    animate = [];
  const upright = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  // A shared soft contact shadow grounds the feet without obscuring the sun shadow.
  const mask = document.createElement("canvas");
  mask.width = mask.height = 96;
  const brush = mask.getContext("2d");
  const fade = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, "#ffffffff");
  fade.addColorStop(0.32, "#ffffffc0");
  fade.addColorStop(0.67, "#ffffff48");
  fade.addColorStop(1, "#ffffff00");
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 96, 96);
  const contact = texture(mask);
  textures.add(contact);
  const shadowShape = new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  function add(x, y, cell, h, casts = false) {
    const material = new T.SpriteMaterial({
      map: cell.t,
      alphaTest: 0.19,
      depthWrite: false,
    });
    const body = new T.Sprite(material);
    body.scale.set(cell.ratio * h, h, 1);
    body.center.set(0.5, 0.04);
    body.position.set(x, 0.04, (y + 0.36) * row);
    const shade = new T.Mesh(
      shadowShape,
      new T.MeshBasicMaterial({
        color: 0x041124,
        transparent: true,
        map:
          villageMaps.has(k) || villageRoom.test(k) || heights.test(k) || field
            ? contact
            : null,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    shade.position.set(x, 0.012, (y + 0.28) * row);
    shade.scale.set(h * cell.ratio * 0.37, 1, h * 0.135);
    scene.add(body, shade);
    let caster;
    if (casts) {
      caster = new T.Mesh(
        upright,
        new T.MeshBasicMaterial({
          map: cell.t,
          alphaTest: 0.42,
          side: T.DoubleSide,
          colorWrite: false,
          depthWrite: false,
        }),
      );
      caster.scale.set(body.scale.x, h, 1);
      caster.position.copy(body.position);
      caster.castShadow = true;
      scene.add(caster);
    }
    const item = { x, y, h, body, shade, caster };
    visible.push(item);
    return item;
  }
  const prop = (x, y, i, h, cast = false) => add(x, y, frame(0, i), h, cast);
  function place(index, x, y, height, width) {
    const cell =
      index >= 32
        ? frame(10, index - 32)
        : index >= 16
          ? frame(9, index - 16)
          : frame(4, index);
    const item = add(x, y, cell, height, true);
    if (villageRoom.test(k)) {
      item.caster.castShadow = false;
      item.shade.scale.set((width ?? item.body.scale.x) * 0.67, 1, 0.45);
      item.shade.material.opacity = 0.64;
    }
    if (width) {
      item.body.scale.x = item.caster.scale.x = width;
      if (!villageRoom.test(k)) item.shade.scale.x = width * 0.37;
    }
    return item;
  }
  function detail(i, x, y, h, w) {
    const item = add(x, y, frame(6, i), h, true);
    if (w) {
      item.body.scale.x = item.caster.scale.x = w;
      item.shade.scale.x = w * 0.34;
    }
    return item;
  }
  const fires = [];
  function fire(x, y) {
    const light = new T.PointLight(0xff9738, 9, 5);
    light.position.set(x, 1.5, (y + 0.25) * row);
    fires.push(light);
    scene.add(light);
  }
  if (k === "1-1") {
    const buildings = texture(residences);
    textures.add(buildings);
    for (const [, x, y, , [left, top, w, h, door]] of courts) {
      const t = buildings.clone();
      textures.add(t);
      t.repeat.set(w / residences.width, h / residences.height);
      t.offset.set(left / residences.width, 1 - (top + h) / residences.height);
      // Keep the door on its trigger even with asymmetric trees and eaves.
      const width = 6;
      const center = x + width * (0.5 - (door - left) / w);
      add(center, y - 0.32, { t, ratio: w / h }, (width * h) / w, true);
    }
    // End the two rows on the existing stone foundations.
    for (const x of [14.5, 30.5]) {
      detail(4, x, 33.35, 1.79);
      detail(15, x, 33.78, 1.03, 2.1);
    }
    for (const x of [21.35, 23.65]) detail(4, x, 16.95, 1.7);
    detail(15, 22.5, 17.35, 1.22, 4);
    place(14, 22.5, 43, 4.5, 6);
    if (store.getState().flags.includes("given")) fire(22.5, 43);
    for (const x of [19.6, 25.4]) prop(x, 42, 6, 1.86, true);
    for (const x of [19.6, 25.4]) detail(15, x, 8, 1.42, 2.55);
    for (const x of [19.4, 25.6]) detail(4, x, 7.5, 1.87);
    detail(6, 7.18, 13.06, 2.7);
    detail(5, 11.65, 13.11, 1.24);
    for (const x of [33.2, 37.8]) {
      detail(7, x, 13.12, 1.66);
      fire(x, 13);
    }
    for (const x of [19, 21, 24, 26])
      for (const y of [24, 27, 30, 33])
        prop(
          x,
          y,
          6,
          x === 21 || x === 24 ? 1.08 : 1.47,
          true,
        ).body.material.color.setScalar(0.78);
    for (const [x, y] of [
      [10, 20],
      [36, 22],
    ]) {
      prop(x, y - 0.45, 2, 3.8, true);
      for (const dx of [-1.6, 1.6]) prop(x + dx, y, 3, 1.47);
    }
    // The eastern garden occupies the walled, impassable rectangle beside the kitchens.
    for (const x of [35, 38.5]) {
      for (const y of [26, 29, 32]) prop(x, y, 2, 3.35, true);
    }
    detail(4, 36, 29, 3.35);
    for (const y of [25, 33])
      for (const x of [35, 36.5, 38]) detail(15, x, y, 1.3, 2.1);
    prop(22.5, 8, 4, 6.4, true);
    prop(9.5, 13, 5, 4.95, true);
    prop(35.5, 13, 5, 4.95, true);
    prop(38, 5, 7, 2.6, true);
    for (const x of [18, 27]) {
      for (const y of [3, 4, 6, 7, 9]) prop(x, y, 3, 1.22);
      for (const y of [5, 8]) prop(x, y, 6, 1.88, true);
    }
    for (const x of [16, 29]) prop(x, 13.28, 6, 1.7, true);
    for (const x of [18.5, 26.5]) prop(x, 21, 11, 2, true);
  }
  if (k === "2-7") {
    const t = texture(aureole());
    textures.add(t);
    for (const x of [8, 13, 18]) {
      const main = x === 13;
      const halo = add(x, 3.65, { t, ratio: 1 }, main ? 3.8 : 3.1);
      halo.body.position.y += main ? 1.05 : 0.9;
      halo.body.material.opacity = main ? 0.95 : 0.68;
      halo.shade.visible = false;
      prop(x, 4, 13, main ? 3.94 : 3.35, true);
      prop(x, 5.6, 14, 2);
    }
    for (const x of [6, 20]) prop(x, 10, 11, 2.45, true);
  }
  let arch;
  if (mouthImage) {
    const t = texture(mouthImage);
    textures.add(t);
    arch = add(6.5, 3.72, { t, ratio: 1.16 }, 3.8, true);
    arch.shade.scale.set(1.45, 1, 0.29);
  }
  if (k === "1-3") place(14, 18.5, 4.75, 2.95, 3.7);
  const lampPoint = data.objects.find((o) => o.id === "灯兽");
  const portals =
    data.sceneId === "vault" ? data.exits.filter((e) => lampTheme(e.to)) : [];
  const ready =
    portals.length === 8 && portals.every((e) => flags.includes(e.to));
  for (const e of portals) {
    const lit = flags.includes(e.to);
    const t = texture(lampMouth(decor, lit, Number(e.to[4])));
    textures.add(t);
    const side = e.x < 16 ? -1 : 1;
    const outer = e.x === 10 || e.x === 23;
    const dx = side * (outer ? 0.19 : -0.19);
    add(e.x + dx, e.y, { t, ratio: 320 / 300 }, 1.84);
    detail(lit ? 6 : 7, e.x + dx + side * 0.68, e.y + 0.12, 0.68);
  }
  const braziers = k === "3-1" ? [11, 22] : [];
  for (const x of braziers) {
    place(15, x, 11, 1.65);
    fire(x, 11);
  }
  // Reserve the feet and the foreground of visible interactions before
  // scattering vegetation, grave markers and rocks.
  const landmarks = data.objects.filter((o) => o.presentation !== "hidden");
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const id = map.tiles[y][x],
        seed = ((x * 157 + y * 227 + x * y * 5) % 113) / 113;
      const wall = map.blocked[y][x] === "1";
      if (landmarks.some((o) => o.x === x && o.y === y)) continue;
      const foreground = landmarks.some(
        (o) => o.y === y - 1 && Math.abs(o.x - x) <= 1,
      );
      if (wall && paths.some((p) => p.style !== "sill" && p.contains(x, y)))
        continue;
      if (field || heights.test(k)) continue;
      if (village) continue;
      if (k === "1-7") {
        if (foreground && wall) {
          prop(x, y, 0, 0.48);
          continue;
        }
        if (wall && [2, 3, 4, 5, 6, 7].includes(id))
          prop(x, y, seed > 0.4 ? 3 : 0, 0.58 + seed * 0.48);
        if ([12, 20, 16, 48].includes(id)) {
          if (id === 20 || seed < 0.43)
            detail(1, x + 0.5, y, id === 20 ? 2.44 : 1.9);
          else place(12, x + 0.5, y, 1.67, 1.65);
        } else if (id === 8 || id === 24)
          add(
            x,
            y,
            frame(6, seed > 0.37 ? 2 : 12, meadowNoise(x, y, 7) > 0.5),
            1.53 + meadowNoise(x, y, 5) * 1.03,
            true,
          );
        else if (id === 9 && x % 2 === 0) prop(x, y, 3, 2);
        continue;
      }
      if (k === "1-2" && id !== 1) {
        const noise = (salt) => meadowNoise(x, y, salt);
        const i = id === 17 ? 1 : id === 15 ? 0 : noise(4) > 0.75 ? 3 : 0;
        // Leave a low fringe in front of visible residents and chests.
        const low = data.objects.some(
          (o) => o.presentation !== "hidden" && o.x === x && o.y === y - 1,
        );
        const fringe = map.tiles[y + 1]?.[x] === 1 && !low;
        const plant = add(
          x + (noise(1) - 0.5) * 0.32,
          y + (noise(2) - 0.5) * 0.38,
          frame(0, i, noise(5) > 0.5),
          low ? 0.65 : (id === 15 ? 0.93 : 1.16) + noise(3) * 0.53,
        );
        plant.y = y - 0.22; // Sort the whole row behind actors on its own tile.
        plant.body.scale.x *= 0.88 + noise(6) * 0.24;
        plant.body.material.color.setScalar(0.65 + noise(7) * 0.35);
        plant.body.material.alphaTest = 0.045;
        if (i !== 3) animate.push(plant);
        if (fringe) {
          const tuft = add(
            x + (noise(8) - 0.5) * 0.86,
            y + 0.24 + noise(9) * 0.24,
            frame(0, 0, noise(10) > 0.5),
            0.36 + noise(11) * 0.44,
          );
          tuft.y = y - 0.21;
          tuft.body.scale.x *= 1.45;
          tuft.body.material.alphaTest = 0.045;
          animate.push(tuft);
        }
      } else if (
        k === "1-1" &&
        id === 50 &&
        !(x >= 19 && x <= 26 && [24, 27, 30, 33].includes(y))
      )
        prop(x, y, 3, y >= 24 && y <= 33 ? 0.73 : 0.97);
      else if (wild && wall) {
        const n = (salt) => meadowNoise(x, y, salt);
        const open = (dx, dy) => map.blocked[y + dy]?.[x + dx] === "0";
        const front = open(0, -1) || foreground;
        const edge = front || open(1, 0) || open(-1, 0) || open(0, 1);
        const px = x + 0.28 * (n(5) - 0.5),
          py = y + 0.22 * (n(6) - 0.5);
        if (
          data.objects.some((o) => o.x === x && o.y === y) ||
          data.exits.some((e) => e.x === x && e.y === y)
        )
          continue;
        if (
          landmarks.some(
            (o) =>
              (o.x === x && o.y === y - 1) ||
              (residents.has(o.id) && o.y === y && Math.abs(o.x - x) === 1),
          )
        ) {
          prop(x, y, cave ? 9 : 0, 0.52);
          continue;
        }
        if (k === "1-3") {
          if (y <= 4 && x >= 17 && x <= 20) continue;
          if (edge || (x % 2 === 0 && y % 2 === 0)) {
            const h = front ? 0.65 + n(9) * 0.48 : 1.9 + n(7) * 1.5;
            const grove = add(
              px,
              py,
              front ? frame(0, n(4) > 0.5 ? 0 : 3) : frame(6, 0, n(4) > 0.5),
              h,
            );
            grove.body.material.color.setScalar(0.68 + 0.32 * n(3));
            animate.push(grove);
            if (edge && !front && n(7) > 0.28)
              prop(px + 0.19, py + 0.24, 0, 0.68 + n(9) * 0.39);
          }
        } else if (cave) {
          if ((y === 11 && braziers.includes(x)) || [62, 63].includes(id))
            continue;
          if (!edge && (theme || id === 10 || n(1) < 0.6)) continue;
          const side = open(-1, 0) || open(1, 0);
          const i = n(2) < 0.45 ? 4 : 3;
          const h = theme
            ? front
              ? 0.42 + n(4) * 0.25
              : open(0, 1)
                ? 1.02 + n(4) * 0.61
                : 0.84 + n(4) * 0.36
            : (front ? 0.45 : 0.96) + n(4) * (front ? 0.28 : 0.56);
          const rock = add(px, py, frame(6, i, n(5) > 0.5), h);
          rock.body.scale.x = theme
            ? (side ? 1.04 : front ? 1.34 : 1.72) + n(7) * 0.34
            : h * 1.24;
          if (side) rock.body.scale.x = Math.min(1.06, rock.body.scale.x);
          rock.body.material.color.setRGB(0.35, 0.42, 0.56);
          if (theme) {
            rock.body.material.rotation = (n(13) - 0.5) * (side ? 0.22 : 0.55);
            rock.body.material.color.multiplyScalar(0.28 + n(10) * 0.56);
            const shrineEdge =
              y === lampPoint.y - 1 && Math.abs(x - lampPoint.x) === 2;
            if (shrineEdge || n(8) < 0.085) {
              const mineral = add(
                px,
                py + 0.14,
                frame(6, theme[0], n(9) > 0.5),
                shrineEdge ? 0.94 : 0.32 + n(7) * 0.37,
              );
              mineral.body.material.color.setScalar(
                flags.includes(data.sceneId) ? 0.95 : 0.55,
              );
            }
          }
        } else {
          if (k === "1-4" && x <= 6) {
            if (x < 4 && ((y >= 3 && y <= 5) || y === 7)) continue;
            if (y === 6 || (x < 4 && y === 8)) {
              add(
                px,
                py,
                frame(6, 3, n(3) < 0.5),
                0.65 + n(4) * 0.36,
              ).body.scale.x = 1.47;
              continue;
            }
          }
          if (k === "1-6" && x >= 5 && x <= 8 && y <= 4) continue;
          if (k === "1-4" && x >= 10 && x <= 21 && y <= 7) {
            if ((x === 10 || x === 21) && y <= 3)
              add(x, y, frame(6, 3, x === 21), 1.75 + n(2));
            continue;
          }
          if (!edge && n(8) < 0.57) continue;
          const pine = !front && n(4) < 0.13;
          const cell = pine
            ? frame(6, 2, n(2) < 0.5)
            : n(2) < 0.65
              ? frame(6, 3, n(3) < 0.5)
              : frame(0, n(4) < 0.45 ? 9 : 1);
          const h = pine
            ? 2.45 + n(9)
            : front
              ? 0.74 + n(2) * 0.42
              : 1.16 + n(1) * 1.08;
          const rock = add(px, py, cell, h, pine);
          rock.body.material.color.setScalar(0.7 + n(6) * 0.3);
        }
      } else if (k === "1-8" && (x === 2 || x === 7) && y % 6 === 0)
        prop(x, y, 6, 1.9, true);
    }
  // Raised rails follow the outside edge of the original three-tile deck.
  const wood = texture(mats);
  textures.add(wood);
  wood.offset.set(0.53, 0.05);
  wood.repeat.set(0.42, 0.14);
  const timber = new T.MeshStandardMaterial({
    map: wood,
    color: 0xffdbab,
    roughness: 0.85,
  });
  const behindCounter = (o) => k === "2-9" && o.y === 9;
  // Keep the two characters distinct in a head-on conversation without
  // moving the interactive tile. The sprite, shadow and name track together.
  function displayX(o, pos) {
    if (o.interact === "market") return 11.5;
    if (!residents.has(o.id)) return o.x;
    const front = clamp(2 - Math.abs(pos.y - o.y), 0, 1);
    const centered = clamp(1 - Math.abs(pos.x - o.x), 0, 1);
    return o.x + 0.74 * front * centered;
  }
  const displayY = (o) => (o.interact === "market" ? 10.4 : o.y);
  const counterInset = 0.85;
  const shopWood = k === "2-9" && {
    base: new T.MeshStandardMaterial({ color: 0x853e29 }),
    top: new T.MeshStandardMaterial({
      map: wood,
      color: 0xffbc93,
      emissive: 0x501e0c,
      roughness: 0.8,
    }),
    trim: new T.MeshStandardMaterial({ color: 0xe1a454 }),
  };
  function beam(x, z, w, h, d, altitude) {
    const mesh = new T.Mesh(
      new T.BoxGeometry(w, h, d * row),
      shopWood
        ? altitude
          ? shopWood.top
          : w < 0.1
            ? shopWood.trim
            : shopWood.base
        : timber,
    );
    mesh.position.set(x, altitude + h / 2, z * row);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  if (village) {
    dressVillage(village, flags, {
      house: ({ x, foot, hall, sprite }) => {
        const item = add(
          x,
          foot,
          hall ? frame(0, 5) : frame(8, sprite),
          hall ? 3.4 : 2.55,
        );
        item.body.scale.x = hall ? 5.1 : 3.38;
        return item;
      },
      goods: (index, ...args) => place(16 + index, ...args),
      fence: (x, y) => place(46, x, y, 1.08, 3.06),
      prop,
      beam,
      noise: meadowNoise,
    });
  }
  if (k === "1-11" || k === "1-10") {
    const vertical = k === "1-11";
    for (const side of [-1, 1]) {
      const edge = vertical ? 4.5 + side : 4 + side * 0.54;
      if (vertical) beam(edge, 19.5, 0.1, 0.11, 40, 0.51);
      else beam(19.5, edge, 40, 0.11, 0.1, 0.51);
      for (let i = 1; i < 40; i += 3)
        beam(vertical ? edge : i, vertical ? i : edge, 0.16, 0.72, 0.16, 0);
    }
  }
  if (heights.test(k) && !["1-10", "1-11"].includes(k)) approaches(data, beam);
  if (heights.test(k)) dressHighland(map, data, prop, detail, meadowNoise);
  if (field)
    fieldProps(map, data, field, prop, detail, place, beam, meadowNoise);
  if (data.sceneId === "foolRetreat") {
    add(8.75, 6.08, frame(8, 2), 3.1, true);
    for (const y of [5.25, 6.35]) beam(6.25, y, 0.15, 0.65, 0.15, 0);
    beam(6.25, 5.8, 0.1, 0.12, 1.25, 0.43);
  }

  if (inside) furnish(k, data.sceneId, place, prop, beam, fire, detail);
  if (k === "1-4") {
    for (const y of [3.55, 6.45]) {
      const bank = map.blocked[y < 5 ? 3 : 7];
      for (let x = 9; x <= 22; x++) {
        if (bank[x] !== "1") continue;
        if (x === 9 || x === 22 || bank[x - 1] === "0" || bank[x + 1] === "0")
          prop(x, y, 15, 1.24);
        beam(x, y, 0.115, 0.63, 0.115, 0);
        beam(x, y, 1, 0.11, 0.12, 0.45);
      }
    }
  }
  if (k === "1-8") {
    for (const x of [3.42, 5.58]) {
      // Recess the rail around the bridge keeper's station.
      if (x > 5) {
        beam(x, 1.75, 0.14, 0.12, 4.5, 0.5);
        beam(6.48, 5, 0.14, 0.12, 2, 0.5);
        for (const y of [4, 6]) {
          beam(6.03, y, 1.04, 0.12, 0.14, 0.5);
          beam(6.48, y, 0.23, 0.8, 0.23, 0);
        }
        beam(x, 27.75, 0.14, 0.12, 43.5, 0.5);
      } else beam(x, 24.5, 0.14, 0.12, 50, 0.5);
      for (let i = 0; i < 50; i += 2) beam(x, i, 0.23, 0.8, 0.23, 0);
    }
  }
  const noteCanvas = document.createElement("canvas");
  noteCanvas.width = noteCanvas.height = 96;
  const ink = noteCanvas.getContext("2d");
  ink.fillStyle = "#563216";
  ink.fillRect(41, 31, 14, 62);
  ink.fillStyle = "#bb8847";
  ink.fillRect(9, 18, 78, 48);
  ink.strokeStyle = "#41261a";
  ink.lineWidth = 4;
  ink.strokeRect(9, 18, 78, 48);
  ink.fillStyle = "#fce4a6";
  ink.fillRect(26, 10, 43, 52);
  ink.fillStyle = "#863b25";
  for (const x of [36, 46, 56]) ink.fillRect(x, 19, 4, x === 36 ? 19 : 30);
  const note = texture(noteCanvas);
  textures.add(note);
  const cursor = document.createElement("canvas");
  cursor.width = cursor.height = 128;
  const c = cursor.getContext("2d");
  c.fillStyle = "#aeffeb";
  c.shadowColor = "#2dfff8";
  c.shadowBlur = 16;
  for (const dir of [-1, 1]) {
    c.beginPath();
    c.ellipse(64 + dir * 22, 56, 16, 34, dir * 0.78, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(64 + dir * 16, 88, 11, 18, -dir * 0.78, 0, Math.PI * 2);
    c.fill();
  }
  c.shadowColor = "#ffbc32";
  c.shadowBlur = 8;
  for (const side of [-1, 1]) {
    for (const [x, y, r] of [
      [37, 38, 6],
      [26, 52, 4],
      [20, 91, 4],
    ]) {
      c.beginPath();
      c.arc(64 + side * x, y, r, 0, Math.PI * 2);
      c.fillStyle = "#ffe279";
      c.fill();
    }
  }
  const butterfly = texture(cursor);
  textures.add(butterfly);
  const lamp = lampPoint ?? data.objects.find((o) => o.id === "伏魔剑");
  // The eight guardian frames follow the chapter battle roster.
  const guardian =
    lamp?.id === "灯兽" ? frame(1, 3 + Number(data.sceneId.slice(4))) : null;
  const flame = new T.PointLight(0xff9739, 0, 7);
  if (lamp) {
    flame.position.set(lamp.x, 1.45, lamp.y * row);
    scene.add(flame);
  }
  const halos = [];
  function halo(x, y, h, r, color, source = null) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: contact,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    sprite.position.set(x, h, y * row);
    sprite.scale.setScalar(r);
    sprite.renderOrder = 9000;
    scene.add(sprite);
    halos.push({ sprite, source });
  }
  for (const e of portals) {
    if (!flags.includes(e.to)) continue;
    halo(
      e.x + (e.x < 16 ? -1 : 1) * (e.x === 10 || e.x === 23 ? 0.87 : 0.49),
      e.y,
      0.49,
      0.95,
      0xffa237,
    );
    if (ready) halo(e.x, e.y, 0.04, 0.75, 0xffbb4b, e);
  }
  if (guardian && flags.includes(data.sceneId))
    halo(lamp.x, lamp.y, 1.7, 2.5, 0xffab32);
  if (ready) halo(lamp.x, lamp.y, 1.9, 1.8, 0xffd572);
  if (k === "1-2") {
    for (const { shade, h } of visible) {
      shade.material.map = contact;
      shade.material.opacity = 0.45;
      shade.scale.set(h * 0.66, 1, h * 0.24);
    }
  }
  function groundFeet({ shade, h }) {
    shade.material.map = contact;
    shade.material.opacity = 0.58;
    shade.scale.set(h * 0.29, 1, h * 0.105);
  }

  const player = add(view.position.x, view.position.y, frame(2, 0), 1.82, true);
  groundFeet(player);
  // Mei appears when she speaks, before joining the party. This is a
  // dialogue pose only, never a second NPC or a collision on the map.
  const arrival = village?.yard && add(11, 7.62, frame(7, 0), 1.72, true);
  if (arrival) groundFeet(arrival);
  // A second pass restores the hero only within the opaque silhouette.
  // Uncovered pixels retain the same color, including the surrounding canopy.
  const silhouette = new T.Sprite(player.body.material.clone());
  silhouette.center.copy(player.body.center);
  silhouette.scale.copy(player.body.scale);
  silhouette.material.opacity = 0.76;
  silhouette.material.alphaTest = 0.19 * 0.76;
  silhouette.renderOrder = 8999;
  scene.add(silhouette);
  // Give the two roadside objects room above a north-facing player.
  // The visual anchor, pointer target and label move together.
  const roadsideLift = (o) =>
    data.sceneId === "outskirts" && o.presentation === "note" ? 0.86 : 0;
  function populate() {
    function showActor({ body, shade, caster }, shown) {
      body.visible = shade.visible = shown;
      if (caster) caster.visible = shown;
    }
    for (const a of actors) showActor(a.item, false);
    for (const o of store.getState().scene.objects) {
      if (o.presentation === "hidden") continue;
      const old = actors.find((a) => a.o.id === o.id);
      if (old) {
        showActor(old.item, true);
        continue;
      }
      const id = o.id;
      const person = residents.get(id);
      const f =
        o.interact === "patrol"
          ? basket
          : o.id === "里程碑"
            ? milestone
            : person
              ? frame(...person, directions.get(id))
              : o.presentation === "note"
                ? { t: note, ratio: 1 }
                : id.startsWith("宝箱")
                  ? frame(0, 12)
                  : id === "青蝶"
                    ? { t: butterfly, ratio: 1 }
                    : id === "伏魔剑"
                      ? frame(1, 15)
                      : id === "灯兽"
                        ? frame(0, 11)
                        : id.startsWith("机关")
                          ? frame(0, 6)
                          : id.includes("石")
                            ? frame(0, 8)
                            : frame(1, 3);
      const item = add(
        o.x,
        o.y,
        f,
        o.id === "里程碑"
          ? 0.78
          : o.interact === "patrol"
            ? 0.88
            : o.presentation === "note"
              ? 0.8
              : id.startsWith("宝箱")
                ? 0.82
                : id === "青蝶"
                  ? 0.88
                  : id.startsWith("弟子")
                    ? 1.13
                    : (person?.[0] === 7 || person?.[0] === 10) && id !== "东东"
                      ? 1.63
                      : person && person[0] !== 1
                        ? 1.52
                        : 1.78,
        true,
      );
      if (roadsideLift(o)) {
        for (const part of [item.body, item.caster, item.shade])
          part.position.z -= roadsideLift(o) * row;
      }
      if (id === "药方") {
        item.body.position.y = item.caster.position.y = 0.59;
      }
      if (person) groundFeet(item);
      if (o.interact === "market") {
        // The interaction tiles lie at the counter's north edge.
        // Place the shopkeeper south of them on the staff side.
        item.y = displayY(o);
        for (const part of [item.body, item.caster, item.shade]) {
          part.position.x = displayX(o, view.position);
          part.position.z += (item.y - o.y) * row;
        }
      }
      if (person && behindCounter(o)) {
        for (const part of [item.body, item.caster, item.shade])
          part.position.z -= counterInset * row;
      }
      if (k === "2-7" && id.startsWith("弟子"))
        item.body.material.color.setHex(o.y % 2 ? 0xe5ebff : 0xffebce);
      actors.push({ o, person, item });
    }
  }
  populate();
  const particles = new T.InstancedMesh(
    new T.OctahedronGeometry(0.027),
    new T.MeshBasicMaterial({
      color:
        theme?.[1] ?? (cave ? 0xffc585 : k === "1-7" ? 0xc6e4ef : 0xffedab),
    }),
    96,
  );
  particles.visible = !villageRoom.test(k);
  particles.frustumCulled = false;
  scene.add(particles);
  const dot = new T.Object3D();
  const route = walk(store),
    steps = stride(view.position);
  const unsub = store.subscribe((s, prev) => {
    if (s.scene.sceneId !== data.sceneId) return;
    if (s.flags !== prev.flags) {
      populate();
      refreshCursor();
    }
    if (s.view.position !== prev.view.position)
      steps.enqueue(s.view.position, s.view.facing);
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let raf,
    last = performance.now(),
    cx = 0,
    cy = 0,
    span = 0,
    zoom = 1;
  const serviceTiles = data.objects.flatMap((o) =>
    o.solid ? (o.interactionPoints ?? []) : [],
  );
  function locate(e) {
    const r = canvas.getBoundingClientRect(),
      scale = r.height / span;
    const x = cx + (e.clientX - r.left - r.width / 2) / scale,
      y = cy + (e.clientY - r.top - r.height / 2) / scale;
    const obj = actors.find(
      ({ o, item }) =>
        item.body.visible &&
        Math.abs(
          (village || villageRoom.test(k) ? item.body.position.x : o.x) - x,
        ) < 0.49 &&
        y >
          displayY(o) -
            roadsideLift(o) -
            item.h +
            (o.interact === "market" ? 0.28 : 0.44) &&
        y < displayY(o) - roadsideLift(o) + 0.48,
    );
    const service = serviceTiles.find(
      (p) => p.x === Math.round(x) && p.y === Math.round(y),
    );
    return { obj, x, y, service };
  }
  function pick(e) {
    const { obj, x, y, service } = locate(e);
    route.go(
      service ?? obj?.o ?? { x: Math.round(x), y: Math.round(y) },
      !!(obj || service),
    );
  }
  canvas.addEventListener("click", pick);
  let pointer;
  function refreshCursor() {
    const chest = pointer && locate(pointer).obj?.o.id.startsWith("宝箱");
    canvas.classList.toggle("lootCursor", !!chest);
  }
  canvas.addEventListener("pointermove", (e) => {
    pointer = { clientX: e.clientX, clientY: e.clientY };
    refreshCursor();
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = undefined;
    refreshCursor();
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom = clamp(zoom + Math.sign(e.deltaY) * 0.08, 0.7, 1.45);
    },
    { passive: false },
  );
  const labels = document.createElement("div");
  labels.className = "mapLabels";
  host.append(labels);
  const markers = [];
  function label(p, name, npc) {
    const b = document.createElement("button");
    const sign = k === "1-1" && !npc && signs.get(p.to);
    if (sign) {
      b.className = "palaceSign" + (sign.main ? " mainSign" : "");
      b.setAttribute("aria-label", name);
      b.title = name;
    } else if (inside || k === "1-1") {
      b.className = npc ? "residentName" : "wayOut";
    }
    const portal = data.sceneId === "vault" && lampTheme(p.to);
    const archSign = arch && p.to === "vault";
    const sealed = archSign && flags.includes("sword");
    if (portal) {
      b.className = "caveGate";
      b.dataset.lit = String(flags.includes(p.to));
      b.setAttribute(
        "aria-label",
        name + (flags.includes(p.to) ? " 已点亮" : " 未点亮"),
      );
    } else if (sealed) {
      b.className = "sealedGate";
      b.disabled = true;
      name = "洞口已封";
    } else if (archSign) {
      b.className = "archSign";
    } else if (wild) {
      b.className = npc ? "residentName" : "wayOut";
      if (p.id === "灯兽") {
        name = flags.includes(data.sceneId) ? "莲灯已亮" : "灯兽";
        b.classList.toggle("kindled", flags.includes(data.sceneId));
      }
      if (/^宝箱[0-9]+$/.test(name)) name = "宝箱";
    }
    const guide = !npc && exitGuide(data, p);
    if (villageMaps.has(k) && !npc && onReady.isRoom(p.to)) {
      b.classList.add("villageDoor");
      if (p.to === "smith" || p.to === "market") b.dataset.shop = p.to;
      if (p.to === "cai" && !flags.includes("F206")) name += " · 闭门";
    }

    if (
      guide &&
      !sign &&
      !portal &&
      !archSign &&
      p.to !== data.sceneId &&
      !onReady.isRoom(p.to)
    ) {
      b.dataset.direction = guide.dir;
      b.classList.add("travel");
    }
    const closed = p.to && exitLocked(p, flags);
    if (village?.town && p.to === "south")
      name = closed ? "村南" : "往毒瘴林";
    if (closed) {
      name += " · 未开放";
      b.classList.add("closedRoad");
    }
    if (inside && guide) {
      b.classList.add("courtReturn");

      name = "返回" + name;
      b.setAttribute("aria-label", name);
    }
    if (archSign && !sealed) {
      b.setAttribute("aria-label", name);
    } else b.textContent = sign ? sign.text : name;
    const action = npc && pickupAction(p);
    if (action === "开启") {
      b.classList.add("lootCursor");
      if (cave) b.classList.add("caveLoot");
    }
    b.hidden = true;
    b.onclick = () => {
      if (!guide) return route.go(p, npc);
      const pos = store.getState().view.position;
      const distance = (e) => Math.abs(e.x - pos.x) + Math.abs(e.y - pos.y);
      route.go(
        guide.cells.reduce((best, e) =>
          distance(e) < distance(best) ? e : best,
        ),
        false,
      );
    };
    labels.append(b);
    markers.push({ b, p, npc, action, sign, guide, archSign, gate: !!portal });
  }
  for (const { o } of actors)
    if (!/^(游人|弟子|落石|挡路石|机关门17)/.test(o.id))
      label(o, o.id.replace("16", ""), true);
  const stairs = data.objects.find((o) => o.interact === "descent");
  if (stairs) label(stairs, "下山 · 忘忧村", true);
  const destinations = new Set();
  for (const e of [...data.exits, ...data.triggers]) {
    const id = e.to ?? "end";
    if (destinations.has(id)) continue;
    destinations.add(id);
    label(
      e,
      id === "end"
        ? data.sceneId === "miasma"
          ? "瘴气"
          : data.sceneId === "cityRoad"
            ? "石梦城"
            : "下山"
        : id === data.sceneId
          ? "传送"
          : onReady.nameOf(id),
      false,
    );
  }
  onReady.go(route.go);
  const observer = new ResizeObserver(() =>
    renderer.setSize(host.clientWidth, host.clientHeight, false),
  );
  observer.observe(host);
  // Only mark the actual arrival, never suggest a new portal on the lower shelf.
  const landing =
    data.sceneId === "vault" &&
    Object.entries(data.spawns).find(
      ([id, p]) =>
        id.startsWith("lamp") &&
        p.x === view.position.x &&
        p.y === view.position.y,
    );
  let ripple;
  const entered = performance.now();
  if (landing && !reduced.matches) {
    const [id, p] = landing;
    ripple = new T.Mesh(
      new T.RingGeometry(0.56, 0.6, 48),
      new T.MeshBasicMaterial({
        color: lampTheme(id.split("_")[0])[1],
        transparent: true,
        depthWrite: false,
      }),
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(p.x, 0.026, p.y * row);
    scene.add(ripple);
  }
  // Only the post-battle dialogue owns the effect. Loading an exploration
  // save goes directly to the settled rubble, without replaying the fall.
  const pulled = flags.includes("sword");
  const blade = actors.find((a) => a.o.id === "伏魔剑")?.item;
  const rocks = actors
    .filter((a) => a.o.id.startsWith("落石"))
    .map((a) => a.item);
  let effect =
    pulled && blade
      ? drawSword(scene, blade, portals, row, contact)
      : pulled && arch && rocks.length
        ? collapse(scene, rocks, add, frame, contact, row)
        : null;
  let effectAge = 0;
  function render(now) {
    raf = requestAnimationFrame(render);
    if (document.hidden || now - last < 15) return;
    const dt = Math.min(100, now - last);
    last = now;
    route.tick(now);
    const s = store.getState();
    if (s.scene.sceneId !== data.sceneId) return;
    const t = reduced.matches ? 0 : now * 0.001;
    if (ripple?.visible) {
      const age = clamp((now - entered) / 1450, 0, 1);
      ripple.visible = age < 1 && !reduced.matches;
      ripple.scale.setScalar(0.84 + age * 0.72);
      ripple.material.opacity = 0.82 * (1 - age);
    }
    for (const { sprite, source } of halos) {
      if (source) {
        const u = reduced.matches ? 0.6 : 1 - ((t * 0.57) % 1) * 0.78;
        sprite.position.set(
          lamp.x + (source.x - lamp.x) * u,
          0.04,
          (lamp.y + (source.y - lamp.y) * u) * row,
        );
        sprite.material.opacity = 0.85;
      } else sprite.material.opacity = 0.46 + 0.09 * Math.sin(t * 5);
    }
    const pos = steps.advance(dt * 1.62 * mountainWalkSpeed, reduced.matches);
    const dir = pos.facing ?? s.view.facing;
    const pose = frame(
      2,
      (dir === "up" ? 6 : dir === "down" ? 3 : 0) +
        (pos.t === 1 ? 0 : 1 + (pos.index % 2)),
      dir === "left",
    );
    player.body.material.map = player.caster.material.map = pose.t;
    player.body.position.set(
      pos.x,
      0.06 + 0.055 * Math.sin(pos.t * Math.PI),
      (pos.y + 0.44) * row,
    );
    player.caster.position.copy(player.body.position);
    player.shade.position.set(pos.x, 0.015, (pos.y + 0.28) * row);

    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    const oldX = cx,
      oldY = cy,
      oldSpan = span;
    span =
      (field && /^1-(2[678]|30)$/.test(k)
        ? 15
        : /^1-1[6-9]$/.test(k)
          ? 16.8
          : /^1-1[3-5]$/.test(k)
            ? 14.5
            : 10.7) * zoom;
    if (villageRoom.test(k))
      span =
        {
          "2-10": 17.35,
          "2-11": 15.25,
          "2-12": 14.25,
          "2-13": 14.25,
          "2-14": 10.5,
          "2-15": 16.4,
          "2-16": 11.7,
          "2-17": 12.55,
        }[k] * zoom;
    const width = span * aspect;
    const follow = (x, n, d) =>
      n <= d ? (n - 1) / 2 : clamp(x, d / 2 - 0.5, n - 0.5 - d / 2);
    cx = follow(pos.x, map.width, width);
    const headroom = k === "1-1" ? clamp((14 - pos.y) * 0.3, 0, 1.4) : 0;
    cy = follow(pos.y - 0.6 - headroom, map.height, span);
    if (/^2-1[015]$/.test(k))
      cy = Math.max(
        cy - clamp((pos.y - 9) * 0.37, 0, 2.5),
        pos.y + 1.78 - span / 2,
      );
    if (data.sceneId === "cityRoad") cy -= clamp((8 - pos.y) * 0.4, 0, 1.6);
    if (pointer && (cx !== oldX || cy !== oldY || span !== oldSpan))
      refreshCursor();
    Object.assign(camera, {
      left: -width / 2,
      right: width / 2,
      top: span / 2,
      bottom: -span / 2,
    });
    camera.position.set(
      cx,
      40 * Math.sin(pitch),
      cy * row + 40 * Math.cos(pitch),
    );
    camera.lookAt(cx, 0, cy * row);
    camera.updateProjectionMatrix();
    sun.position.set(cx - 9 + Math.sin(t * 0.23) * 2, 16, cy * row - 8);
    sun.target.position.set(cx, 0, cy * row);
    glow.position.set(pos.x, 2.2, pos.y * row);
    glow.intensity = (cave ? 23 : 8) + Math.sin(4 * t) * 1.4;
    fires.forEach(
      (light, i) =>
        (light.intensity =
          10 + Math.sin(6 * t + i) * 1.15 + Math.sin(13 * t + i) * 0.7),
    );
    if (arrival) {
      const { panel } = s.view;
      const speaking =
        panel.mode === "dialogue" &&
        panel.eventId === "commission" &&
        ["mei", "joined", "notice"].includes(panel.nodeId);
      arrival.body.visible =
        arrival.caster.visible =
        arrival.shade.visible =
          speaking;
      if (speaking) {
        const right = pos.x < 12;
        arrival.body.position.x =
          arrival.caster.position.x =
          arrival.shade.position.x =
            right ? 13.25 : 10.98;
        arrival.body.material.map = arrival.caster.material.map = frame(
          7,
          0,
          right,
        ).t;
      }
    }
    for (const a of visible) {
      if (a === player || !a.body.visible) continue;
      a.body.renderOrder = 100 + Math.round(a.y * 100);
    }
    silhouette.position.copy(player.body.position);
    silhouette.material.map = pose.t;
    player.body.renderOrder = 101 + Math.round(pos.y * 100);
    for (const a of animate)
      a.body.material.rotation = 0.027 * Math.sin(1.4 * t + a.x * 0.75 + a.y);
    for (const { o, item, person } of actors) {
      if (person) {
        if (village || villageRoom.test(k)) {
          const x = displayX(o, pos);
          item.body.position.x =
            item.caster.position.x =
            item.shade.position.x =
              x;
        }
        // A speaker one row in front should remain readable.
        item.body.material.opacity = 1;
        const talking =
          s.view.panel.mode === "dialogue" &&
          Math.abs(s.view.position.x - o.x) +
            Math.abs(s.view.position.y - o.y) <=
            1;
        const flipped = !talking
          ? directions.get(o.id)
          : person[0] === 7
            ? pos.x < item.body.position.x
            : person[0] === 10
              ? pos.x > item.body.position.x
              : s.view.position.x > o.x ||
                (s.view.position.x === o.x && s.view.position.y < o.y);
        const portrait = frame(...person, flipped);
        item.body.material.map = item.caster.material.map = portrait.t;
        item.body.material.rotation = talking
          ? 0.12 * Math.sign(s.view.position.x - o.x)
          : 0;
      }
      const lit = s.flags.includes(o.interact);
      if (guardian && o === lamp) {
        const cell = lit ? frame(6, 6) : guardian;
        item.body.material.map = item.caster.material.map = cell.t;
        item.body.scale.x = item.caster.scale.x = cell.ratio * item.h;
      }
      item.body.material.color.set(
        s.blocker === o.id
          ? 0xffdb76
          : o.id === "灯兽" && !lit
            ? 0xdce6ff
            : 0xffffff,
      );
      if (o === lamp)
        flame.intensity =
          lit || ready ? 30 + 4 * Math.sin(7 * t) : o.id === "伏魔剑" ? 12 : 0;
      if (o.id === "青蝶") {
        item.body.position.y = 0.7 + 0.18 * Math.sin(3 * t);
        item.body.scale.x = 0.55 + 0.32 * Math.sin(14 * t);
      }
    }
    for (const { b, p, npc, action, sign, guide, archSign, gate } of markers) {
      if (archSign) {
        // 题字已绘入岩壁，点击区对准刻字，封洞提示放在下方。
        const { position, scale, center } = arch.body;
        const dx = position.x - cx;
        const anchor = b.disabled ? 0.4 : 0.71;
        const dy = position.z / row - (anchor - center.y) * scale.y - cy;
        b.hidden =
          s.view.panel.mode !== "explore" ||
          Math.abs(dx) > width / 2 + scale.x * 0.31 ||
          Math.abs(dy) > span / 2 + 0.42;
        if (b.hidden) continue;
        b.style.left = 50 + (100 * dx) / width + "%";
        b.style.top = 50 + (100 * dy) / span + "%";
        if (!b.disabled) {
          b.style.width = (62 * scale.x) / width + "%";
          b.style.height = (21 * scale.y) / span + "%";
        }
        continue;
      }
      if (guide && !sign && !gate) {
        const dx = guide.x - cx,
          dy = (k === "1-4" && p.to === "ridge" ? 4 : guide.y) - cy;
        b.hidden =
          s.view.panel.mode !== "explore" ||
          Math.abs(dx) > width / 2 ||
          Math.abs(dy) > span / 2;
        if (b.hidden) continue;
        if (b.classList.contains("villageDoor")) {
          b.style.left = `clamp(68px, ${50 + (100 * dx) / width}%, calc(100% - 68px))`;
          const roof =
            guide.dir === "south"
              ? dy + 0.87
              : dy - (p.to === "bedroom" ? 2.65 : 1.91);
          b.style.top = `clamp(18px, ${50 + (100 * roof) / span}%, calc(100% - 18px))`;
          continue;
        }
        const south = guide.dir === "south";
        const northOffset = villageRoom.test(k) ? -1.06 : -0.6;
        const shift =
          guide.dir === "west" ? -56 : guide.dir === "east" ? 56 : 0;
        b.style.left = `clamp(64px, calc(${50 + (100 * dx) / width}% + ${shift}px), calc(100% - 64px))`;
        b.style.top = `clamp(22px, ${50 + (100 * (dy + (south ? 0.45 : guide.dir === "north" ? northOffset : 0))) / span}%, calc(100% - 22px))`;
        b.style.setProperty(
          "--threshold",
          (host.clientHeight * guide.cells.length) / span + "px",
        );
        continue;
      }
      if (sign) {
        const dy = sign.y - cy,
          dx = sign.x - cx;
        const atEdge = dy < -span / 2 + 0.36;
        b.hidden =
          s.view.panel.mode !== "explore" ||
          Math.abs(dx) > width / 2 - 0.55 ||
          dy > span / 2 - 0.25 ||
          p.y - cy < -span / 2;
        if (b.hidden) continue;
        b.classList.toggle("atEdge", atEdge);
        b.style.left = 50 + (100 * dx) / width + "%";
        b.style.top = atEdge ? "20px" : 50 + (100 * dy) / span + "%";
        b.style.fontSize = clamp((sign.main ? 20 : 15) / zoom, 12, 24) + "px";
        continue;
      }
      const lift = gate
        ? p.y === 14 || p.y === 9
          ? -0.32
          : 1.65
        : p.id === "灯兽"
          ? 1.84
          : action || p.presentation === "note"
            ? 0.95 + roadsideLift(p)
            : npc
              ? 1.56 + (behindCounter(p) ? counterInset : 0)
              : 0.1;
      b.hidden =
        Math.abs(p.x - cx) > width / 2 - 0.25 ||
        (gate
          ? Math.abs(p.y - cy) > span / 2
          : Math.abs(p.y - cy - lift) > span / 2 - 0.25) ||
        s.view.panel.mode !== "explore" ||
        (npc && !s.scene.objects.some((o) => o.id === p.id));
      if (b.hidden) continue;
      const overlap =
        Math.abs(pos.x - p.x) < 0.85 &&
        Math.abs(pos.y - p.y + (npc ? 1 : 0.1)) < 1;
      if (gate || (cave && action === "开启")) {
        if (!gate)
          b.hidden = Math.abs(pos.x - p.x) + Math.abs(pos.y - p.y) > 2.5;
        b.style.fontSize = clamp(14 / zoom, 11, 16) + "px";
        b.style.left = 50 + (100 * (p.x - cx)) / width + "%";
        const top = 50 + (100 * (p.y - cy - lift)) / span;
        b.style.top = gate
          ? `clamp(18px, ${top}%, calc(100% - 18px))`
          : top + "%";
        continue;
      }
      if (npc && (village || villageRoom.test(k))) {
        const px = displayX(p, pos),
          dx = px - cx;
        const dy = displayY(p) - cy - lift;
        const nearFace =
          Math.abs(((px - pos.x) * host.clientHeight) / span) <
            (p.id?.length > 2 ? 56 : 40) &&
          Math.abs(((cy + dy - pos.y + 0.83) * host.clientHeight) / span) < 48;
        const shift = nearFace
          ? p.id === "药方" || px < pos.x || dx > width / 2 - 2
            ? -62
            : 62
          : 0;
        b.style.left =
          "clamp(56px,calc(" +
          (50 + (100 * dx) / width) +
          "% + " +
          shift +
          "px),calc(100% - 56px))";
        b.style.top =
          "clamp(18px," + (50 + (100 * dy) / span) + "%,calc(100% - 18px))";
        b.classList.toggle("marked", s.blocker === p.id);
        continue;
      }
      b.style.marginLeft =
        npc && behindCounter(p)
          ? p.x === 10
            ? "-18px"
            : "10px"
          : overlap
            ? p.x < cx
              ? "62px"
              : "-62px"
            : "0px";
      b.classList.toggle(
        "marked",
        s.blocker === p.id ||
          (p.to !== data.sceneId && s.flags.includes(p.to)) ||
          s.flags.includes(p.interact),
      );

      const margin = npc ? 5 : 6;
      b.style.left =
        "clamp(" +
        margin +
        "em," +
        (50 + (100 * (p.x - cx)) / width) +
        "%,calc(100% - " +
        margin +
        "em))";
      b.style.top = 50 + (100 * (p.y - cy - lift)) / span + "%";
    }
    if (particles.visible) {
      for (let i = 0; i < 96; i++) {
        dot.position.set(
          cx + Math.sin(i * 34.72 + t * 0.07) * width * 0.56,
          1.3 + Math.sin(t + i * 0.84),
          cy * row + ((i * 13.37 + t * 0.22) % 15) - 7.5,
        );
        dot.scale.setScalar(0.75 + 0.63 * Math.sin(i + 2 * t));
        dot.updateMatrix();
        particles.setMatrixAt(i, dot.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    }
    if (effect) {
      if (reduced.matches || view.panel.mode !== "dialogue") effectAge = 3;
      else if (!host.dataset.rewards) effectAge += Math.min(dt, 66) / 1000;
      effect(effectAge);
      if (effectAge >= 2.5) effect = null;
    }
    renderer.render(scene, camera);
    // Read WebGL before the compositor clears the drawing buffer.
    if (
      pos.t === 1 &&
      pos.x === s.view.position.x &&
      pos.y === s.view.position.y
    )
      s.onSceneFrame(canvas);
  }
  raf = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    unsub();
    route.destroy();
    onReady.go(null);
    labels.remove();
    canvas.remove();
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    particles.dispose();
    sun.shadow.dispose();
    for (const t of [...textures, ...sheets]) t?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
