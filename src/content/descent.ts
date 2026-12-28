// A scene id represents a GUT room and its local route flag. This keeps
// repeated bridges distinct in saves without persisting transient flags.
export const platforms: Record<string, [number, string]> = {
  summit: [9, "摩天顶"],
  stars: [12, "观星亭"],
  foothill: [20, "三清山口"],
  slope: [25, "山下斜路"],
};
for (const [map, name, ids] of [
  [10, "横桥", [100, 101, 102, 103, 104, 105, 106, 107, 108, 109]],
  [
    11,
    "竖桥",
    [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114],
  ],
  [13, "石阶台", [109, 119, 120]],
  [14, "长风台", [114, 115, 123]],
  [15, "歇息台", [103, 104, 106, 111, 112, 113, 116, 121, 122, 124]],
  [16, "南亭", [118, 126, 128]],
  [17, "北亭", [101, 105, 108]],
  [18, "东亭", [107, 117, 125]],
  [19, "西亭", [102, 110, 127]],
] as const)
  ids.forEach(
    (id, i) => (platforms[map + "." + id] = [map, name + " · " + (i + 1)]),
  );
// Consecutive places share exits. Explicit reverse paths correct ambiguous
// return flags at the north pavilion and the western horizontal bridge.
export const down = [
  "summit 11.101 15.104 11.104 13.109 15.113 11.109 11.112 11.114 15.122 foothill",
  "17.101 15.103 11.103 11.106 15.112 16.118",
  "17.105 11.102 15.106 11.105 11.107 15.116 11.110 11.113 13.120 15.124 16.126",
  "17.108 15.111 11.108 11.111 13.119 15.121 16.128",
];
export const east = [
  "stars 10.100 summit",
  "19.102 15.103 15.104 10.101 10.102 10.103 15.106 18.107",
  "19.110 15.111 10.104 15.112 15.113 14.114 10.105 14.115 15.116 18.117",
  "19.127 15.121 10.106 10.107 15.122 10.108 14.123 10.109 15.124 18.125",
];
// Each pavilion scene encodes its original route flag in the scene id.
// GUT 2-33 and 2-39 through 2-42 share chest coordinates across branches.
export const pavilionChests = [
  {
    scene: "stars",
    x: 13,
    y: 3,
    flag: "F90",
    item: "督化笛",
    unlessFlag: "F260",
  },
  {
    scene: "16.118",
    x: 12,
    y: 12,
    flag: "F71",
    item: "避雨帽",
    unlessFlag: "F260",
  },
  {
    scene: "16.126",
    x: 12,
    y: 12,
    flag: "F72",
    item: "彩带",
    unlessFlag: "F260",
  },
  {
    scene: "16.128",
    x: 12,
    y: 12,
    flag: "F73",
    item: "花布鞋",
    unlessFlag: "F260",
  },
  { scene: "17.101", x: 4, y: 5, flag: "F74", item: "青铜铠" },
  {
    scene: "17.105",
    x: 4,
    y: 5,
    flag: "F75",
    item: "避血手腕",
    showWhen: "F252",
  },
  { scene: "17.108", x: 4, y: 5, flag: "F76", item: "双手剑" },
  { scene: "18.107", x: 4, y: 5, flag: "F77", item: "飞蝗石" },
  { scene: "18.117", x: 4, y: 5, flag: "F78", item: "八仙石" },
  { scene: "18.125", x: 4, y: 5, flag: "F79", item: "玉蓝草" },
  { scene: "19.102", x: 4, y: 5, flag: "F80", item: "长剑" },
  { scene: "19.110", x: 4, y: 5, flag: "F81", item: "平安符" },
  { scene: "19.127", x: 4, y: 5, flag: "F82", item: "布护腕" },
] satisfies {
  scene: string;
  x: number;
  y: number;
  flag: string;
  item: string;
  unlessFlag?: string;
  showWhen?: string;
}[];
export const routeHints: Record<string, string> = {};
const paths = new Map<string, [string, string][]>();
for (const [lines, forward, back] of [
  [down, "南", "北"],
  [east, "东", "西"],
] as const)
  for (const line of lines) {
    const ids = line.split(" ");
    ids.slice(1).forEach((id, i) => {
      const prev = ids[i];
      paths.set(id, [...(paths.get(id) ?? []), [prev, forward]]);
      paths.set(prev, [...(paths.get(prev) ?? []), [id, back]]);
    });
  }
const bridgeRun = new Map<string, { count: number; end: string }>();
const queue = ["foothill"];
routeHints.foothill = "沿山道向东 · 进入山下斜路";
routeHints.slope = "向东往原野 · 向西回三清山口";
for (const id of queue)
  for (const [from, dir] of paths.get(id) ?? []) {
    if (routeHints[from]) continue;
    routeHints[from] = "下山向" + dir + " · " + platforms[id][1];
    if (/^(10|11)\./.test(from)) {
      const next = bridgeRun.get(id);
      const count = (next?.count ?? 0) + 1;
      const end = next?.end ?? platforms[id][1];
      bridgeRun.set(from, { count, end });
      routeHints[from] = "向" + dir + "过 " + count + " 段桥到" + end;
    }
    queue.push(from);
  }
