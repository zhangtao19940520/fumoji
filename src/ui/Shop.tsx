import { Icon } from "./Icon";
import { useRef, useEffect, useState } from "react";
import { useGame } from "../app/session";
export function Shop() {
  const { view, dispatch, message } = useGame();
  const [side, select] = useState<"buy" | "sell">("buy");
  const [quantity, setQuantity] = useState(1);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const p = view.panel;
  if (p.mode !== "shop") return null;
  const { shopId, revision } = p;
  const base = { shopId, revision };
  const buy = side === "buy";
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dispatch({ type: "closeShop", ...base });
      }}
      className="market"
      aria-label="潮港商铺"
    >
      <header>
        <strong>潮港商铺</strong>
        <span>铜钱 {view.money}</span>
        <button onClick={() => dispatch({ type: "closeShop", ...base })}>
          离开
        </button>
      </header>
      <section className="tradeOptions">
        <nav>
          {(["buy", "sell"] as const).map((s) => (
            <button
              key={s}
              aria-pressed={side === s}
              onClick={() => {
                select(s);
                setQuantity(1);
              }}
            >
              {s === "buy" ? "买入" : "卖出"}
            </button>
          ))}
        </nav>
        <span>
          数量{" "}
          <button
            aria-label="减少数量"
            disabled={quantity <= 1}
            onClick={() => setQuantity(quantity - 1)}
          >
            −
          </button>{" "}
          {quantity}{" "}
          <button
            aria-label="增加数量"
            disabled={
              quantity >=
              Math.max(
                1,
                ...p.offers.map((o) => (buy ? o.buyLimit : o.sellLimit)),
              )
            }
            onClick={() => setQuantity(quantity + 1)}
          >
            ＋
          </button>
        </span>
      </section>
      {p.offers
        .filter((o) => o[side] !== undefined)
        .map((o) => {
          const price = o[side]!;
          const limit = buy ? o.buyLimit : o.sellLimit;
          return (
            <section className="row" key={o.itemId}>
              <Icon id={o.itemId} />
              <span>
                {o.name}　持有 {o.held}
                <small>{o.description}</small>
                <small>
                  单价 {price} · 最多{buy ? "买" : "卖"} {limit}
                </small>
              </span>
              <button
                aria-label={(buy ? "买入" : "卖出") + o.name}
                disabled={quantity > limit}
                onClick={() => {
                  dispatch({
                    type: "trade",
                    ...base,
                    itemId: o.itemId,
                    side,
                    quantity,
                  });
                  setQuantity(1);
                }}
              >
                {buy ? "−" : "+"}
                {price * quantity} 铜钱
              </button>
            </section>
          );
        })}
      <output aria-live="polite">{message || "仅交易背包中的物品"}</output>
    </dialog>
  );
}
