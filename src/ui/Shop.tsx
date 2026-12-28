import { useContext, useEffect, useRef, useState } from "react";
import { SessionContext, useGame } from "../app/session";
import goods from "../render/art/village-goods.webp";
import { portraitOf } from "../render/depth/residents";
import { Icon } from "./Icon";
import { GearGender, genderLabel } from "./GearGender";
import { ItemRise } from "./ItemRise";
import { itemCategoryLabels } from "./itemCategories";
import "./shop.css";

type Side = "buy" | "sell";
type Reply = "welcome" | "browse" | "sell" | "bought" | "sold";

const merchants = {
  herbs: {
    name: "药商",
    theme: "herbs",
    prop: "100% 100%",
    welcome: "少侠，山路难走。先看看伤药，真气不足的话，我这儿也备了回神丹。",
    browse: "伤药和丹丸各有各的用处。你挑一味，我给你看看药性。",
    sell: "多余的药材放这儿吧，我称过便给你结钱。",
    bought: "药我替你包好了。进洞前记得收在顺手的地方。",
    sold: "称好了，铜钱你收着。",
  },
  smith: {
    name: "铁匠",
    theme: "forge",
    prop: "66.67% 0%",
    welcome: "来，把剑拿起来试试手。轻重趁不趁手，光瞧可瞧不出来。",
    browse: "铁剑轻便，双手剑沉些。挑好了，看看谁使得顺手。",
    sell: "闲着的兵刃拿来瞧瞧，好铁回炉还能再打。",
    bought: "刃已经磨过了。带走吧，路上留神。",
    sold: "这料还能用，铜钱给你。",
  },
  market: {
    name: "杂货掌柜",
    theme: "cloth",
    prop: "0% 33.33%",
    welcome: "进来慢慢挑。衣裳、鞋履、路上用的药，柜上都备着呢。",
    browse: "要走远路的话，鞋和药都看看。我把价钱写在签上了。",
    sell: "包里有用不上的东西？摆上柜来，我给你算一算。",
    bought: "包好啦。钱货两清，路过村里再来坐坐。",
    sold: "这笔入账了，你点点铜钱。",
  },
  harbor: {
    name: "商人",
    theme: "herbs",
    welcome: "来看看吧，出海前把要用的东西备齐。",
    browse: "价钱都写在签上，挑好告诉我。",
    sell: "有多余的物件就拿来，我瞧瞧。",
    bought: "拿好。等风稳了再出船。",
    sold: "数好了，铜钱收着。",
  },
} as const;

const sideLabels = { buy: "买入", sell: "卖出" } as const;

