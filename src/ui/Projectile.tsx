import { impact, hitStopEnd, type projectile } from "../render/depth/replay";
import { flight } from "../render/depth/flight";

type Kind = NonNullable<ReturnType<typeof projectile>>;
const colors = {
  weapon: "#abeaff",
  star: "#9aeaff",
  dart: "#cffaff",
  thorn: "#b9ff65",
  poison: "#a1ff5a",
  powder: "#d5acff",
  stone: "#ffce87",
  seal: "#ffe572",
};

function Blade({ item }: { item: string }) {
  const wood = item === "blade",
    dark = item === "钨龙剑";
  if (item === "弯月刀")
    return (
      <path
        fill="#c5eeff"
        stroke="#fff"
        d="M58 18H90Q136 32 160 20Q134 50 90 24H58Z"
      />
    );
  return (
    <g>
      <path
        fill="#492919"
        stroke="#f7c26a"
        strokeWidth="2"
        d="M64 17H93V23H64Z"
      />
      <path
        fill={wood ? "#e6a35c" : dark ? "#225566" : "#e5faff"}
        stroke="#fff7cd"
        strokeWidth="1.4"
        d="M90 14L147 16L160 20L147 24L90 26Z"
      />
      <path
        fill={wood ? "#874820" : dark ? "#091733" : "#538299"}
        d="M90 20H158L147 24L90 26Z"
      />
      <path
        fill="#ffcf68"
        stroke="#643524"
        d="M85 20L81 5L91 13L96 20L91 27L81 35Z"
      />
      <circle cx="89" cy="20" r="3" fill="#11564f" />
    </g>
  );
}

function Payload({
  item,
  kind,
  spin,
}: {
  item: string;
  kind: Kind;
  spin: number;
}) {
  if (kind === "weapon") {
    if (item === "双手剑" || item === "明目双剑")
      return (
        <>
          {[-1, 1].map((i) => (
            <g key={i} transform={`rotate(${i * 7} 160 20)`}>
              <Blade item={item} />
            </g>
          ))}
        </>
      );
    return <Blade item={item} />;
  }
  if (kind === "dart")
    return (
      <g stroke="#fff" fill="#5daabc">
        <path
          d={
            item === "寒铁钉"
              ? "M94 11H100V17L160 20L100 23V29H94Z"
              : "M90 20L112 14L160 20L112 26Z"
          }
        />
        <path fill="#f06031" stroke="#ffcc74" d="M100 20L71 9L78 20L71 31Z" />
      </g>
    );
  if (kind === "star" || kind === "thorn") {
    const n = kind === "star" ? 5 : 4;
    return (
      <g transform={`translate(138 20) rotate(${spin})`}>
        {Array.from({ length: n }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${(i * 360) / n})`}
            stroke="#fff"
            fill="currentColor"
            d="M-4 -4L3 -23L7 -6L4 4Z"
          />
        ))}
        <circle r="6" fill="#163247" stroke="#ffe397" strokeWidth="3" />
      </g>
    );
  }
  if (kind === "seal")
    return (
      <g transform={`rotate(${spin} 137 20)`}>
        <rect
          x="114"
          y="7"
          width="46"
          height="26"
          fill="#ffdd79"
          stroke="#fffbdb"
        />
        <path
          stroke="#a12713"
          strokeWidth="3"
          fill="none"
          d="M120 11V28M126 13L133 26L142 12L147 27L154 20M128 20H152"
        />
      </g>
    );
  if (kind === "stone")
    return (
      <path
        transform={`rotate(${spin} 144 20)`}
        stroke="#ffe2ad"
        strokeWidth="2"
        fill="#80614c"
        d="M128 17L137 5L156 10L160 26L141 35L129 29Z"
      />
    );
  return (
    <g transform={`rotate(${spin} 144 20)`}>
      <ellipse
        cx="144"
        cy="20"
        rx="15"
        ry="13"
        fill="#275332"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path fill="currentColor" d="M131 19Q139 12 156 21Q144 40 131 19" />
      <circle cx="140" cy="14" r="4" fill="white" />
    </g>
  );
}

export function Projectile({
  kind,
  item,
  from,
  to,
  height,
  aspect,
  targetHeight,
  bottom,
  t,
}: {
  kind: Kind;
  item: string;
  from: number[];
  to: number[];
  height: number;
  aspect: number;
  targetHeight: number;
  bottom: number;
  t: number;
}) {
  const cloud = kind === "poison" || kind === "powder" || kind === "thorn";
  const lob = kind === "stone" || kind === "powder" || kind === "poison";
  const { progress, left, top, angle } = flight(
    t,
    from,
    to,
    height,
    aspect,
    lob ? 0.27 : 0.04,
    kind === "weapon" ? 0.34 : kind === "dart" ? 0.2 : 0.075,
  );
  const burst = Math.max(0, (t - hitStopEnd) / 0.42);
  if (burst >= 1) return null;
  return (
    <svg
      aria-hidden
      className="projectile"
      data-kind={kind}
      viewBox="0 0 160 40"
      style={{
        // The target square owns the effect so its combat text stays on top.
        left: 50 + ((left - to[0]) * aspect * 100) / targetHeight + "%",
        top: 50 - bottom + ((top - to[1]) * 100) / targetHeight + "%",
        height: (height * 16) / targetHeight + "%",
        transform: `translate(-100%,-50%) rotate(${angle}rad)`,
        color:
          item === "blade"
            ? "#ffcb76"
            : item === "钨龙剑"
              ? "#65ffe5"
              : colors[kind],
        opacity: Math.min(1, t * 22, 1 - burst),
      }}
    >
      {t < hitStopEnd && (
        <>
          {progress > 0 && progress < 1 && (
            <path
              fill="currentColor"
              opacity=".72"
              transform={`translate(135 20) scale(${Math.min(1, progress * 4)} 1)`}
              d="M-190 0L0 -5V5Z M-105 -15L-14 -10V-7Z M-130 16L-25 8V11Z"
            />
          )}
          <Payload item={item} kind={kind} spin={progress * 540} />
        </>
      )}
      {t >= impact && (
        <g transform="translate(160 20)">
          {cloud ? (
            <g transform={`rotate(${(-angle * 180) / Math.PI})`}>
              {Array.from({ length: 15 }, (_, i) => (
                <g
                  key={i}
                  transform={`translate(${Math.sin(i * 2.4) * (23 + burst * 54)} ${Math.cos(i * 2.4) * (18 + burst * 36) - burst * 48})`}
                >
                  <circle
                    r={14 + (i % 5) * 3}
                    fill="currentColor"
                    opacity=".15"
                  />
                  <circle
                    r={2 + (i % 4)}
                    stroke="currentColor"
                    fill="#fff"
                    opacity=".85"
                  />
                </g>
              ))}
            </g>
          ) : (
            <>
              <path
                d="M-118 0L-10 -5L-26 -54L0 -11L18 -44L9 -5L98 0L9 4L22 55L0 10L-15 41L-8 4Z"
                fill="#fffadc"
                transform={`scale(${1 - burst})`}
              />
              {Array.from({ length: 11 }, (_, i) => (
                <path
                  key={i}
                  transform={`rotate(${i * 137}) translate(${burst * 100} 0) scale(${1 - burst})`}
                  fill={i % 2 ? "#fff9db" : "currentColor"}
                  d={`M0 0L8 -2L${37 + (i % 4) * 15} 0L8 2Z`}
                />
              ))}
              <circle r={12 * (1 - burst)} fill="white" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}
