export type Id = string;
export type Point = { x: number; y: number };
export type Facing = "up" | "right" | "down" | "left";
export type Versions = { contentVersion: string; rulesVersion: string };
export type ContentPack = Versions & {
  schemaVersion: number;
  entry: { sceneId: Id; party: Id[]; bag?: Record<Id, number>; money: number };
  assets: Record<Id, string>;
  flags: Id[];
  variables: Record<Id, number>;
  maps: MapDef[];
  scenes: SceneDef[];
  events: EventDef[];
  actors: ActorDef[];
  skills: SkillDef[];
  items: ItemDef[];
  shops: ShopDef[];
  enemies: EnemyDef[];
  battles: BattleDef[];
};
export type MapDef = {
  mapId: Id;
  width: number;
  height: number;
  blocked: string[];
  foreground?: string[];
  imageKey?: Id;
};
export type SceneDef = {
  sceneId: Id;
  name: string;
  mapId: Id;
  allowSave: boolean;
  spawn: Point;
  spawns: Record<string, Point>;
  objects: (Point & {
    id: string;
    solid: boolean;
    interact: Id;
    spriteKey?: Id;
  })[];
  exits: (Point & { id: string; requiresFlag?: Id; to: Id; spawn: string })[];
  triggers: (Point & { id: string; eventId: Id; unlessFlag?: Id })[];
};
export type Stats = {
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  speed: number;
};
export type ActorDef = {
  actorId: Id;
  name: string;
  levels: (Stats & { level: number; minXp: number; learn: Id[] })[];
};
export type Slot = "weapon" | "armor" | "accessory";
export type Effect =
  { kind: "heal"; amount: number } | { kind: "damage"; power: number };
export type SkillDef = {
  skillId: Id;
  name: string;
  mpCost: number;
  target: "self" | "ally" | "enemy" | "allEnemies";
  effects: Effect[];
};
export type ItemDef = { itemId: Id; name: string; stackLimit: number } & (
  | {
      kind: "consumable";
      useIn: "field" | "battle" | "both";
      effects: Effect[];
    }
  | { kind: "gear"; slot: Slot; allowedActors: Id[]; bonus: Partial<Stats> }
  | { kind: "quest" }
);
export type ShopDef = {
  shopId: Id;
  offers: { itemId: Id; buy?: number; sell?: number }[];
};
export type ActorState = {
  xp: number;
  hp: number;
  mp: number;
  extraSkills: Id[];
  gear: Partial<Record<Slot, Id>>;
};
export type Condition =
  | { flag: Id; equals: boolean }
  | { variable: Id; atLeast: number }
  | { itemId: Id; atLeast: number };
export type EventNode =
  | { op: "say"; speaker: string; text: string; next: string }
  | {
      op: "choose";
      text: string;
      options: { id: string; label: string; next: string }[];
    }
  | { op: "branch"; test: Condition; yes: string; no: string }
  | { op: "flag"; key: Id; value: boolean; next: string }
  | { op: "add"; key: Id; delta: number; next: string }
  | { op: "item"; itemId: Id; delta: number; next: string; failed: string }
  | { op: "shop"; shopId: Id; next: string }
  | {
      op: "battle";
      restBefore?: boolean;
      battleId: Id;
      win: string;
      lose: string;
      flee: string;
    }
  | { op: "transfer"; sceneId: Id; spawn: string; next: string }
  | { op: "end" };
export type EventDef = {
  eventId: Id;
  start: string;
  nodes: Record<string, EventNode>;
};
export type EnemyDef = {
  enemyId: Id;
  name: string;
  stats: Stats;
  skills: Id[];
  actions: { action: "basic" | { skillId: Id }; weight: number }[];
};
export type BattleDef = {
  battleId: Id;
  enemies: Id[];
  canFlee: boolean;
  reward: {
    xpEach: number;
    money: number;
    drops: { itemId: Id; count: number; chance: number }[];
  };
};
