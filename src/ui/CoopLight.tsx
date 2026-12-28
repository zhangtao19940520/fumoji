import { impact, release } from "../render/depth/replay";

const colors = {
  blades: "#ffcc77",
  thunder: "#baa0ff",
  wind: "#80f5c7",
  fire: "#ff9852",
};
type Variant = keyof typeof colors;

export function coopVariant(action: string): Variant {
  switch (action) {
    case "skill:mrs-1-26":
      return "thunder";
    case "skill:mrs-1-31":
      return "wind";
    case "skill:mrs-1-20":
      return "fire";
    default:
      return "blades";
  }
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function CoopTrail({
  variant,
  sources,
  target: [tx, ty],
  t,
}: {
  variant: Variant;
  sources: number[][];
  target: number[];
  t: number;
}) {
  const flight = clamp((t - release) / (impact - release));
  const charge = clamp(t / release);
  const fade = clamp((0.57 - t) / (0.57 - impact));
  return (
    <svg
      aria-hidden
      className="coopTrail"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ color: colors[variant], opacity: charge * fade }}
      fill="none"
      stroke="currentColor"
    >
      {sources.map(([x, y], i) => {
        const dx = tx - x;
        const dy = ty - y;
        const bend = (i % 2 ? -1 : 1) * 19;
        const px = x + dx * flight;
        const py = y + dy * flight + bend * flight * (1 - flight);
        const path = `M${x} ${y}Q${x + (dx * flight) / 2} ${y + ((dy + bend) * flight) / 2} ${px} ${py}`;
        return (
          <g key={i}>
            <ellipse
              cx={x}
              cy={y}
              rx={1 + charge * 2}
              ry={2 + charge * 5}
              opacity={(1 - flight) * 0.85}
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={path}
              strokeWidth="6"
              opacity=".25"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={path}
              stroke="#fff7db"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
    </svg>
  );
}

export function CoopImpact({ variant, t }: { variant: Variant; t: number }) {
  if (t < impact || t >= 0.94) return null;
  const burst = (t - impact) / (0.94 - impact);
  const fade = 1 - burst;
  return (
    <svg
      aria-hidden
      className="spellLight coopImpact"
      data-variant={variant}
      viewBox="-100 -100 200 200"
      style={{ color: colors[variant], opacity: fade }}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle r={22 + burst * 65} strokeWidth="1.5" opacity={fade * 0.65} />
      {variant === "blades" && (
        <g transform={`scale(${0.7 + burst * 0.52}) rotate(${burst * 14})`}>
          <path
            d="M-84 50Q-12 38 64 -76Q37 14 -46 60ZM-81 -54Q-4 -31 80 45Q-7 13 -55 -20Z"
            fill="currentColor"
            strokeWidth="4"
          />
          <path
            d="M-80 51Q-2 24 64 -76M-78 -53Q-13 -25 80 45"
            stroke="#fff8db"
            strokeWidth="3"
          />
        </g>
      )}
      {variant === "thunder" && (
        <g transform={`translate(0 ${burst * 13})`}>
          <path
            d="M-12 -103L-27 -56L11 -63L-8 -14L21 -26L-4 24L2 -13L-34 -4L-16 -48L-48 -42Z"
            fill="#f5eaff"
            strokeWidth="4"
          />
          <path
            d="M-8 14L-47 27L-37 37L-68 52M-1 19L35 22L26 37L65 47M-4 23L3 53L-14 67"
            strokeWidth="3"
          />
        </g>
      )}
      {variant === "wind" && (
        <g
          transform={`rotate(${burst * 100 - 25}) scale(${0.65 + 0.6 * burst})`}
        >
          <path
            d="M-80 11C-86 -49 52 -68 69 -24C85 16 -34 44 -50 13C-62 -9 15 -25 35 -9C49 2 12 13 -1 8
               M-76 31C-19 71 78 34 85 -16 M-54 53C-14 73 38 59 62 43"
            strokeWidth="4"
          />
          <path
            d="M-77 9C-70 -37 48 -62 67 -24M-67 32C-25 57 57 36 75 5"
            stroke="#e8fff3"
            strokeWidth="2"
          />
        </g>
      )}
      {variant === "fire" && (
        <g>
          <ellipse rx={41 + burst * 36} ry={16 + burst * 13} strokeWidth="4" />
          {[0, 1, 2].map((i) => {
            const angle = (i * 2 * Math.PI) / 3 + burst * 4;
            const x = (42 + burst * 30) * Math.cos(angle);
            const y = (16 + burst * 14) * Math.sin(angle);
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <path
                  d="M0 8C-21 6 -20 -11 -11 -24Q-8 -14 -5 -18Q0 -28 0 -41C22 -20 19 4 0 8Z"
                  fill="#e96031"
                  strokeWidth="2"
                />
                <path
                  d="M0 4Q-10 1 -3 -11L4 -22Q13 0 0 4Z"
                  fill="#ffefb7"
                  stroke="none"
                />
              </g>
            );
          })}
        </g>
      )}
      {Array.from({ length: 10 }, (_, i) => (
        <path
          key={i}
          d={`M0 -${29 + burst * (42 + (i % 3) * 14)}v${5 + fade * 9}`}
          transform={`rotate(${i * 36 + 12})`}
          strokeWidth={1 + fade * 2}
        />
      ))}
    </svg>
  );
}