export function Shop() {
  const { mountain, view, dispatch } = useGame();
  const store = useContext(SessionContext);
  const [side, selectSide] = useState<Side>("buy");
  const [itemId, selectItem] = useState<string>();
  const [quantity, setQuantity] = useState(1);
  const [reply, setReply] = useState<Reply>("welcome");
  const [receipt, setReceipt] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const shelves = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const panel = view.panel;
  if (panel.mode !== "shop") return null;
  const { shopId, revision } = panel;
  const title = mountain
    ? shopId === "herbs"
      ? "三清药铺"
      : view.sceneName
    : "潮港商铺";
  const merchant =
    merchants[shopId as keyof typeof merchants] ?? merchants.harbor;
  const portrait = portraitOf(merchant.name);
  const buy = side === "buy";
  const label = sideLabels[side];
  const visible = panel.offers.filter(
    (offer) => offer[side] !== undefined && (buy || offer.held > 0),
  );
  const selected =
    visible.find((offer) => offer.itemId === itemId) ?? visible[0];
  const price = selected?.[side] ?? 0;
  const limit = (buy ? selected?.buyLimit : selected?.sellLimit) ?? 0;
  const blocked =
    selected && limit === 0
      ? buy
        ? view.money < price
          ? "铜钱不足"
          : "背包已满"
        : "金额超出范围"
      : undefined;
  const close = () => dispatch({ type: "closeShop", shopId, revision });

  function changeSide(next: Side) {
    selectSide(next);
    selectItem(undefined);
    setQuantity(1);
    setReply(next === "buy" ? "browse" : "sell");
    setReceipt("");
    shelves.current?.scrollTo(0, 0);
  }

  function transact() {
    if (!selected || quantity > limit) return;
    dispatch({
      type: "trade",
      shopId,
      revision,
      itemId: selected.itemId,
      side,
      quantity,
    });
    const result = store.getState();
    setReceipt(result.message);
    if (
      result.view.panel.mode === "shop" &&
      result.view.panel.revision !== revision
    ) {
      setQuantity(1);
      setReply(buy ? "bought" : "sold");
    }
  }

  return (
    <dialog
      ref={dialog}
      className="market"
      data-theme={merchant.theme}
      aria-labelledby="market-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <ItemRise />
      <header className="marketHeading">
        <div className="marketTitle">
          <span className="marketMark">
            <Icon id="item" />
          </span>
          <h2 id="market-title">{title}</h2>
        </div>
        <span className="marketWallet">
          <Icon id="money" />
          <b>{view.money}</b> 铜钱
        </span>
        <button className="marketClose" onClick={close}>
          离开
        </button>
      </header>

      <div className="marketBody">
        <section className="marketCatalog" aria-label="货架">
          <div className="marketBrowse">
            <nav aria-label="交易方式">
              {(["buy", "sell"] as const).map((option) => (
                <button
                  key={option}
                  aria-pressed={side === option}
                  onClick={() => changeSide(option)}
                >
                  {sideLabels[option]}
                </button>
              ))}
            </nav>
            <span>
              {buy ? "在售" : "可卖"} {visible.length} 种
            </span>
          </div>
          <div className="marketShelves" ref={shelves}>
            {visible.length ? (
              <div className="marketGrid">
                {visible.map((offer) => (
                  <button
                    className="marketGoods"
                    key={offer.itemId}
                    aria-label={offer.name}
                    aria-description={[
                      itemCategoryLabels[offer.category],
                      offer.wearerGender && genderLabel[offer.wearerGender],
                    ]
                      .filter(Boolean)
                      .join("，")}
                    aria-pressed={offer.itemId === selected?.itemId}
                    onClick={() => {
                      selectItem(offer.itemId);
                      setQuantity(1);
                    }}
                  >
                    <span className="marketGoodsIcon">
                      <Icon
                        id={offer.itemId}
                        fallback={
                          offer.slot ??
                          (offer.category === "dart" ||
                          offer.category === "medicine"
                            ? offer.category
                            : "item")
                        }
                      />
                    </span>
                    <span className="marketGoodsText">
                      <strong>
                        {offer.name} <GearGender gender={offer.wearerGender} />
                      </strong>
                      <small>
                        <span
                          className="marketCategory"
                          data-category={offer.category}
                        >
                          {itemCategoryLabels[offer.category]}
                        </span>
                        <span>持有 {offer.held}</span>
                      </small>
                    </span>
                    <span className="marketPrice">
                      <Icon id="money" />
                      {offer[side]}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="marketEmpty">
                {buy ? "店里暂时没有货品" : "背包里没有本店收购的物品"}
              </p>
            )}
          </div>
        </section>

        <aside className="marketCounter" aria-label="柜台">
          <div className="marketMerchant">
            <div className="marketScene" aria-hidden="true">
              {"prop" in merchant && (
                <span
                  className="marketProp"
                  style={{
                    backgroundImage: `url("${goods}")`,
                    backgroundPosition: merchant.prop,
                  }}
                />
              )}
              {portrait ? (
                <span className="marketPortrait" style={portrait} />
              ) : (
                <Icon id="item" />
              )}
            </div>
            <div className="marketSpeech">
              <b>{merchant.name}</b>
              <p aria-live="polite">{merchant[reply]}</p>
            </div>
          </div>

          {selected && (
            <div className="marketCheckout">
              <h2>{selected.name}</h2>
              <p className="marketDetails">
                {selected.description}
                {selected.wearers && (
                  <span>适用 · {selected.wearers.join("、")}</span>
                )}
              </p>
              <div className="marketQuantityRow">
                <span>
                  数量{" "}
                  <small>
                    {blocked ?? `最多${buy ? "买" : "卖"} ${limit}`}
                  </small>
                </span>
                <div className="marketStepper">
                  <button
                    aria-label="减少数量"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity(quantity - 1)}
                  >
                    −
                  </button>
                  <span aria-live="polite">{quantity}</span>
                  <button
                    aria-label="增加数量"
                    disabled={quantity >= limit}
                    onClick={() => setQuantity(quantity + 1)}
                  >
                    ＋
                  </button>
                </div>
              </div>
              <div className="marketSettle">
                <span>
                  {buy ? "应付" : "可得"} <b>{price * quantity}</b> 铜钱
                </span>
                <button
                  className="marketCommit"
                  aria-label={label + selected.name}
                  disabled={quantity > limit}
                  onClick={transact}
                >
                  确认{label}
                </button>
              </div>
            </div>
          )}
          <p className="marketReceipt" role="status">
            {receipt}
          </p>
        </aside>
      </div>
    </dialog>
  );
}
