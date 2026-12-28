import { useRef } from "react";
import { createPortal } from "react-dom";
import { useAudioSettings } from "../render/audio/settings";

export function SoundSettings() {
  const ref = useRef<HTMLDialogElement>(null);
  const settings = useAudioSettings();
  return (
    <>
      <button onClick={() => ref.current?.showModal()}>声音设置</button>
      {createPortal(
        <dialog className="soundSettings" ref={ref} aria-label="声音设置">
          <header>
            <strong>声音设置</strong>
            <button onClick={() => ref.current?.close()}>返回</button>
          </header>
          {(["music", "effects"] as const).map((channel) => {
            const name = channel === "music" ? "背景音乐" : "音效";
            const { volume, muted } = settings[channel];
            return (
              <div key={channel} className="soundLevel">
                <label htmlFor={channel + "Volume"}>{name}</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  id={channel + "Volume"}
                  value={volume}
                  aria-valuetext={volume + "%"}
                  onChange={(e) =>
                    settings.change(channel, {
                      volume: e.currentTarget.valueAsNumber,
                    })
                  }
                />
                <span>{volume}%</span>
                <button
                  aria-label={name + "静音"}
                  aria-pressed={muted}
                  onClick={() => settings.change(channel, { muted: !muted })}
                >
                  {muted ? "已静音" : "静音"}
                </button>
              </div>
            );
          })}
          <footer role="status">
            {settings.failed
              ? "本机保存失败，设置仅本次有效。"
              : "调整即时生效，自动保存在本机。"}
          </footer>
        </dialog>,
        document.body,
      )}
    </>
  );
}
