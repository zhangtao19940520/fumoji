import { runnerBounds } from "../surfaces";
// Artwork anchors are independent of the grid cells used by walk.go.
// Atlas crops in pixels: left, top, width, height, doorway center X.
export const courts = [
  ["master", 14.5, 25, "师傅居", [0, 20, 733, 355, 403]],
  ["west", 30.5, 25, "弟子居一", [742, 82, 720, 278, 1097]],
  ["senior", 14.5, 28, "大师兄居", [10, 385, 720, 304, 380]],
  ["east", 30.5, 28, "弟子居二", [745, 399, 715, 289, 1098]],
  ["home", 14.5, 31, "清风居", [0, 694, 733, 356, 377]],
  ["kitchen", 30.5, 31, "厨房", [744, 708, 715, 340, 1094]],
];
export const signs = new Map([
  ...courts.map(([id, x, y, text]) => [id, { x, y: y - 1.35, text }]),
  ["hall", { x: 22.5, y: 5.67, text: "无机阁", main: true }],
  ["shop", { x: 9.5, y: 10.96, text: "药房" }],
  ["alchemy", { x: 35.5, y: 10.96, text: "丹房" }],
]);

// A woven runner on the clear central aisle. Draw under all feet and shadows.
export function runner(g, size) {
  g.save();
  g.scale(size, size);
  const { left, top, width, height } = runnerBounds;
  const ink = g.createLinearGradient(left, 0, left + width, 0);
  ink.addColorStop(0, "#451b19");
  ink.addColorStop(0.5, "#742e24");
  ink.addColorStop(1, "#451b19");
  g.fillStyle = ink;
  g.fillRect(left, top, width, height);
  g.strokeStyle = "#e1b773aa";
  for (const inset of [0.08, 0.18, 0.39]) {
    g.lineWidth = inset === 0.18 ? 0.055 : 0.025;
    g.strokeRect(
      left + inset,
      top + inset,
      width - inset * 2,
      height - inset * 2,
    );
  }
  for (let y = 7.6; y < 20; y += 0.48)
    for (const x of [10.79, 15.21]) {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.strokeRect(-0.062, -0.062, 0.124, 0.124);
      g.restore();
    }
  // The seal is centred between the two ranks of disciples.
  g.translate(13, 13.5);
  g.rotate(-Math.PI / 4);
  function disc(x, y, r, fill) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    } else g.stroke();
  }
  const dark = "#381e1b",
    gold = "#c99858";
  g.globalAlpha = 0.76;
  disc(0, 0, 1.08, dark);
  g.fillStyle = gold;
  g.beginPath();
  g.arc(0, 0, 1.08, -Math.PI / 2, Math.PI / 2);
  g.arc(0, 0.54, 0.54, Math.PI / 2, -Math.PI / 2);
  g.arc(0, -0.54, 0.54, Math.PI / 2, -Math.PI / 2, true);
  g.fill();
  disc(0, 0.54, 0.15, dark);
  disc(0, -0.54, 0.15, gold);
  for (const r of [1.18, 1.28, 1.93, 2]) disc(0, 0, r);
  // Eight trigrams woven into the border, ordered clockwise from Qian.
  g.lineWidth = 0.085;
  for (const trigram of [7, 3, 2, 1, 0, 4, 5, 6]) {
    for (let i = 0; i < 3; i++) {
      const y = -1.43 - i * 0.16;
      g.beginPath();
      g.moveTo(-0.36, y);
      if (!(trigram & (1 << i))) {
        g.lineTo(-0.07, y);
        g.moveTo(0.07, y);
      }
      g.lineTo(0.36, y);
      g.stroke();
    }
    g.rotate(Math.PI / 4);
  }
  g.restore();
}

// One shared gilt aureole texture behind the stone figures.
export function aureole() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const g = canvas.getContext("2d");
  g.translate(192, 192);
  const light = g.createRadialGradient(0, 0, 50, 0, 0, 190);
  light.addColorStop(0, "#ffc25ba0");
  light.addColorStop(0.65, "#df8f2f68");
  light.addColorStop(1, "#c1692700");
  g.fillStyle = light;
  g.fillRect(-192, -192, 384, 384);
  g.strokeStyle = "#e7b762";
  for (const r of [118, 127, 155, 161]) {
    g.lineWidth = r === 155 ? 4 : 2;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 32; i++) {
    g.rotate(Math.PI / 16);
    g.beginPath();
    g.moveTo(-13, 129);
    g.quadraticCurveTo(-12, 141, 0, 152);
    g.quadraticCurveTo(12, 141, 13, 129);
    g.stroke();
    g.beginPath();
    g.moveTo(-4, 162);
    g.lineTo(0, i % 4 === 0 ? 186 : 170);
    g.lineTo(4, 162);
    g.stroke();
  }
  return canvas;
}

// The hall stairs widen by one tile on either side per row. Coordinates here
// refer to tile corners, so the axis between columns 22 and 23 is at 23.
export function hallSteps(g, size) {
  g.save();
  g.scale(size, size);
  g.translate(23, 10);
  g.save();
  g.beginPath();
  g.moveTo(-3, 0);
  g.lineTo(3, 0);
  g.lineTo(7, 4);
  g.lineTo(-7, 4);
  g.closePath();
  g.clip();
  for (let i = 0; i < 12; i++) {
    const y = i / 3;
    const stone = g.createLinearGradient(0, y, 0, y + 1 / 3);
    for (const [p, color] of [
      [0, "#5f5c54a8"],
      [0.55, "#c4b8a28c"],
      [0.62, "#fff1cbb0"],
      [0.72, "#827969c9"],
      [1, "#292824ce"],
    ])
      stone.addColorStop(p, color);
    g.fillStyle = stone;
    g.fillRect(-7, y, 14, 1 / 3 + 0.006);
    g.fillStyle = "#332e255c";
    for (let x = -6 + (i % 2); x < 7; x += 2) g.fillRect(x, y, 0.022, 0.24);
  }
  g.restore();
  for (const side of [-1, 1]) {
    g.save();
    // Mirror the two limestone copings, including their recessed panels.
    g.transform(side, 0, side, 1, 2.57 * side, 0);
    function band(x, w, color) {
      g.fillStyle = color;
      g.fillRect(x, 0, w, 3.98);
    }
    band(-0.18, 1.5, "#231e196b");
    band(-0.09, 1.23, "#504939");
    band(0.02, 1.02, "#a59a83");
    band(0.08, 0.93, "#ddd1b4");
    band(0.14, 0.79, "#756e61");
    band(0.21, 0.67, "#ada38e");
    band(0.94, 0.06, "#eee1c0");
    for (let n = 0; n < 4; n++) {
      g.fillStyle = "#453e3399";
      g.fillRect(0.02, n, 1.02, 0.025);
      g.fillStyle = "#efe5c980";
      g.fillRect(0.02, n + 0.025, 1.02, 0.018);
    }
    g.restore();
  }
  g.restore();
}
