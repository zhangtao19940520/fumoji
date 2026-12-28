// All drawing coordinates are tile corners. The first three rows stand
// behind the walkable floor. Only these rows receive the tall window panels.
export function roomShell(g, map, data, size, walls, rug) {
  const [left, right, last] = walls;
  const x0 = left + 1,
    x1 = right,
    y1 = last + 1;
  const shop = data.sceneId === "smith" || data.sceneId === "market";
  const rustic = ["hunter", "mad", "stove", "smith"].includes(data.sceneId);
  const [x, y, w, h, ink] = rug;
  const exit = data.exits[0].y;
  const doorA = Math.min(...data.exits.map((p) => p.x));
  const doorB = doorA + data.exits.length;
  g.save();
  g.scale(size, size);
  function rect(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function gradient(x, y, w, h, colors, horizontal = false) {
    const grad = g.createLinearGradient(
      x,
      y,
      horizontal ? x + w : x,
      horizontal ? y : y + h,
    );
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    rect(x, y, w, h, grad);
  }
  function rail(x, y, w, h) {
    gradient(x, y, w, h, ["#271615", "#895336", "#633721", "#281410"], w < h);
    rect(x + 0.02, y + 0.015, w - 0.04, 0.021, "#ecbc7777");
  }
  function windowPanel(x, w) {
    gradient(x, 0.65, w, 1.38, [
      "#8e5732",
      "#e2b674",
      "#ffd895",
      "#d3964a",
      "#7b4828",
    ]);
    for (let i = 0; i <= 8; i++)
      rect(x + (w * i) / 8 - 0.025, 0.65, 0.05, 1.38, "#412317");
    for (const v of [0.64, 0.86, 1.34, 1.82, 2.01])
      rect(x, v, w, 0.054, "#4b2918");
    for (const u of [x, x + w / 2, x + w]) rail(u - 0.055, 0.56, 0.11, 1.56);
    for (const v of [0.54, 2.02]) rail(x - 0.12, v, w + 0.24, 0.12);
    // Light on the boards follows the window lattice.
    for (let i = 0; i < 8; i++) {
      const u = x + (i * w) / 8;
      const light = g.createLinearGradient(u, 3, u, 7.9);
      light.addColorStop(0, "#ffdc9352");
      light.addColorStop(1, "#f6d29b00");
      g.fillStyle = light;
      g.beginPath();
      g.moveTo(u, 3);
      g.lineTo(u + w / 8 - 0.04, 3);
      g.lineTo(u + w / 8 + 1.72, 7.9);
      g.lineTo(u + 1.76, 7.9);
      g.fill();
    }
  }
  rect(0, 0, map.width, map.height, rustic ? "#21151344" : "#39180e1c");
  for (const [x, y, w, h] of [
    [0, 0, left, map.height],
    [right + 1, 0, map.width, map.height],
    [left, y1, right - left + 1, map.height],
  ])
    rect(x, y, w, h, "#100e12");
  // Recessed back wall and lower wooden wainscot. Break at a north doorway.
  for (const [u, v] of exit === 3
    ? [
        [x0, doorA],
        [doorB, x1],
      ]
    : [[x0, x1]]) {
    gradient(u, 0, v - u, 3, [
      "#261715",
      rustic ? "#6e4830" : "#986640",
      "#71432e",
      "#492317",
    ]);
    const bays = Math.max(1, Math.round((v - u) / 3.7));
    const step = (v - u) / bays;
    for (let i = 0; i < bays; i++) {
      const a = u + i * step;
      if (i % 2 === 1 || bays === 1 || (bays === 3 && !i))
        windowPanel(a + 0.32, step - 0.64);
      else
        for (let j = 1; j < 7; j++)
          rect(a + (j * step) / 7, 0.4, 0.024, 2, "#3e170f77");
      rail(a - 0.1, 0, 0.2, 2.95);
      for (let j = 0; j < 8; j++)
        rect(a + (j * step) / 8, 2.39, 0.035, 0.55, "#301706");
    }
    for (const [y, h] of [
      [0, 0.42],
      [2.3, 0.11],
      [2.81, 0.2],
    ])
      rail(u, y, v - u, h);
    gradient(u, 3, v - u, 1.85, ["#190d09a1", "#36170e30", "#502b1200"]);
  }
  if (exit === 3) {
    gradient(doorA, 0, doorB - doorA, 3, ["#100e12", "#281c19", "#664634"]);
    for (const u of [doorA - 0.15, doorB - 0.07]) rail(u, 0, 0.22, 3.1);
  }
  for (const side of [left, right]) {
    rect(side, 0, 1, y1, "#20100f");
    rail(side + 0.17, 0, 0.66, y1);
    for (let i = 0; i < y1; i += 3.6) {
      rail(side + 0.08, i, 0.84, 0.53);
      for (const d of [0.07, 0.37])
        rect(side + 0.13, i + d, 0.74, 0.056, "#af8051");
    }
    const shade = ["#1a0a07ad", "#361d1029", "#44211000"];
    gradient(
      side === left ? x0 : x1 - 1.8,
      3,
      1.8,
      y1 - 3,
      side === left ? shade : shade.reverse(),
      true,
    );
  }
  gradient(x0, y1 - 1.35, x1 - x0, 1.35, ["#28181100", "#170c08a6"]);
  for (const [u, v] of exit === 3
    ? [[left, right + 1]]
    : [
        [left, doorA],
        [doorB, right + 1],
      ])
    rail(u, y1 - 0.11, v - u, 0.34);

  g.translate(x, y);
  rect(-0.05, 0.04, w + 0.11, h + 0.08, "#1c0c0a80");
  rect(0, 0, w, h, ink + "ce");
  if (data.sceneId === "smith" || data.sceneId === "stove") {
    for (let j = 0; j < h; j += 0.66) {
      rect(0, j, w, 0.04, "#160f0d99");
      for (let i = (j * 2) % 1.2; i < w; i += 1.32)
        rect(i, j, 0.04, Math.min(0.66, h - j), "#160f0d8c");
    }
  } else {
    for (let j = 0; j < h; j += 0.07) rect(0, j, w, 0.022, "#fff2bb24");
    for (let i = 0.08; i < w; i += 0.105) {
      rect(i, -0.13, 0.035, 0.14, "#d6bc8a98");
      rect(i, h, 0.035, 0.14, "#d6bc8a98");
    }
    g.strokeStyle = "#dfbf80a6";
    for (const d of [0.09, 0.19, 0.32]) {
      g.lineWidth = d === 0.19 ? 0.072 : 0.029;
      g.strokeRect(d, d, w - 2 * d, h - 2 * d);
    }
    for (const cx of [0.52, w - 0.52])
      for (const cy of [0.52, h - 0.52]) {
        g.save();
        g.translate(cx, cy);
        g.rotate(Math.PI / 4);
        g.strokeRect(-0.14, -0.14, 0.28, 0.28);
        g.restore();
      }
    if (!rustic && !shop) {
      g.translate(w / 2, h / 2);
      g.strokeStyle = "#f1ca842e";
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        g.beginPath();
        g.ellipse(0, 0.41, 0.24, 0.58, 0, 0, 2 * Math.PI);
        g.stroke();
      }
    }
  }
  g.restore();
}
