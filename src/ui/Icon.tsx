const sword = "M4 20 17 7l4-4-1 6L8 19M4 13l7 7M3 19l2 2";
const shapes: Record<string, string> = {
  老孟情书: "M2 5H22V19H2ZM2 6L12 14L22 6M2 19L9 12M22 19L15 12",
  attack: sword,
  defense: "M12 2L21 6Q21 17 12 22Q3 17 3 6ZM12 6V18",
  spirit: "M12 2Q12 7 18 11A7 7 0 1 1 6 11ZM12 11Q5 19 12 19T12 11Z",
  speed: "M2 9H16A3 3 0 1 0 13 6M5 13H20M3 17H13A2 2 0 1 1 11 19",
  luck: "M12 2L22 12 12 22 2 12ZM12 8L16 12 12 16 8 12Z",
  head: "M3 12Q12 5 21 12L20 16Q12 11 4 16ZM16 9L20 4M17 10L22 8",
  feet: "M3 15Q8 16 13 8L19 10L21 16Q16 21 3 18ZM10 12L15 15M13 10L18 13",
  发带: "M3 12Q9 5 19 9L20 13Q10 10 4 16ZM17 12Q18 18 12 21M19 12L22 18",
  白衣: "M8 4L4 6 1 14 5 16 8 11 6 21H18L16 11 19 16 23 14 20 6 16 4 12 10ZM16 4L9 15M8 15H16",
  草鞋: "M3 14Q8 14 13 8L19 10L21 16Q16 21 3 18ZM10 12L15 15M13 10L18 13M4 16Q13 18 20 14",
  菊花酒: "M9 3H15V7Q22 11 18 20H6Q2 11 9 7ZM8 7H16M9 14H15M12 11V17",
  魔王须:
    "M4 3Q10 4 12 9Q8 11 5 20M12 9Q10 15 12 21M12 9Q18 10 20 19M12 9L18 3",
  清凉油: "M5 6H19V10H5ZM6 10L4 14V19H20V14L18 10M9 14H15",
  灵芝草:
    "M11 12Q4 17 2 10Q3 3 12 4Q22 4 22 10Q20 14 14 12L16 21H9ZM6 9Q12 4 18 9",
  生龙活虎丹: "M12 4A8 8 0 1 0 12.01 4M7 11Q8 7 12 7M12 12L16 16M12 16L16 12",
  金鍪: "M5 14V9A7 7 0 0 1 19 9V14L22 18H2ZM12 2V10M5 13H19M9 18V21H15V18",
  无忧仙丹:
    "M4 12A8 8 0 1 0 20 12A8 8 0 1 0 4 12M8 9Q10 6 13 7M12 10L14 13L12 16L10 13Z",
  珠仙草:
    "M12 21V9M12 16Q4 16 3 9Q10 9 12 16M12 20Q20 20 21 13Q14 13 12 20M9 6A3 3 0 1 0 15 6A3 3 0 1 0 9 6",
  茶叶蛋: "M12 2C5 2 0 21 12 21S19 2 12 2ZM7 12L11 10L14 14L18 12",
  天山盐: "M3 17L8 9L12 13L16 5L22 17ZM5 20H19",
  七步蛇毒: "M8 3H16V7L19 10V21H5V10L8 7ZM8 7H16M14 11Q8 10 12 14T10 18",
  六毒蚀脏粉:
    "M7 3H17L14 8Q25 20 15 21H9Q0 20 10 8ZM8 8H16M10 13L14 17M10 17L14 13",
  勾魂散: "M8 3H16L15 8Q22 12 18 20H6Q2 12 9 8ZM8 8H16M14 16Q9 18 10 14T15 14",
  降魔符: "M7 2L19 5L15 22L3 19ZM9 7L15 9M12 6L9 16M7 11L14 13",
  medicine: "M9 3h6v4l4 5v7l-2 2H7l-2-2v-7l4-5ZM8 7h8M9 15h6m-3-3v6",
  dart: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3ZM12 10l2 2-2 2-2-2Z",
  平安符: "M12 2v5m0 0a7 7 0 1 0 .01 0M12 11l3 3-3 3-3-3Z",
  money: "M12 2a10 10 0 1 0 .01 0M9 9h6v6H9Z",
  "skill:flow": sword,
  "skill:sweep": sword,
  "demo.saber": sword,
  basic: sword,
  engage: sword,
  skill:
    "M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4",
  item: "M5 8H19L21 21H3ZM8 8V6A4 4 0 0 1 16 6V8M4 13H20M12 12V16",
  weapon: sword,
  armor: "M8 4h8l5 4-3 4-2-1v9H8v-9l-2 1-3-4Zm1 0q3 7 6 0",
  accessory: "M3 5q9 14 18 0M12 12l4 4-4 5-4-5Z",
  "demo.blade": "M3 21 17 7M4 14l6 6M7 15Q18 9 21 2Q21 13 10 18",
  "demo.coat":
    "M3 10 6 5l4-2q2 6 4 0l4 2 3 5-3 2 2 8H4l2-8ZM7 11l-1 8m5-8-1 8m4-8 1 8m2-8 1 8",
  "demo.tea":
    "M3 10h15v4a7 7 0 0 1-7 7H10a7 7 0 0 1-7-7Zm15 1h2q4 4-3 6M7 7q3-2 0-5m6 5q3-2 0-5",
  "demo.charm": "M12 2v6m0 0a6 6 0 1 0 .01 0M12 12a2 2 0 1 0 .01 0M7 4l5 2 5-2",
  "demo.shell": "M8 20 2 10Q12-4 22 10l-6 10ZM7 7l4 12m6-12-4 12M12 5v13",
  "skill:demo.wave": "M2 17q4 3 8-4T22 8q-9 0-5 6t5 1M3 21q6 0 9-5M3 10l4-4",
  "skill:demo.mend": "M12 21V9m0 7Q3 16 3 6q9 2 9 10Zm0-5Q12 3 21 3q0 8-9 8Z",
  guard: "M12 2 3 6q0 11 9 16 9-5 9-16ZM12 6v11",
  flee: "M3 8h9M2 12h6m-5 4h9m2-11 7 7-7 7",
};
function twinBlades(color: string) {
  return [8, 16].map((x) => (
    <g key={x} transform={`translate(${x} 0)`} stroke={color}>
      <path d="M-1.5 15V6L0 2L1.5 6V15Z" fill="#779594" />
      <path d="M-3 15H3M0 15V21M-1 21H1" stroke="#edb867" />
    </g>
  ));
}
const blades: Record<string, React.ReactNode> = {
  双手剑: twinBlades("#e4edef"),
  明目双剑: twinBlades("#70ffdc"),
  blade: (
    <g stroke="#e2ad71" fill="#99592d">
      <path d="M10 15V3Q12 0 14 3V15Z" />
      <path d="M7 15H17V17H7ZM11 17H13V22H11Z" />
      <path d="M12 6v5" strokeWidth="1" />
    </g>
  ),
  铁剑: (
    <g stroke="#d4e5ee">
      <path d="M10.4 15V4L12 .6 13.6 4V15Z" fill="#849eac" />
      <path d="M12 4V14" strokeWidth=".85" />
      <path d="M7 16L12 14.5 17 16M12 16V22M10.5 22H13.5" />
    </g>
  ),
  钨龙剑: (
    <g stroke="#ebbd6c" fill="#243039">
      <path d="M9 15L8 7 12 .5 16 7 15 15 12 17Z" />
      <path d="M12 5L10.8 9 13.2 11 12 14" strokeWidth="1.1" />
      <path d="M5 11L12 16 19 11 16 17 12 18 8 17Z" fill="#b67732" />
      <path d="M12 18V22M10 22H14" />
    </g>
  ),
  seal: (
    <g stroke="#ffe3a1">
      <path d="M10 14V5L12 1 14 5V14Z" fill="#dbb560" />
      <path d="M12 17V19M6 14H18" />
      <path
        d="M10 11H14L15.5 12.5V15.5L14 17H10L8.5 15.5V12.5Z"
        fill="#397871"
      />
      <circle cx="12" cy="21" r="2" />
      <path d="M17 14Q21 15 20 21L18 19" stroke="#fa7962" strokeWidth="2" />
    </g>
  ),
};
export function Icon({ id, fallback }: { id: string; fallback?: string }) {
  const key = id.replace(/^item:/, "");
  const item =
    (
      {
        布鞋: "feet",
        花布鞋: "feet",
        头巾: "head",
        头饰: "head",
        彩带: "发带",
        丝衣: "白衣",
        贵妃衣: "白衣",
        披风: "armor",
        香袋: "accessory",
        袖里剑: "weapon",
        飞蝗石: "dart",
        唤风符: "降魔符",
        宇冰符: "降魔符",
        狱火符: "降魔符",
        囤土符: "降魔符",
        太极符: "降魔符",
        霸王花: "珠仙草",
        飓行草: "珠仙草",
        战狂石: "天山盐",
      } as Record<string, string>
    )[key] ?? key;
  const alias: Record<string, string> = {
    tea: "demo.tea",
    coat: "demo.coat",
    jade: "demo.charm",
    "skill:heal": "skill:demo.mend",
  };
  return (
    <svg
      className="emblem"
      data-item={item}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {Object.hasOwn(blades, item) ? (
        <g transform="rotate(45 12 12)" strokeWidth="1.45">
          {blades[item]}
        </g>
      ) : (
        <path
          d={
            shapes[alias[item] ?? item] ??
            shapes[fallback ?? ""] ??
            "M12 3 21 12 12 21 3 12Z"
          }
        />
      )}
    </svg>
  );
}
