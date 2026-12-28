import { exitGuide } from "./exits";

// Only extend the scenery outside the trigger. Routes and collision stay in the engine.
const surfaces = {
  garden: { court: "path", trail: "path" },
  court: { garden: "path", pass: "wood" },
  trail: { garden: "path", grave: "path", bridge: "steps" },
  grave: { trail: "path" },
  bridge: { trail: "steps" },
  ridge: { mouth: "steps", bridge: "ridge" },
  mouth: { ridge: "steps" },
  vault: { mouth: "tunnel" },
};
const axes = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

export function thresholds(data, map) {
  const styles = data.mapId.startsWith("2-")
    ? { [data.exits[0].to]: "sill" }
    : data.sceneId.startsWith("lamp")
      ? { vault: "tunnel" }
      : (surfaces[data.sceneId] ?? {});
  return Object.entries(styles).map(([to, style]) => {
    const { x, y, cells, dir } = exitGuide(
      data,
      data.exits.find((e) => e.to === to),
    );
    const [dx, dy] = axes[dir];
    const reach =
      dx === 1
        ? map.width - x
        : dx === -1
          ? x + 1
          : dy === 1
            ? map.height - y
            : y + 1;
    const width = cells.length;
    return {
      x,
      y,
      style,
      width,
      reach,
      dx,
      dy,
      contains(col, line) {
        const forward = (col - x) * dx + (line - y) * dy;
        const across = Math.abs((col - x) * dy - (line - y) * dx);
        return forward > 0 && across < width / 2;
      },
    };
  });
}

// Local +Y follows the direction of travel, with the origin on the threshold.
export function drawThresholds(g, size, material, paths, noise) {
  for (const { style, x, y, dx, dy, width, reach } of paths) {
    if (style === "steps" || style === "ridge") continue;
    g.save();
    g.scale(size, size);
    g.translate(x + 0.5, y + 0.5);
    g.rotate(Math.atan2(-dx, dy));
    if (style === "sill") {
      const light = g.createLinearGradient(0, -0.65, 0, 1.65);
      light.addColorStop(0, "#f8d39200");
      light.addColorStop(0.43, "#ffd59175");
      light.addColorStop(1, "#ffce8200");
      g.fillStyle = light;
      g.beginPath();
      g.moveTo(-width / 2 - 0.2, -0.65);
      g.lineTo(width / 2 + 0.2, -0.65);
      g.lineTo(width / 2, 0.25);
      g.lineTo(width / 2 - 0.12, 1.65);
      g.lineTo(-width / 2 + 0.12, 1.65);
      g.lineTo(-width / 2, 0.25);
      g.fill();
      for (const [v, c] of [
        [0.25, "#381f16"],
        [0.29, "#dcaa61"],
        [0.33, "#986039"],
        [0.41, "#301918"],
      ]) {
        g.fillStyle = c;
        g.fillRect(-width / 2, v, width, 0.09);
      }
    } else if (style === "wood") {
      for (let j = 0; j < reach * 3; j++) {
        g.drawImage(
          material,
          630,
          630 + j * 24,
          320,
          24,
          -width / 2,
          j / 3,
          width,
          1 / 3,
        );
        g.fillStyle = "#25140c";
        g.fillRect(-width / 2, j / 3, width, 0.034);
      }
    } else {
      const cave = style === "tunnel";
      const w = cave
        ? Math.min(2.6, width + 0.36)
        : Math.min(2.2, width + 0.22);
      const start = cave ? -0.42 : -1.45;
      const shade = g.createLinearGradient(0, start, 0, reach);
      shade.addColorStop(0, cave ? "#10162500" : "#c0a47000");
      shade.addColorStop(0.36, cave ? "#0f1728" : "#bfaa77bc");
      shade.addColorStop(1, cave ? "#020512" : "#997c55");
      g.fillStyle = shade;
      g.beginPath();
      for (const side of [-1, 1]) {
        for (let j = 0; j <= 36; j++) {
          const u = side === 1 ? j / 36 : 1 - j / 36;
          const edge =
            w * (0.5 + (noise(j, side, 8) - 0.5) * 0.1 - (cave ? 0.16 * u : 0));
          g.lineTo(side * edge, start + u * (reach - start));
        }
      }
      g.fill();
      const stride = cave ? 0.31 : 0.49;
      for (let i = 0; i * stride < reach - start; i++) {
        const v = start + i * stride;
        const span =
          w * (cave ? 0.91 - (0.36 * v) / reach : 0.7 + 0.23 * noise(i, 4, 6));
        const offset = cave ? 0 : 0.075 * Math.sin(i);
        g.save();
        g.translate(offset, v);
        g.rotate(cave ? 0 : (noise(i, 6, 9) - 0.5) * 0.13);
        g.globalAlpha = cave
          ? 0.83 * (1 - v / reach)
          : Math.min(0.83, 0.2 + i * 0.19);
        if (!cave) {
          g.beginPath();
          g.moveTo(-span / 2 + 0.09, 0);
          g.lineTo(span / 2 - 0.08, 0);
          g.lineTo(span / 2, 0.13);
          g.lineTo(span / 2 - 0.05, stride * 0.96);
          g.lineTo(-span / 2 + 0.08, stride * 0.96);
          g.lineTo(-span / 2, 0.17);
          g.clip();
        }
        g.drawImage(
          material,
          80 * (i % 5),
          630 + 40 * (i % 9),
          180,
          40,
          -span / 2,
          0,
          span,
          stride * 0.96,
        );
        g.fillStyle = cave ? "#243556a8" : "#8a896f44";
        g.fillRect(-span / 2, 0, span, stride * 0.96);
        g.fillStyle = cave ? "#a9d6ef" : "#ffdfa097";
        g.fillRect(-span / 2, 0, span, 0.032);
        g.fillStyle = "#160e0cd9";
        g.fillRect(-span / 2, stride * 0.85, span, stride * 0.15);
        g.restore();
      }
    }
    g.restore();
  }
}
