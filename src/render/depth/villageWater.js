// Draw each bank as one continuous contour under the bridge deck.
export function villageWater(g, size, village, noise) {
  g.save();
  g.scale(size, size);
  const x = village ? 12 : 5,
    y = village ? 20 : -3;
  const w = village ? 8 : 15,
    h = village ? 7 : 5;
  const pond = new Path2D();
  pond.roundRect(x, y, w, h, 0.82);
  g.lineWidth = 0.36;
  g.strokeStyle = "#504e2e";
  g.stroke(pond);
  g.lineWidth = 0.19;
  g.strokeStyle = "#b09762";
  g.stroke(pond);
  g.clip(pond);
  const deep = g.createLinearGradient(x, 0, x + w, 0);
  for (const [stop, color] of [
    [0, "#698976"],
    [0.16, "#306765"],
    [0.45, "#153f4b"],
    [0.6, "#133946"],
    [0.85, "#295f60"],
    [1, "#7c957a"],
  ])
    deep.addColorStop(stop, color);
  g.fillStyle = deep;
  g.fill(pond);
  g.shadowBlur = size * 0.37;
  g.shadowColor = "#071e21";
  g.strokeStyle = "#344834";
  g.stroke(pond);
  g.shadowBlur = 0;
  for (let i = 0; i < w * h * 8; i++) {
    const u = x + w * noise(i, 1, 6),
      v = y + h * noise(i, 2, 4);
    g.fillStyle = i % 3 ? "#9fe2cb35" : "#07243336";
    g.beginPath();
    g.ellipse(
      u,
      v,
      0.04 + noise(i, 4, 1) * 0.22,
      0.008 + noise(i, 3, 7) * 0.012,
      0,
      0,
      Math.PI * 2,
    );
    g.fill();
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const u = x + w / 2 + side * (w / 2 - 0.24 - noise(i, side, 4) * 1.14);
      const v = y + h * (i % 2 ? 0.22 : 0.78) + noise(i, 3, side) * 1.03 - 0.5;
      const r = 0.06 + noise(i, 7, side) * 0.12;
      g.fillStyle = ["#477148", "#789345", "#a3ab58"][i % 3];
      g.beginPath();
      g.moveTo(u, v);
      g.ellipse(u, v, r, r * 0.68, side * 0.32, 0.46, Math.PI * 2);
      g.fill();
      if (i % 9 === 1) {
        g.fillStyle = "#f3bfb0";
        g.beginPath();
        g.arc(u, v, 0.05, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.restore();
}
