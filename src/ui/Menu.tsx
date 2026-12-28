import { SoundSettings } from "./SoundSettings";
import { restartWarning, useConfirmation } from "./Confirmation";
import { useRef, useState } from "react";
import { useGame } from "../app/session";
import { problem, type Entry } from "../app/progress";

export function Menu({
  onLoad,
  onTitle,
}: {
  onLoad?: () => void;
  onTitle?: () => void;
}) {
  const { mountain, view, busy, load, save, list, restart, warning } =
    useGame();
  const { ask, confirmation } = useConfirmation();
  const ref = useRef<HTMLDialogElement>(null);
  const [entries, set] = useState<Entry[]>([]);
  const [note, notify] = useState("");
  const [pending, wait] = useState(false);
  async function refresh(message = "") {
    wait(true);
    try {
      set(await list());
      notify(message);
    } finally {
      wait(false);
    }
  }
  async function run(entry: Entry, write: boolean) {
    const { slot, revision } = entry;
    if (write && slot === "auto") return;
    const label = slot === "auto" ? "自动档" : "存档 " + slot;
    if (
      (!onLoad || slot !== "auto") &&
      revision &&
      !(await ask(
        write
          ? "确定覆盖" + label + "？原进度将被替换。"
          : "读取" + label + "？当前进度将被替换，自动档也会更新。",
      ))
    )
      return;
    wait(true);
    try {
      if (write && slot !== "auto") {
        await save(slot, revision);
        await refresh("已写入" + label);
      } else {
        await load(slot, revision);
        onLoad?.();
        ref.current?.close();
      }
    } catch (e) {
      await refresh(problem(e));
    } finally {
      wait(false);
    }
  }
  const locked = pending || busy;
  return (
    <>
      <button
        className="packButton"
        id="menuButton"
        aria-keyshortcuts={onLoad ? undefined : "M"}
        onClick={() => {
          ref.current?.showModal();
          void refresh();
        }}
      >
        {onLoad ? "读取存档" : "菜单"}
      </button>
      <dialog
        ref={ref}
        id="menu"
        aria-label={onLoad ? "读取存档" : "游戏菜单"}
        onCancel={(e) => {
          if (locked) e.preventDefault();
        }}
      >
        <header>
          <strong>{onLoad ? "读取存档" : "游戏菜单"}</strong>
          {!onLoad && mountain && <SoundSettings />}
          <button disabled={locked} onClick={() => ref.current?.close()}>
            返回
          </button>
        </header>
        {!onLoad && (
          <p>
            {view.sceneName} · {view.party[0].name} Lv.{view.party[0].level} ·
            铜钱 {view.money}
          </p>
        )}
        {entries.map((e) => (
          <section key={e.slot} className="row">
            {e.thumbnail ? (
              <img
                className="preview"
                src={e.thumbnail}
                alt={e.summary?.sceneName}
              />
            ) : (
              <i className="preview empty" aria-hidden="true">
                {e.summary ? "暂无截图" : "◇"}
              </i>
            )}
            <span>
              {e.slot === "auto" ? "自动档" : "存档 " + e.slot}
              <small>
                {e.error ??
                  (e.summary
                    ? e.summary.sceneName +
                      " · " +
                      e.summary.leaderName +
                      " Lv." +
                      e.summary.level
                    : "空槽")}
              </small>
              {e.savedAt && (
                <small>{new Date(e.savedAt).toLocaleString("zh-CN")}</small>
              )}
            </span>
            <nav>
              {!onLoad && e.slot !== "auto" && (
                <button
                  disabled={locked || !view.canSave || !!e.error}
                  onClick={() => run(e, true)}
                >
                  {e.revision ? "覆盖" : "保存"}
                </button>
              )}
              <button
                disabled={locked || !e.revision}
                onClick={() => run(e, false)}
              >
                读取
              </button>
            </nav>
          </section>
        ))}
        <section>
          <button disabled={locked} onClick={() => refresh()}>
            刷新列表
          </button>
          {onTitle && (
            <button disabled={locked} onClick={onTitle}>
              返回标题
            </button>
          )}
          {!onLoad && (
            <button
              disabled={locked}
              onClick={async () => {
                if (await ask(restartWarning)) {
                  restart();
                  ref.current?.close();
                }
              }}
            >
              新游戏
            </button>
          )}
        </section>
        <output aria-live="polite">
          {locked
            ? "处理中…"
            : note || warning || "进度保存在本机，探索时自动存档。"}
        </output>
      </dialog>
      {confirmation}
    </>
  );
}
