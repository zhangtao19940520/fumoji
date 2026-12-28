import type { Rewards } from "../engine/battle";
import { Icon } from "./Icon";

export function Victory({
  rewards,
  onDismiss,
}: {
  rewards: Rewards;
  onDismiss?: () => void;
}) {
  const { xpEach, money, items, growth } = rewards;
  return (
    <div className="victory" role="status" onClick={onDismiss}>
      <div>
        <h2>胜利</h2>
        <p>
          存活队员经验 <b>+{xpEach}</b>　铜钱 <b>+{money}</b>
        </p>
        {growth.length > 0 && (
          <div className="growth">
            {growth.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        )}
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
        {onDismiss && <small className="dismissGrowth">按空格或单击继续</small>}
      </div>
    </div>
  );
}
