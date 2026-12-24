import { Icon } from "./Icon";
import { useState } from "react";
import { useGame } from "../app/session";

export function Pack() {
  const { view, message, dispatch } = useGame();
  const [selected, select] = useState(0);
  const a = view.party[selected] ?? view.party[0];
  const actorId = a.actorId;
  return (
    <dialog id="pack" aria-label="角色与背包">
      <header>
        <strong>角色与背包</strong>
        <span>铜钱 {view.money}</span>
        <form method="dialog">
          <button>返回</button>
        </form>
      </header>
      {view.party.length > 1 && (
        <nav>
          {view.party.map((m, i) => (
            <button
              key={m.actorId}
              aria-pressed={i === selected}
              onClick={() => select(i)}
            >
              {m.name}
            </button>
          ))}
        </nav>
      )}
      <div className="inventory">
        <div>
          <div className="profile">
            <span className="portrait" aria-hidden="true" />
            <div>
              <section>
                <b>
                  {a.name}　Lv.{a.level}
                </b>
                <small>
                  经验 {a.xp}
                  {a.nextXp ? " / " + a.nextXp : " · 满级"}
                </small>
              </section>
              <div className="meters">
                <label>
                  生命 {a.hp} / {a.maxHp}
                  <progress value={a.hp} max={a.maxHp} />
                </label>
                <label>
                  法力 {a.mp} / {a.maxMp}
                  <progress value={a.mp} max={a.maxMp || 1} />
                </label>
              </div>
            </div>
          </div>
          <section className="stats">
            <span>攻击 {a.attack}</span>
            <span>防御 {a.defense}</span>
            <span>速度 {a.speed}</span>
          </section>
          <small>招式　{a.skills.join(" · ") || "暂无"}</small>
          <h2>随身装备</h2>
          {a.equipment.map((e) => (
            <section key={e.slot} className="row">
              <Icon id={e.itemId ?? e.slot} />
              <div>
                {e.name ?? e.label + " · 空"}
                {e.description && <small>{e.description}</small>}
              </div>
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
          ))}
        </div>
        <div>
          <h2>背包 · {view.bag.length}</h2>
          {!view.bag.length && <small>暂无物品</small>}
          {view.bag.map((item) => (
            <section key={item.itemId} className="row">
              <Icon id={item.itemId} />
              <div>
                {item.name} ×{item.count}
                <small>{item.description}</small>
              </div>
              {item.kind !== "quest" && (
                <button
                  disabled={!item.allowed.includes(actorId)}
                  aria-label={
                    (item.kind === "gear" ? "装备" : "使用") + item.name
                  }
                  onClick={() =>
                    dispatch({
                      type: item.kind === "gear" ? "equip" : "useItem",
                      actorId,
                      itemId: item.itemId,
                    })
                  }
                >
                  {item.kind === "gear" ? "装备" : "使用"}
                </button>
              )}
            </section>
          ))}
        </div>
      </div>
      <output aria-live="polite">
        {message || "选择物品为" + a.name + "装备或使用"}
      </output>
    </dialog>
  );
}
