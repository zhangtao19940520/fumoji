import type { useSession } from "../../app/session";
import type { Playback } from "./replay";
export function createDuel(
  host: HTMLDivElement,
  store: typeof useSession,
  fallback: () => void,
  show: (frame?: Playback) => void,
): Promise<() => void>;
