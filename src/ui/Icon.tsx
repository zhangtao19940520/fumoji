const sword = "M4 20 17 7l4-4-1 6L8 19M4 13l7 7M3 19l2 2";
const shapes: Record<string, string> = {
  "demo.saber": sword,
  basic: sword,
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
export function Icon({ id }: { id: string }) {
  const item = id.replace(/^item:/, "");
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
      <path d={shapes[item] ?? "M12 3 21 12 12 21 3 12Z"} />
    </svg>
  );
}
