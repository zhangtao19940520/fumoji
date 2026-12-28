import { impact, type TwinStrike } from "../render/depth/replay";

const arcs = {
  cross:
    "M-185 -174Q-33 -61 94 106Q-78 -93 -185 -174 M-165 162Q-29 69 99 -99Q-77 81 -165 162",
  rush: "M-211 -31L35 -28L-143 -20Z M-202 29L30 27L-110 34Z",
  dive: "M-133 -183Q-89 -26 23 73Q-111 -18 -133 -183 M-85 -190Q-53 -53 95 22Q-73 -28 -85 -190",
};
export function TwinLight({
  move,
  contact,
  tilt,
  t,
}: {
  move: TwinStrike;
  contact: number[];
  tilt: string;
  t: number;
}) {
  return (
    <svg
      aria-hidden
      className="twinLight"
      viewBox="0 0 512 512"
      style={{
        rotate: tilt,
        opacity: Math.max(0, Math.min(1, (t - 0.27) * 11, (0.67 - t) * 6)),
      }}
    >
      <g transform={`translate(${contact.join(" ")})`}>
        <path
          d={arcs[move]}
          fill="#ffb351"
          stroke="#ff8838"
          strokeWidth="9"
          opacity=".56"
        />
        <path d={arcs[move]} fill="#fffbd2" stroke="#fff5c4" strokeWidth="2" />
        {t >= impact && (
          <g
            transform={`scale(${Math.max(0, 1 - (t - impact) * 4)})`}
            fill="#fffce2"
          >
            <path d="M-98 0L-13 -9L-33 -54L-6 -17L0 -89L9 -14L45 -49L14 -6L97 0L10 9L25 44L4 14L0 80L-8 12L-52 43L-14 6Z" />
          </g>
        )}
      </g>
    </svg>
  );
}
