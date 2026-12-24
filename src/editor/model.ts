import Ajv from "ajv";
import schema from "virtual:content-schema";
import type { ContentPack, Point, SceneDef, MapDef } from "../content/types";
import { validate } from "../content/validate";
const structure = new Ajv({
  strict: false,
  ownProperties: true,
}).compile<ContentPack>(schema);
export function checkPack(raw: unknown) {
  if (!structure(raw)) {
    const e = structure.errors![0];
    throw Error(e.instancePath + " " + e.message);
  }
  validate(raw);
  return raw;
}
export function blank(
  pack: ContentPack,
  id: string,
  name: string,
  width: number,
  height: number,
) {
  if (
    !/^[a-zA-Z0-9._-]+$/.test(id) ||
    pack.scenes.some((s) => s.sceneId === id) ||
    pack.maps.some((m) => m.mapId === id)
  )
    throw Error("请填写唯一英文标识，可包含数字、点、下划线和短横线");
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 3 ||
    width > 9 ||
    height < 3 ||
    height > 5
  )
    throw Error("当前画面支持宽 3–9 格、高 3–5 格");
  const spawn = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  pack.maps.push({
    mapId: id,
    width,
    height,
    blocked: Array.from({ length: height }, (_, y) =>
      y === 0 || y === height - 1
        ? "1".repeat(width)
        : "1" + "0".repeat(width - 2) + "1",
    ),
  });
  pack.scenes.push({
    sceneId: id,
    mapId: id,
    name: name.trim() || id,
    allowSave: true,
    spawn,
    spawns: { gate: { ...spawn } },
    objects: [],
    exits: [],
    triggers: [],
  });
}
export const brushes = [
  "查看",
  "阻挡",
  "通行",
  "出生",
  "落点",
  "角色",
  "触发",
  "出口",
  "擦除",
] as const;
export type Brush = (typeof brushes)[number];
export function at(p: Point) {
  return (q: Point) => q.x === p.x && q.y === p.y;
}
export function paint(
  pack: ContentPack,
  s: SceneDef,
  m: MapDef,
  p: Point,
  b: Brush,
  key: string,
) {
  const match = at(p),
    { x, y } = p;
  if (b === "阻挡" || b === "通行") {
    const row = m.blocked[y];
    m.blocked[y] = row.slice(0, x) + (b === "阻挡" ? 1 : 0) + row.slice(x + 1);
    return;
  }
  if (b === "擦除") {
    s.objects = s.objects.filter((o) => !match(o));
    s.triggers = s.triggers.filter((o) => !match(o));
    s.exits = s.exits.filter((o) => !match(o));
    for (const [id, q] of Object.entries(s.spawns))
      if (match(q)) delete s.spawns[id];
    return;
  }
  if (b === "出生") s.spawn = p;
  if (b === "落点") {
    if (!key.trim()) throw Error("请填写落点名");
    s.spawns = { ...s.spawns, [key.trim()]: p };
  }
  const id = (list: { id: string }[]) => {
    let i = 1;
    while (list.some((o) => o.id === "p" + i)) i++;
    return "p" + i;
  };
  const event = pack.events[0]?.eventId;
  if (!event && (b === "角色" || b === "触发"))
    throw Error("内容包缺少可绑定的事件");
  if (b === "角色" && !s.objects.some(match))
    s.objects.push({ ...p, id: id(s.objects), solid: true, interact: event });
  if (b === "触发" && !s.triggers.some(match))
    s.triggers.push({ ...p, id: id(s.triggers), eventId: event });
  if (b === "出口" && !s.exits.some(match)) {
    const dest =
      pack.scenes.find((d) => d !== s && Object.keys(d.spawns).length) ?? s;
    s.exits.push({
      ...p,
      id: id(s.exits),
      to: dest.sceneId,
      spawn: Object.keys(dest.spawns)[0] ?? "",
    });
  }
}
