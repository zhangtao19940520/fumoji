import { readFileSync, writeFileSync } from "node:fs";
const lib = Buffer.from(
  readFileSync("docs/原版/FuMoJi/js/rom.js", "utf8").match(
    /"DAT.LIB"\]\s*=\s*"([\dA-F]+)"/,
  )[1],
  "hex",
);
const maps = {};
for (let i = 16, j = 8192; lib[i] !== 255; i += 3, j += 3) {
  if (i + 3 > 8192 || j + 3 > lib.length) throw Error("地图索引越界");
  const [kind, type, index] = lib.subarray(i, i + 3);
  if (
    kind !== 2 ||
    (index > ([0, 25, 17, 5][type] ?? 0) &&
      !(type === 1 && [26, 27, 28, 30, 33].includes(index))) ||
    (type === 2 && index === 8)
  )
    continue;
  const offset = lib[j] * 16384 + lib.readUInt16LE(j + 1);
  const width = lib[offset + 16],
    height = lib[offset + 17];
  const mapId = type + "-" + index;
  if (!width || !height || offset + 18 + 2 * width * height > lib.length)
    throw Error("地图数据不完整 " + mapId);
  const blocked = [],
    tiles = [],
    events = {};
  for (let y = 0; y < height; y++) {
    let row = "",
      tile = [];
    for (let x = 0; x < width; x++) {
      const pos = offset + 18 + 2 * (y * width + x),
        cell = lib[pos],
        e = lib[pos + 1];
      row +=
        cell & 128 && x >= 4 && x < width - 4 && y >= 3 && y < height - 2
          ? "0"
          : "1";
      tile.push(cell & 127);
      if (e) (events[e] ??= []).push([x, y]);
    }
    blocked.push(row);
    tiles.push(tile);
  }
  maps[mapId] = { mapId, width, height, blocked, tiles, events };
}
if (Object.keys(maps).length !== 51) throw Error("章节地图数量异常");
const output = JSON.stringify(maps);
const path = "src/content/maps.json";
if (process.argv.includes("--check")) {
  if (readFileSync(path, "utf8") !== output) throw Error("地图与原包不一致");
} else writeFileSync(path, output);
