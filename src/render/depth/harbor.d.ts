import type { useSession } from "../../app/session";
export function createHarbor(
  host: HTMLDivElement,
  store: typeof useSession,
  fallback: () => void,
): Promise<() => void>;
