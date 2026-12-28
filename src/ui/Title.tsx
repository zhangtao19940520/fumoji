import { SoundSettings } from "./SoundSettings";
import { useMusic } from "../render/audio/music";
import { restartWarning, useConfirmation } from "./Confirmation";
import { useEffect, useState } from "react";
import { useGame } from "../app/session";
import { problem, type Entry } from "../app/progress";
import { Menu } from "./Menu";
import { Game } from "./Game";

export function Title() {
  const { ask, confirmation } = useConfirmation();
  const [playing, play] = useState(false);
  const [auto, setAuto] = useState<Entry>();
  const [error, setError] = useState("");
  const { mountain, list, load, restart, busy, warning } = useGame();
  useMusic(mountain && !playing ? "title" : undefined);
  useEffect(() => {
    if (playing) return;
    let active = true;
    list().then((entries) => {
      if (active) setAuto(entries.find((e) => e.slot === "auto"));
    });
    return () => {
      active = false;
    };
  }, [list, playing]);
  if (playing)
    return (
      <Game
        onTitle={() => {
          setAuto(undefined);
          setError("");
          play(false);
        }}
      />
    );
  async function start() {
    if (auto?.revision && !(await ask(restartWarning))) return;
    restart();
    play(true);
  }
  async function resume() {
    if (!auto?.revision) return;
    try {
      await load("auto", auto.revision);
      play(true);
    } catch (e) {
      setError(problem(e));
      setAuto((await list()).find((e) => e.slot === "auto"));
    }
  }
  return (
    <main className={mountain ? "titleScreen mountain" : "titleScreen"}>
      {confirmation}
      <div className="cover" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 105) + "%",
              animationDelay: -i * 2.6 + "s",
              animationDuration: 12 + (i % 6) + "s",
            }}
          />
        ))}
      </div>
      <section className="titlePanel">
        <div className="wordmark">
          <h1>{mountain ? "伏魔记" : "潮港纪事"}</h1>
          <p>{mountain ? "三清山初试 · 忘忧村" : "雾夜航灯"}</p>
        </div>
        <nav aria-label="开始菜单">
          {auto?.summary && (
            <button disabled={busy} onClick={resume}>
              继续游戏
              <small>
                {auto.summary.sceneName} · {auto.summary.leaderName} Lv.
                {auto.summary.level}
              </small>
            </button>
          )}
          <button disabled={!auto || busy} onClick={start}>
            {auto?.revision ? "新游戏" : "开始游戏"}
          </button>
          <Menu onLoad={() => play(true)} />
          {mountain && <SoundSettings />}
          {(error || warning || auto?.error) && (
            <output>{error || warning || auto?.error}</output>
          )}
        </nav>
      </section>
    </main>
  );
}
