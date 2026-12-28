import mei from "../art/mei.png";
import villagers from "../art/villagers.webp";
import temple from "../art/temple.webp";
import folk from "../art/village-folk.webp";
import cast from "../art/cast.webp";

export const residents = new Map<string, readonly [number, number]>([
  ["慕容玄", [10, 0]],
  ["慕容小梅", [7, 0]],
  ["铁匠", [10, 4]],
  ["杂货掌柜", [10, 5]],
  ["东东", [10, 8]],
  ["老孟", [10, 9]],
  ["白发老人", [10, 7]],
  ["阿霞", [10, 10]],
  ["蔡婆", [10, 1]],
  ["厨娘", [10, 3]],
  ["管家", [10, 2]],
  ["猎户", [10, 6]],
  ["无机子", [1, 0]],
  ["药商", [1, 1]],
]);
[
  "采露人槐安",
  "门房松生",
  "抄录弟子闻墨",
  "晒药学徒鹿鸣",
  "执炉人白砚",
  "值房弟子迟雨",
  "司灯阿榆",
  "巡山人岑禾",
  "修伞人桑言",
  "灶房纪婶",
  "守碑人许苔",
  "歇脚人罗樵",
  "看桥人陶叔",
].forEach((name, index) => residents.set(name, [3, index]));
for (let i = 0; i < 8; i++) {
  residents.set("弟子" + (i + 1), [5, i]);
  residents.set("游人" + (i + 1), [5, i + 8]);
}

// This sheet has uneven row heights. Keep the same crop for labels and world sprites.
const folkRows = [1, 320, 658, 996];
export function folkRect(index: number) {
  if (index >= 11)
    return [
      [943, 750, 310, 181], // shop counter
      [1, 1042, 312, 184], // smith's bench
      [318, 1037, 307, 181], // stone landing
      [629, 1025, 310, 194], // hurdle
      [944, 1018, 309, 202], // firewood
    ][index - 11];
  const row = Math.floor(index / 4);
  return [
    (index % 4) * 313.5 + 2,
    folkRows[row],
    309,
    folkRows[row + 1] - folkRows[row] - 4,
  ];
}

export function portraitOf(name: string) {
  const cell = residents.get(name);
  if (!cell) return;
  const [sheet, index] = cell;
  if (sheet === 7)
    return {
      backgroundImage: 'url("' + mei + '")',
      backgroundSize: "300% auto",
      backgroundPosition: "49% 10%",
    };
  const image =
    sheet === 10 ? folk : sheet === 1 ? cast : sheet === 3 ? villagers : temple;
  const top =
    sheet === 10
      ? folkRows[Math.floor(index / 4)] / 10.45
      : Math.floor(index / 4) * 30;
  // A portrait spans 2/3 of a cell, aligned just below its upper edge.
  return {
    backgroundImage: 'url("' + image + '")',
    backgroundSize: "600% auto",
    backgroundPosition: (index % 4) * 30 + 5 + "% " + (top + 1) + "%",
  };
}
