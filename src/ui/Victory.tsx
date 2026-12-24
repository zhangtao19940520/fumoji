import type { Rewards } from "../engine/battle";
import { Icon } from "./Icon";

export function Victory({ rewards }: { rewards: Rewards }) {
  const { xpEach, money, items } = rewards;
  return (
    <div className="victory" role="status">
      <div>
        <h2>胜利</h2>
        <p>
          每人经验 <b>+{xpEach}</b>　铜钱 <b>+{money}</b>
        </p>
        {items.map(({ id, name, count, missed }, i) => (
          <div key={id + i}>
            {count > 0 && (
              <div className="loot">
                <Icon id={id} />
                {name}
                <b>×{count}</b>
              </div>
            )}
            {missed > 0 && (
              <small>
                背包已满，未拾取{name} ×{missed}
              </small>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
