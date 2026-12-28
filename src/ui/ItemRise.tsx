import { useGame } from "../app/session";
import { Icon } from "./Icon";

export function ItemRise() {
  const { gain, clearGain } = useGame();
  if (!gain) return null;
  return (
    <div
      className="itemRise"
      key={gain.key}
      role="status"
      onAnimationEnd={clearGain}
    >
      <Icon id={gain.id} />
      {gain.id !== "money" && "获得 "}{gain.label}
      {gain.money && (
        <>
          <Icon id="money" />
          铜钱 +{gain.money}
        </>
      )}
    </div>
  );
}
