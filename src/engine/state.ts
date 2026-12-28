import type { gearChoices, ItemCategory } from "./party";
import type { describeSkill } from "./magic";
import type { offers } from "./shop";
import type {
  Id,
  Point,
  Facing,
  ActorState,
  Slot,
  Stats,
  WearerGender,
} from "../content/types";
export type BattleTag = {
  label: string;
  tone: "gold" | "blue" | "green" | "red" | "brown";
  description: string;
};
export type Unit = {
  unitId: string;
  name: string;
  stats: Stats;
  skills: Id[];
  guarding: boolean;
  source: { actorId: Id } | { enemyId: Id };
  hp: number;
  mp: number;
  level?: number;
  loot?: string;
  immune?: string[];
  effects: { percent?: number; effectId: Id; turnsLeft: number }[];
};
export type BattleState = {
  queued?: Record<string, { id: string; targets: string[] }>;
  plans?: Record<string, { id: string; target: string }>;
  encounter?: boolean;
  battleId: Id;
  round: number;
  turnId: string;
  units: Unit[];
  log: string[];
  order: string[];
  activeUnitId: string;
};
export type World = {
  sceneId: Id;
  position: Point;
  facing: Facing;
  party: Id[];
  actors: Record<Id, ActorState>;
  money: number;
  bag: Record<Id, number>;
  flags: Id[];
  variables: Record<Id, number>;
  rng: { algorithm: string; state: number };
};
export type Frame = { eventId: Id; nodeId: string };
export type Flow =
  | { mode: "explore" }
  | { mode: "dialogue"; stack: Frame[]; promptId: string }
  | { mode: "shop"; stack: Frame[]; shopId: Id }
  | { mode: "battle"; stack: Frame[]; battle: BattleState };
export type GameState = { world: World; flow: Flow; sequence: number };
export type GameView = {
  sceneName: string;
  position: Point;
  facing: Facing;
  money: number;
  bag: {
    itemId: string;
    name: string;
    count: number;
    description: string;
    kind: "gear" | "quest" | "consumable";
    category: ItemCategory;
    allowed: string[];
    slot?: Slot;
    wearerGender?: WearerGender;
    wearers?: string[];
  }[];
  party: (Stats & {
    actorId: string;
    level: number;
    xp: number;
    nextXp?: number;
    remedies?: { id: string; name: string; cost: number; amount: number }[];
    skills: string[];
    skillBook: (ReturnType<typeof describeSkill> & { unlockLevel?: number })[];
    baseStats: Stats;
    gearChoices: ReturnType<typeof gearChoices>;
    equipment: {
      itemId?: string;
      slot: Slot;
      label: string;
      name?: string;
      description?: string;
    }[];
    name: string;
    hp: number;
    mp: number;
  })[];
  canSave: boolean;
  panel:
    | { mode: "explore" }
    | {
        mode: "dialogue";
        promptId: string;
        eventId: string;
        nodeId: string;
        speaker?: string;
        text: string;
        options: { id: string; label: string }[];
      }
    | {
        mode: "shop";
        shopId: Id;
        revision: number;
        offers: ReturnType<typeof offers>;
      }
    | {
        mode: "battle";
        battleId: Id;
        turnId: string;
        encounter?: boolean;
        round: number;
        log: string[];
        activeUnitId: string;
        sealed: boolean;
        units: {
          unitId: string;
          name: string;
          enemy: boolean;
          tags?: BattleTag[];
          hp: number;
          mp: number;
          maxHp: number;
          maxMp: number;
        }[];
        actions: {
          id: string;
          label: string;
          disabled: boolean;
          pick?: boolean;
          consumesWeapon?: boolean;
          hint?: string;
          targetIds: string[];
        }[];
      };
};
