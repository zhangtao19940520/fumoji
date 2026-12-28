import type { useSession } from "../../app/session";
import type { Point } from "../../content/types";
export type Navigate = (p: Point, object: boolean) => void;
export function landscape(
  host: HTMLDivElement,
  store: typeof useSession,
  ready: {
    isRoom: (id: string) => boolean;
    go: (fn: Navigate | null) => void;
    nameOf: (id: string) => string;
  },
): Promise<() => void>;
