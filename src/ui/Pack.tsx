import type { Slot } from "../content/types";
import { gain, useAudioSettings } from "../render/audio/settings";
import equipSound from "../render/audio/equip.wav";
import { Icon } from "./Icon";
import { GearGender } from "./GearGender";
import { SkillBook } from "./SkillBook";
import { itemCategoryLabels as categories } from "./itemCategories";
import { useEffect, useContext, useRef, useState } from "react";
import { SessionContext, useGame } from "../app/session";

import "./pack.css";
type Category = keyof typeof categories;
const categoryKeys = Object.keys(categories) as Category[];
const attributes = {
  attack: "攻击",
  defense: "防御",
  speed: "身法",
  spirit: "灵力",
  luck: "吉运",
} as const;
type Sheet = "角色" | "背包";
export function Pack({
  initial,
  close,
}: {
  initial: Sheet;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const overview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [sheet, show] = useState(initial);
  const [rolePage, setRolePage] = useState<"概览" | "技能">("概览");
  const [slot, setSlot] = useState<Slot>();
  const picker = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (slot) picker.current?.showModal();
  }, [slot]);
  const [useItemId, setUseItemId] = useState<string>();
  const itemPicker = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (useItemId) itemPicker.current?.showModal();
  }, [useItemId]);
  const [category, filter] = useState<Category>("medicine");
  const [acted, mark] = useState(false);
  const role = sheet === "角色";
  const { view, message, dispatch: send } = useGame();
  const dispatch = (cmd: Parameters<typeof send>[0]) => {
    mark(true);
    send(cmd);
  };
  const items = view.bag.filter((item) => item.category === category);
  const store = useContext(SessionContext);
  const sound = useRef<HTMLAudioElement>(null);
  const volume = useAudioSettings((s) => gain(s.effects));
  useEffect(() => {
    if (sound.current) sound.current.volume = volume;
  }, [volume]);
  const [selected, select] = useState(view.party[0].actorId);
  const a = view.party.find((m) => m.actorId === selected) ?? view.party[0];
  const roster = useRef<HTMLDivElement>(null);
  const multiple = view.party.length > 1;
  const switchMember = (id: string) => {
    select(id);
    mark(false);
    overview.current?.scrollTo(0, 0);
  };
  const cycle = (delta: number) => {
    const index =
      (view.party.indexOf(a) + delta + view.party.length) % view.party.length;
    switchMember(view.party[index].actorId);
  };
  useEffect(() => {
    if (selected !== a.actorId) select(a.actorId);
    roster.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [a.actorId, selected, sheet, view.party]);
  const actorId = a.actorId;
  type BagItem = (typeof view.bag)[number];
  const itemToUse = view.bag.find((item) => item.itemId === useItemId);
  const current = a.equipment.find((e) => e.slot === slot);
  const choices = a.gearChoices.filter((item) => item.slot === slot);
  const equip = (
    item: Pick<BagItem, "itemId" | "name">,
    recipient = actorId,
  ) => {
    dispatch({ type: "equip", actorId: recipient, itemId: item.itemId });
    const result = store.getState();
    if (result.message !== "已装备" + item.name) return;
    picker.current?.close();
    if (sound.current) {
      sound.current.currentTime = 0;
      void sound.current.play().catch(() => {});
    }
  };
  const bagAction = (item: BagItem) => {
    if (item.kind === "quest") return null;
    const enabled = item.allowed.includes(actorId);
    if (item.kind !== "gear")
      return (
        <button
          disabled={item.allowed.length === 0}
          aria-label={"使用" + item.name}
          aria-haspopup={multiple ? "dialog" : undefined}
          onClick={() => {
            if (multiple) setUseItemId(item.itemId);
            else dispatch({ type: "useItem", actorId, itemId: item.itemId });
          }}
        >
          使用
        </button>
      );
    const other =
      !enabled && item.allowed.length === 1
        ? view.party.find((m) => m.actorId === item.allowed[0])
        : undefined;
    if (other)
      return (
        <button
          aria-label={"给" + other.name + "装备" + item.name}
          onClick={() => equip(item, other.actorId)}
        >
          给{other.name}装备
        </button>
      );
    if (!enabled) return <small className="gearHint">当前不可装备</small>;
    return (
      <button
        aria-label={(multiple ? "给" + a.name : "") + "装备" + item.name}
        onClick={() => equip(item)}
      >
        {multiple ? "给" + a.name + "装备" : "装备"}
      </button>
    );
  };
  const bonus = (key: keyof typeof a.baseStats) => {
    const n = (a[key] ?? 0) - (a.baseStats[key] ?? 0);
    return n ? (
      <em>
        {n > 0 && "+"}
        {n}
      </em>
    ) : null;
  };
  return (
    <dialog
      id="pack"
      ref={dialog}
      onClose={(event) => {
        if (event.target === dialog.current) close();
      }}
      aria-label={sheet}
      onKeyDown={(event) => {
        if (
          !role ||
          !multiple ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey
        )
          return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          event.stopPropagation();
          cycle(event.key === "ArrowLeft" ? -1 : 1);
          roster.current?.focus({ preventScroll: true });
        }
      }}
    >
      <header>
        <strong>{sheet}</strong>
        {role && multiple && (
          <nav className="partySwitch" aria-label="切换队员">
            <button
              aria-label="上一位队员"
              title="上一位队员（←）"
              onClick={() => cycle(-1)}
            >
              ‹
            </button>
            <div ref={roster} tabIndex={-1} aria-label="队员列表" role="group">
              {view.party.map((m) => (
                <button
                  key={m.actorId}
                  aria-pressed={m.actorId === actorId}
                  onClick={() => switchMember(m.actorId)}
                >
                  {m.name}
                  <small>Lv.{m.level}</small>
                </button>
              ))}
            </div>
            <button
              aria-label="下一位队员"
              title="下一位队员（→）"
              onClick={() => cycle(1)}
            >
              ›
            </button>
          </nav>
        )}
        {!role && (
          <span className="coins">
            <Icon id="money" />
            {view.money} 铜钱
          </span>
        )}
        <button
          onClick={() => {
            show(role ? "背包" : "角色");
            mark(false);
            dialog.current?.scrollTo(0, 0);
          }}
        >
          {role ? "打开背包" : "查看角色"}
        </button>
        <form method="dialog">
          <button>返回</button>
        </form>
      </header>
      {role && (
        <nav className="roleNav" aria-label="角色栏目">
          {(["概览", "技能"] as const).map((page) => (
            <button
              key={page}
              aria-pressed={rolePage === page}
              onClick={() => {
                setRolePage(page);
                mark(false);
              }}
            >
              <Icon id={page === "技能" ? "skill" : "defense"} />
              {page}
              {page === "技能" && <small>{a.skills.length}</small>}
            </button>
          ))}
        </nav>
      )}
      {role ? (
        rolePage === "技能" ? (
          <SkillBook
            key={actorId}
            actor={a}
            party={view.party}
            onCast={(skillId, targetId) =>
              dispatch({ type: "cast", actorId, skillId, targetId })
            }
          />
        ) : (
          <div className="characterSheet" ref={overview}>
            <div className="heroScroll">
              {actorId === "qing" ? (
                <>
                  <span className="sectSeal">三清门下</span>
                  <span className="swordsman" aria-hidden="true" />
                </>
              ) : actorId === "mei" ? (
                <span className="plum" aria-hidden="true" />
              ) : (
                <span className="memberSeal" aria-hidden="true">
                  {Array.from(a.name)[0]}
                </span>
              )}
              <div className="heroName">
                <b>{a.name}</b>
                <span>Lv. {a.level}</span>
              </div>
            </div>
            <div className="roleStats">
              <h2>修为境界</h2>
              <div className="roleVitals">
                <label>
                  生命{" "}
                  <b>
                    {a.hp} / {a.maxHp} {bonus("maxHp")}
                  </b>
                  <progress value={a.hp} max={a.maxHp} />
                </label>
                <label>
                  真气{" "}
                  <b>
                    {a.mp} / {a.maxMp} {bonus("maxMp")}
                  </b>
                  <progress value={a.mp} max={a.maxMp || 1} />
                </label>
                <label>
                  累计经验{" "}
                  <b>
                    {a.xp} {a.nextXp ? " / " + a.nextXp : " · 满级"}
                  </b>
                  <progress value={a.xp} max={a.nextXp || a.xp || 1} />
                </label>
                {a.nextXp ? (
                  <small>
                    {a.xp >= a.nextXp
                      ? "下场胜利可升级"
                      : `距下一级还需 ${a.nextXp - a.xp} 经验`}
                  </small>
                ) : null}
              </div>
              <h2>
                角色属性 <small>总值已含装备加成</small>
              </h2>
              <div className="statList">
                {(Object.keys(attributes) as (keyof typeof attributes)[]).map(
                  (key) =>
                    a[key] !== undefined && (
                      <div key={key}>
                        <Icon id={key} />
                        {attributes[key]}
                        <b>{a[key]}</b>
                        {bonus(key)}
                      </div>
                    ),
                )}
              </div>
            </div>
            <div className="roleGear">
              <h2>
                随身装备{" "}
                <small>
                  {a.equipment.filter((e) => e.itemId).length} /{" "}
                  {a.equipment.length}
                </small>
              </h2>
              {a.equipment.map((e) => (
                <div key={e.slot} className="gearGroup">
                  <section className="row gearSlot" data-empty={!e.itemId}>
                    <Icon id={e.itemId ?? e.slot} fallback={e.slot} />
                    <div>
                      <b>
                        <span>{e.label}</span>
                        {e.name ?? "未穿戴"}
                      </b>
                      {e.description && (
                        <small>
                          {e.description.replace(e.label + " · ", "")}
                        </small>
                      )}
                    </div>
                    <button
                      className="chooseGear"
                      data-upgrade={
                        a.gearChoices.some(
                          (item) => item.slot === e.slot && item.upgrade,
                        ) || undefined
                      }
                      aria-label={(e.itemId ? "更换" : "装备") + e.label}
                      aria-haspopup="dialog"
                      onClick={() => {
                        mark(false);
                        setSlot(e.slot);
                      }}
                    >
                      {e.itemId ? "更换" : "装备"}
                    </button>
                    {e.name && (
                      <button
                        aria-label={"卸下" + e.name}
                        onClick={() =>
                          dispatch({ type: "unequip", actorId, slot: e.slot })
                        }
                      >
                        卸下
                      </button>
                    )}
                  </section>
                </div>
              ))}
            </div>
          </div>
        )
      ) : (
        <div className="bagSheet">
          <nav aria-label="物品分类">
            {categoryKeys.map((key) => (
              <button
                key={key}
                aria-pressed={category === key}
                onClick={() => {
                  filter(key);
                  mark(false);
                }}
              >
                {categories[key]}{" "}
                <span>
                  {view.bag.filter((item) => item.category === key).length}
                </span>
              </button>
            ))}
          </nav>
          <div className="bagGrid" key={category}>
            {!items.length && (
              <div className="emptyBag">暂无{categories[category]}</div>
            )}
            {items.map((item) => (
              <section key={item.itemId} className="row">
                <Icon
                  id={item.itemId}
                  fallback={
                    item.slot ??
                    (item.category === "dart" || item.category === "medicine"
                      ? item.category
                      : undefined)
                  }
                />
                <div>
                  <b>{item.name}</b> <GearGender gender={item.wearerGender} />{" "}
                  <em>×{item.count}</em>
                  <small>{item.description}</small>
                  {item.wearers && (
                    <small>适用 · {item.wearers.join("、")}</small>
                  )}
                </div>
                {bagAction(item)}
              </section>
            ))}
          </div>
        </div>
      )}
      {current && (
        <dialog
          ref={picker}
          className="packPicker"
          aria-label={"选择" + current.label}
          onKeyDown={(e) => e.stopPropagation()}
          onClose={() => setSlot(undefined)}
        >
          <header>
            <strong>
              {a.name} · {current.label}
            </strong>
            <button onClick={() => picker.current?.close()}>返回</button>
          </header>
          <div className="wornGear">
            <Icon id={current.itemId ?? current.slot} fallback={current.slot} />
            <div>
              当前 · {current.name ?? "未穿戴"}
              <small>
                {current.description?.replace(current.label + " · ", "")}
              </small>
            </div>
          </div>
          <h2>
            背包可选 <small>{choices.length} 种 · 显示换装后的属性变化</small>
          </h2>
          {choices.length === 0 && (
            <p>
              背包中没有{a.name}可{current.itemId ? "更换" : "穿戴"}的
              {current.label}
            </p>
          )}
          {choices.map((item) => (
            <button
              key={item.itemId}
              className="quickGear"
              disabled={!!item.blocked}
              aria-label={"装备" + item.name}
              onClick={() => equip(item)}
            >
              <Icon id={item.itemId} fallback={item.slot} />
              <span>
                {item.name}
                {item.upgrade && <em>提升</em>}
                <small>
                  {item.changes.length
                    ? item.changes.map(({ label, delta }) => (
                        <span key={label} className={delta < 0 ? "loss" : ""}>
                          {label} {delta > 0 ? "+" : ""}
                          {delta}
                        </span>
                      ))
                    : "属性不变"}
                </small>
                {item.blocked && <small className="loss">{item.blocked}</small>}
              </span>
              <b>{current.itemId ? "换上" : "装备"}</b>
            </button>
          ))}
        </dialog>
      )}
      {useItemId && (
        <dialog
          ref={itemPicker}
          className="packPicker"
          aria-label={"使用" + (itemToUse?.name ?? "物品")}
          onKeyDown={(e) => e.stopPropagation()}
          onClose={() => setUseItemId(undefined)}
        >
          <header>
            <strong>{itemToUse?.name} · 选择队员</strong>
            <button onClick={() => itemPicker.current?.close()}>返回</button>
          </header>
          {itemToUse && (
            <div className="castTargets">
              {view.party.map((member) => (
                <button
                  key={member.actorId}
                  disabled={!itemToUse.allowed.includes(member.actorId)}
                  aria-label={"给" + member.name + "使用" + itemToUse.name}
                  onClick={() => {
                    itemPicker.current?.close();
                    dispatch({
                      type: "useItem",
                      actorId: member.actorId,
                      itemId: itemToUse.itemId,
                    });
                  }}
                >
                  {member.name}
                  <small>生命 {member.hp}/{member.maxHp}</small>
                  <small>真气 {member.mp}/{member.maxMp}</small>
                </button>
              ))}
            </div>
          )}
        </dialog>
      )}
      <audio ref={sound} src={equipSound} preload="auto" />
      <output
        className={
          acted && message?.startsWith("已装备") ? "equip-confirmed" : undefined
        }
        aria-live="polite"
      >
        {(acted && message) ||
          (role
            ? rolePage === "技能"
              ? a.name + " · 真气 " + a.mp + " / " + a.maxMp
              : "红点表示有更好的装备，换下的装备自动放回背包"
            : "共 " +
              items.length +
              " 种 · " +
              items.reduce((n, i) => n + i.count, 0) +
              " 件")}
      </output>
    </dialog>
  );
}
