import { useEffect, useState } from "react";
import { useGame } from "../app/session";
import { problem, type Entry } from "../app/progress";
import { Menu } from "./Menu";
import { Game } from "./Game";

export function Title() {
  const [playing, play] = useState(false);
  const [auto, setAuto] = useState<Entry>();
  const [error, setError] = useState("");
  const { list, load, restart, busy, warning } = useGame();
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
  function start() {
    if (
      auto?.revision &&
      !confirm("开始新游戏会替换自动档，三个手动档将保留。确定开始？")
    )
      return;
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
    <main className="titleScreen">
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
          <h1>潮港纪事</h1>
          <p>雾夜航灯</p>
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
          {(error || warning || auto?.error) && (
            <output>{error || warning || auto?.error}</output>
          )}
        </nav>
      </section>
    </main>
  );
}
