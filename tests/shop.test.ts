import { it, expect } from "vitest";
import raw from "../content/demo.json";
import type { ContentPack } from "../src/content/types";
import { createGame } from "../src/engine/game";
import type { Trade } from "../src/engine/shop";

const pack = raw as unknown as ContentPack;
const game = createGame(pack);
function market() {
  const state = game.start();
  state.world.facing = "left";
  const r = game.step(state, { type: "interact" });
  if (!r.ok) throw Error(r.reason);
  return r.state;
}
const buy: Trade = {
  type: "trade",
  shopId: "demo.pier",
  revision: 1,
  itemId: "demo.tea",
  side: "buy",
  quantity: 2,
};
it("buys, rejects duplicates, sells and resumes the event", () => {
  const before = market();
  expect(game.project(before).view.canSave).toBe(false);
  expect(game.step(before, { type: "move", direction: "up" }).ok).toBe(false);
  const bought = game.step(before, buy);
  if (!bought.ok) throw Error(bought.reason);
  expect(bought.state.world).toMatchObject({
    money: 2,
    bag: { "demo.tea": 5 },
  });
  expect(before.world.bag["demo.tea"]).toBe(3);
  expect(game.step(bought.state, buy).ok).toBe(false);
  const sold = game.step(bought.state, {
    ...buy,
    revision: 2,
    side: "sell",
    quantity: 5,
  });
  if (!sold.ok) throw Error(sold.reason);
  expect(sold.state.world.money).toBe(7);
  expect(sold.state.world.bag["demo.tea"]).toBeUndefined();
  const closed = game.step(sold.state, {
    type: "closeShop",
    revision: 3,
    shopId: buy.shopId,
  });
  expect(closed).toMatchObject({
    ok: true,
    state: { flow: { mode: "explore" } },
  });
});
it("rejects invalid trades atomically", () => {
  const state = market();
  const copy = structuredClone(state);
  const bad: Partial<Trade>[] = [
    { quantity: -1 },
    { quantity: 0 },
    { quantity: 1.1 },
    { quantity: 4 },
    { itemId: "demo.saber", quantity: 1 },
    { itemId: "demo.shell" },
    { itemId: "demo.blade" },
    { side: "sell", quantity: 4 },
    { shopId: "other" },
  ];
  for (const patch of bad)
    expect(game.step(state, { ...buy, ...patch }).ok).toBe(false);
  expect(state).toEqual(copy);
});
it("rejects duplicate, quest and invalid price definitions", () => {
  for (const offer of [
    { itemId: "demo.tea", buy: 1 },
    { itemId: "demo.shell", buy: 1 },
    { itemId: "demo.blade", buy: -1 },
  ]) {
    const data = structuredClone(pack);
    if (offer.buy < 0) data.shops[0].offers = [];
    data.shops[0].offers.push(offer);
    expect(() => createGame(data)).toThrow("demo.pier");
  }
});
