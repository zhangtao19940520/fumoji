export type Id = string;
export type Point = { x: number; y: number };
export type Facing = "up" | "right" | "down" | "left";
export type Versions = { contentVersion: string; rulesVersion: string };
export type ContentPack = Versions & {
  schemaVersion: number;
  combatRules?: "mountain";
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
  tiles?: number[][];
  events?: Record<string, number[][]>;
  foreground?: string[];
  imageKey?: Id;
};
export type SceneDef = {
  sceneId: Id;
  name: string;
  mapId: Id;
  allowSave: boolean;
  scriptedLanding?: Point;
  encounter?: {
    chance: number;
    events: Id[];
    rollOnAttempt?: boolean;
    requiresAny?: Id[];
    poolSwitch?: { flag: Id; value: boolean };
    alternateFlag?: Id;
  };
  spawn: Point;
  spawns: Record<string, Point>;
  objects: (Point & {
    id: string;
    solid: boolean;
    hideWhen?: Id[];
    showWhen?: Id;
    unlessFlag?: Id;
    interact: Id;
    spriteKey?: Id;
    /** Facing any of these tiles targets the object instead of its sprite anchor. */
    interactionPoints?: Point[];
    presentation?: "note" | "hidden";
  })[];
  exits: (Point & {
    id: string;
    eventId?: Id;
    requiresFlag?: Id;
    unlessFlag?: Id;
    setFlag?: { flag: Id; value: boolean };
    to: Id;
    spawn: string;
  })[];
  triggers: (Point & { id: string; eventId: Id; unlessFlag?: Id })[];
};
export type Stats = {
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  speed: number;
  spirit?: number;
  luck?: number;
};
export type ActorDef = {
  actorId: Id;
  name: string;
  initialGear?: Partial<Record<Slot, Id>>;
  levels: (Stats & { level: number; minXp: number; learn: Id[] })[];
};
export type Slot = "weapon" | "armor" | "accessory" | "head" | "feet";
export type WearerGender = "male" | "female";
export type Permanent = Partial<
  Record<"maxHp" | "maxMp" | "spirit" | "attack" | "defense", number>
>;
export type Effect =
  { kind: "heal"; amount: number } | { kind: "damage"; power: number };
export type SkillDef = {
  skillId: Id;
  name: string;
  mpCost: number;
  target: "self" | "ally" | "enemy" | "allEnemies" | "allAllies";
  perAlly?: boolean;
  status?: { id: "眠" | "封" | "乱" | "毒"; turns: number };
  cleanse?: string[];
  revive?: number;
  steal?: boolean;
  modifiers?: {
    stat: "attack" | "defense" | "speed";
    percent: number;
    turns: number;
  }[];
  effects: Effect[];
};
export type ItemDef = { itemId: Id; name: string; stackLimit: number } & (
  | {
      kind: "consumable";
      restoreMp?: number;
      mpPercent?: number;
      permanent?: Permanent;
      allEnemies?: boolean;
      cleanse?: string[];
      modifiers?: SkillDef["modifiers"];
      status?: SkillDef["status"];
      useIn: "field" | "battle" | "both";
      effects: Effect[];
    }
  | {
      kind: "gear";
      slot: Slot;
      allowedActors: Id[];
      bonus: Partial<Stats>;
      wearerGender?: WearerGender;
    }
  | { kind: "quest" }
);
export type ShopDef = {
  shopId: Id;
  offers: { itemId: Id; buy?: number; sell?: number }[];
};
export type ActorState = {
  level?: number;
  xp: number;
  hp: number;
  mp: number;
  extraSkills: Id[];
  permanent?: Permanent;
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
  | { op: "join"; actorId: Id; next: string }
  | { op: "rest"; party?: boolean; restoreMp?: boolean; next: string }
  | { op: "money"; delta: number; next: string }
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
  iq?: number;
  xp?: number;
  money?: number;
  strike?: SkillDef["status"];
  level?: number;
  drop?: Id;
  loot?: Id;
  immune?: string[];
  name: string;
  stats: Stats;
  skills: Id[];
  actions: { action: "basic" | { skillId: Id }; weight: number }[];
};
export type BattleDef = {
  battleId: Id;
  enemies: Id[];
  canFlee: boolean;
  randomGroup?: boolean;
  reward: {
    xpEach: number;
    money: number;
    drops: { itemId: Id; count: number; chance: number }[];
  };
};
