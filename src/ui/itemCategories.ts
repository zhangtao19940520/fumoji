import type { ItemCategory } from "../engine/party";

export const itemCategoryLabels = {
  medicine: "药品",
  dart: "暗器",
  gear: "装备",
  misc: "杂项",
  quest: "任务物品",
} satisfies Record<ItemCategory, string>;
