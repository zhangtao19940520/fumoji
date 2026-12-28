import { expect, it } from "vitest";
import { createSession } from "../src/app/session";
import { chapter } from "../src/content/chapter";

it("药房买入提示物品，连续卖出按每笔实际收入重新提示铜钱", () => {
  const read = createSession(chapter, undefined, true, "药商").getState;
  function trade(side: "buy" | "sell", quantity: number) {
    const panel = read().view.panel;
    if (panel.mode !== "shop") throw Error("未进入药房");
    read().dispatch({
      type: "trade",
      shopId: "herbs",
      revision: panel.revision,
      itemId: "清凉油",
      quantity,
      side,
    });
    return read().gain;
  }
  expect(trade("buy", 3)?.label).toBe("清凉油 ×3");
  const first = trade("sell", 2);
  expect(first).toMatchObject({ id: "money", label: "铜钱 +40" });
  const second = trade("sell", 1);
  expect(second?.label).toBe("铜钱 +20");
  expect(second?.key).not.toBe(first?.key);
  read().clearGain();
  expect(trade("sell", 1)).toBeUndefined();
});

it("百草地面向金鍪时给出调查提示，取走后恢复普通阻挡", () => {
  const read = createSession(chapter).getState;
  const send = read().dispatch;
  for (const direction of ["left", "left", "up"] as const)
    send({ type: "move", direction });
  expect(read().action).toBe("调查");
  expect(read().message).toContain("空格调查");
  send({ type: "interact" });
  expect(read().gain?.id).toBe("金鍪");
  send({ type: "move", direction: "up" });
  expect(read().action).not.toBe("调查");
  expect(read().message).toBe("前方有阻挡");
});
