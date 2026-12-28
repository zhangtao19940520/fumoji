import "./storyArt.css";

const cues = {
  "青蝶/chase": "dust",
  "无机子/call": "stack",
  "无机子/ask": "bronze",
  "final/letter": "flight",
  "final/date": "ink",
} as const;
export function storyCue(event: string, node: string) {
  if (node === "memory" && /^lamp[1-8]$/.test(event))
    return event === "lamp4" ? "lean" : "fire";
  return cues[`${event}/${node}` as keyof typeof cues];
}
type Cue = NonNullable<ReturnType<typeof storyCue>>;

function Gold() {
  return (
    <path
      fill="#fff2a0"
      stroke="#eba12c"
      strokeWidth="1"
      style={{ filter: "drop-shadow(0 0 4px #ffbe24)" }}
      d="M0-9L2-2 7 0 2 2 0 9-2 2-7 0-2-2Z"
    />
  );
}
function Butterfly() {
  return (
    <g stroke="#103e43" strokeWidth="2">
      {[-1, 1].map((d) => (
        <g key={d} transform={`scale(${d} 1)`}>
          <g className="wing">
            <path
              fill="url(#jadeWing)"
              d="M0 3Q16-52 81-57Q89-9 43 0Q69 22 38 42L44 62Q10 44 0 3Z"
            />
            <path
              fill="none"
              stroke="#155557"
              d="M2 2Q55-16 78-53M3 3L44 0M4 4Q33 14 38 41M8 0L44-41"
            />
            <path
              fill="#dafbe5"
              stroke="none"
              d="M20-14Q42-47 75-52L51-37Z M11 8Q45 5 44 23Z"
            />
            {[
              [70, -34],
              [61, -21],
              [50, -12],
              [34, 28],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="3" fill="#bff7da" />
            ))}
            {d === 1 && (
              <g transform="translate(61 -21)">
                <Gold />
              </g>
            )}
          </g>
        </g>
      ))}
      <path d="M-2-8Q-6-24-16-26M2-8Q6-24 16-26" fill="none" />
      <ellipse rx="4" ry="17" fill="#81582c" />
    </g>
  );
}
function Seal() {
  return (
    <g transform="rotate(-6)" fill="#a5361d">
      <rect x="-16" y="-16" width="32" height="32" rx="3" />
      <rect
        x="-13"
        y="-13"
        width="26"
        height="26"
        stroke="#f5bf83"
        fill="none"
      />
      <text textAnchor="middle" y="4" fontSize="11" fill="#ffe4aa">
        忘忧
      </text>
    </g>
  );
}
function Envelope() {
  return (
    <g stroke="#744728" strokeWidth="2">
      <rect x="-87" y="-42" width="174" height="84" fill="url(#ricePaper)" />
      <path fill="#d8ac69" d="M-86 41L0-16 86 41Z" />
      <path fill="url(#ricePaper)" d="M-87-42H87L0 9Z" />
      <path d="M-87 3H87" stroke="#963820" strokeWidth="4" />
      <g stroke="none">
        <Seal />
      </g>
    </g>
  );
}
function Lamp({ lit }: { lit: boolean }) {
  return (
    <g transform="translate(0 13)" stroke="#382b20" strokeWidth="2">
      <path
        fill="url(#oldBronze)"
        d="M-23 38H23Q5 82 58 89L65 99Q0 113-65 99L-58 89Q-5 82-23 38Z"
      />
      <ellipse cy="58" rx="22" ry="8" fill="url(#oldBronze)" />
      <path fill="url(#oldBronze)" d="M-98-8Q-80 51 0 48Q80 51 98-8Z" />
      <path
        fill="none"
        stroke="#f4ce7b"
        d="M-79 16Q0 50 79 16M-60 95Q0 107 60 95"
      />
      <ellipse
        cy="-8"
        rx="99"
        ry="21"
        fill="#997037"
        stroke="#f1cd83"
        strokeWidth="4"
      />
      <ellipse cy="-6" rx="86" ry="14" fill="#192e29" />
      <path
        stroke="#9c9554"
        fill="none"
        d="M-69-8Q-60-14-24-15M15 3Q63 1 72-5"
      />
      {lit && (
        <>
          <path stroke="#2b1a11" strokeWidth="6" d="M0-5L-2-24" />
          <g transform="translate(-2 -19)" stroke="none">
            <g className="toWick">
              <Gold />
            </g>
            <g className="ignite">
              <g className="flameTip">
                <path
                  fill="#ff8a24"
                  d="M0 0C-42-18 6-51-7-94C13-69 44-14 0 0"
                />
                <path fill="#fff8a0" d="M0 0Q-20-13 2-55Q21-16 0 0" />
              </g>
            </g>
          </g>
        </>
      )}
    </g>
  );
}
export function StoryArt({ cue }: { cue: Cue }) {
  const lit = cue === "fire" || cue === "lean";
  return (
    <svg
      aria-hidden="true"
      className={"storyArt " + cue}
      viewBox="-260 -155 520 310"
    >
      <defs>
        {Object.entries({
          jadeWing: ["#133943", "#55dfcb", "#14747e", "#102f3a"],
          ricePaper: ["#b58750", "#f2d699", "#ffe9b8", "#d19e60"],
          oldBronze: [
            "#23473f",
            "#d19c51",
            "#f6d989",
            "#986732",
            "#24403a",
            "#87622d",
          ],
        }).map(([id, colors]) => (
          <linearGradient key={id} id={id}>
            {colors.map((color, i) => (
              <stop
                key={i}
                offset={i / (colors.length - 1)}
                stopColor={color}
              />
            ))}
          </linearGradient>
        ))}
      </defs>
      {cue === "dust" && (
        <g transform="rotate(-14) scale(1.55)">
          <Butterfly />
        </g>
      )}
      {cue === "stack" &&
        Array.from({ length: 17 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${i < 9 ? -77 : 77} ${62 - (i % 9) * 13}) rotate(${i < 9 ? -10 : 9})`}
          >
            <g className="slip" style={{ animationDelay: i * 32 + "ms" }}>
              <Envelope />
            </g>
          </g>
        ))}
      {(lit || cue === "bronze") && <Lamp lit={lit} />}
      {cue === "flight" && (
        <g className="delivery">
          <path
            stroke="#da7831"
            strokeWidth="3"
            fill="none"
            d="M0-53Q37-35 0 53"
          />
          <g transform="translate(0 58) rotate(8)">
            <Envelope />
          </g>
          <g transform="translate(0 -57)">
            <Butterfly />
          </g>
        </g>
      )}
      {cue === "ink" && (
        <g transform="rotate(-5)">
          <g className="unfold">
            <path
              fill="url(#ricePaper)"
              stroke="#694025"
              strokeWidth="3"
              d="M-120-117L117-115L120 115L-119 118Z"
            />
            <path
              fill="none"
              stroke="#ae713c"
              opacity=".55"
              d="M-107-105H106V105H-107Z M-119-37H118M-119 40H119"
            />
            <g
              fill="#34211b"
              fontSize="29"
              fontWeight="bold"
              style={{ writingMode: "vertical-rl" }}
            >
              <text x="65" y="-84">
                今日午时
              </text>
              <text x="15" y="-84">
                黑风自山
              </text>
              <text x="-35" y="-84">
                顶而来
              </text>
            </g>
            <g transform="translate(-70 71) scale(1.3)">
              <Seal />
            </g>
            <g className="wet">
              <circle cx="-34" cy="3" r="8" fill="#211815" />
              <circle cx="-26" cy="18" r="3" fill="#34231a" />
              <path stroke="#eccea3" strokeWidth="2" d="M-39 2q1-5 6-4" />
            </g>
          </g>
        </g>
      )}
      {(lit || cue === "dust" || cue === "flight") &&
        Array.from({ length: 21 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${((i * 53) % 245) - 122} ${((i * 31) % 90) - 80})`}
          >
            <path
              className="pollen"
              style={{ animationDelay: -i * 0.19 + "s" }}
              fill="#ffe58e"
              d="M0-6L1-1 4 0 1 1 0 6-1 1-4 0-1-1Z"
            />
          </g>
        ))}
    </svg>
  );
}
