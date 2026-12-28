import { useRef, useState } from "react";

export const restartWarning =
  "开始新游戏会替换自动档，三个手动档将保留。确定开始？";

export function useConfirmation() {
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const resolve = useRef<(accepted: boolean) => void>(undefined);
  function ask(text: string) {
    return new Promise<boolean>((done) => {
      const dialog = ref.current;
      if (!dialog || resolve.current) return done(false);
      resolve.current = done;
      setMessage(text);
      dialog.returnValue = "";
      dialog.showModal();
    });
  }
  const confirmation = (
    <dialog
      className="confirmation"
      aria-label="确认操作"
      ref={ref}
      onClose={(event) => {
        resolve.current?.(event.currentTarget.returnValue === "accept");
        resolve.current = undefined;
      }}
    >
      <p>{message}</p>
      <footer>
        <button onClick={() => ref.current?.close()}>取消</button>
        <button onClick={() => ref.current?.close("accept")}>确定</button>
      </footer>
    </dialog>
  );
  return { ask, confirmation };
}
