import type { Catalog } from "../content/validate";
import type { World } from "./state";
import { describe, gearInfo, itemCategory } from "./party";

export type Trade = {
  type: "trade";
  shopId: string;
  revision: number;
  side: "buy" | "sell";
  itemId: string;
  quantity: number;
};
export type ShopCommand =
  Trade | { type: "closeShop"; shopId: string; revision: number };

export function offers(c: Catalog, w: World, shopId: string) {
  return c.shops.get(shopId)!.offers.map((o) => {
    const item = c.items.get(o.itemId)!;
    const held = w.bag[o.itemId] ?? 0;
    const space = item.stackLimit - held;
    return {
      ...o,
      name: item.name,
      description: describe(item),
      category: itemCategory(item),
      ...gearInfo(c, item),
      held,
      buyLimit:
        o.buy === undefined
          ? 0
          : Math.min(space, o.buy ? Math.floor(w.money / o.buy) : space),
      sellLimit:
        o.sell === undefined
          ? 0
          : Math.min(
              held,
              o.sell
                ? Math.floor((Number.MAX_SAFE_INTEGER - w.money) / o.sell)
                : held,
            ),
    };
  });
}

export function trade(c: Catalog, w: World, cmd: Trade) {
  const { itemId, quantity, side } = cmd;
  if (!Number.isSafeInteger(quantity) || quantity < 1)
    throw Error("请输入正整数数量");
  const offer = offers(c, w, cmd.shopId).find((o) => o.itemId === itemId);
  if (
    !offer ||
    (side !== "buy" && side !== "sell") ||
    offer[side] === undefined
  )
    throw Error("商店不提供该交易");
  const buy = side === "buy";
  const total = offer[side] * quantity;
  const money = w.money + (buy ? -total : total);
  const count = offer.held + (buy ? quantity : -quantity);
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(money))
    throw Error("金额超出范围");
  if (money < 0) throw Error("铜钱不足");
  if (count < 0) throw Error("背包物品不足");
  if (count > c.items.get(itemId)!.stackLimit) throw Error("背包已满");
  w.money = money;
  if (count) w.bag[itemId] = count;
  else delete w.bag[itemId];
  return (
    (buy ? "买入" : "卖出") +
    offer.name +
    " ×" +
    quantity +
    " · 铜钱 " +
    (buy ? "−" : "+") +
    total
  );
}
