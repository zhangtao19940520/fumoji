import type { BattleBeat } from "../engine/battle";

// All glyphs are drawn in target space on the same clock as the HP change.
export function SpellLight({
  beat,
  t,
  delta,
}: {
  beat: BattleBeat;
  t: number;
  delta: number;
}) {
  const id = beat.action.slice(6);
  const heal = id.startsWith("mrs-3-") || id.startsWith("mrs-4-");
  const seal = ["mrs-1-8", "mrs-1-9", "mrs-1-10"].includes(id);
  const flame = /^mrs-1-(19|2[0-5])$/.test(id);
  const stone = id === "mrs-1-29" || id === "mrs-1-54";
  const swarm = id === "mrs-1-44";
  const blades = !heal && !seal && !flame && delta < 0;
  const purify =
    heal && id.startsWith("mrs-3-") && Number(id.split("-")[2]) >= 10;
  const color = stone
    ? "#ffad57"
    : swarm
      ? "#c7f559"
      : flame
        ? "#ff793c"
        : purify
          ? "#a2ceff"
          : heal
            ? "#71ffd6"
            : seal
              ? "#ffc15c"
              : blades
                ? "#92eaff"
                : "#c6a5ff";
  const scale = 0.54 + 0.54 * Math.sin(t * Math.PI);
  const count = beat.changes.length > 1 ? 7 : 3;
  return (
    <svg
      className="spellLight"
      aria-hidden
      viewBox="-100 -100 200 200"
      style={{ color, opacity: Math.sin(t * Math.PI) ** 0.55 }}
      fill="none"
      stroke="currentColor"
    >
      <g transform={`scale(${scale}) rotate(${t * 95})`}>
        <circle r="66" strokeWidth="2" strokeDasharray="30 5 2 5" />
        <circle r="61" strokeWidth=".65" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${30 * i})`}
            d="M0 -74L4 -66L0 -56L-4 -66Z"
            fill={i % 3 ? "none" : "currentColor"}
          />
        ))}
      </g>
      {stone ? (
        Array.from({ length: 7 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${(i - 3) * 17} ${57 - Math.sin(t * Math.PI) * (42 + ((i * 37) % 70))}) rotate(${i * 55 + t * 80})`}
          >
            <path
              d="M-13 1L-4 -19L11 -7L9 11L-8 16Z"
              fill="#8e5440"
              strokeWidth="1.6"
            />
            <path d="M-4 -19L2 -1L-13 1Z" fill="#ffcf85" />
          </g>
        ))
      ) : swarm ? (
        Array.from({ length: 16 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${(85 - 55 * t) * Math.cos(i * 2.4 + t * 7)} ${(20 + (i % 4) * 13) * Math.sin(i * 2.4 + t * 7)}) rotate(${i * 47 + t * 120})`}
          >
            <ellipse rx="7" ry="4" fill="#35210b" />
            <path d="M0 -3Q-9 -14 -8 -4L1 0L-4 8Q6 10 0 3Z" fill="#ffe58e" />
          </g>
        ))
      ) : flame ? (
        Array.from({ length: 7 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${(i - 3) * 15} ${54 - Math.sin(t * 3.14) * 24}) scale(1 ${0.55 + Math.sin(i * 2 + t * 12) * 0.25 + 0.5 * t})`}
          >
            <path
              d="M0 20Q-27 2 -14 -38Q-5 -20 0 -100Q38 -14 0 20"
              fill="#ef4d1a"
              fillOpacity=".8"
            />
            <path d="M0 16 Q-14 4 2 -49 Q12 -9 0 16" fill="#fff29b" />
          </g>
        ))
      ) : blades ? (
        Array.from({ length: count }, (_, i) => {
          const f = Math.min(1, Math.max(0, (t - 0.04 * i) * 2.7));
          return (
            <g
              key={i}
              transform={`rotate(${-48 + (i - (count - 1) / 2) * 15}) translate(0 ${-135 + f * 173})`}
              opacity={1 - Math.max(0, t - 0.64) * 2.6}
            >
              <path
                d="M0 0L-6 -22L-2 -114L2 -114L6 -22Z"
                fill="#efffff"
                strokeWidth="2"
              />
              <path d="M0 -12V-132M-14 -108H14" strokeWidth="2" />
            </g>
          );
        })
      ) : seal ? (
        <g transform={`rotate(${-18 + t * 30}) scale(${scale})`}>
          <rect
            x="-22"
            y="-54"
            width="44"
            height="108"
            fill="#ffd77c"
            stroke="#fff4cc"
            strokeWidth="3"
          />
          <path
            d="M-15 -44H15M0 -50V-21L-13 -10L11 -14L-5 2L14 -4L-12 23L10 18L-1 42M-13 -35L13 -26M-12 35L12 44"
            stroke="#a52b18"
            strokeWidth="4"
          />
        </g>
      ) : (
        Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${45 * i - 60 * t}) scale(${scale})`}
            d="M0 0Q-27 -27 0 -55Q27 -27 0 0"
            fill="currentColor"
            fillOpacity=".16"
            strokeWidth="1.4"
          />
        ))
      )}
      {Array.from({ length: 18 }, (_, i) => {
        const a = i * 2.4,
          r = 18 + (i % 5) * 9 + Math.max(0, t - 0.39) * 82;
        return (
          <path
            key={i}
            transform={`translate(${Math.cos(a) * r} ${Math.sin(a) * r + (heal ? 42 - t * 86 : 0)})`}
            fill="#fff"
            d="M0 -5L1 -1L4 0L1 1L0 5L-1 1L-4 0L-1 -1Z"
          />
        );
      })}
    </svg>
  );
}
