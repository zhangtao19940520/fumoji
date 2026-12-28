import type { BattleBeat } from "../../engine/battle";
export function battleFloor(
  host: HTMLDivElement,
  read: () => { t: number; beat?: BattleBeat; targets: number[][] },
): () => void;
