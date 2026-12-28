import { useSession } from "./app/session";
import { createRoot } from "react-dom/client";
import { Title } from "./ui/Title";
import "./ui/style.css";
import "./ui/title.css";
import "./ui/desktop.css";
// Suppress native page actions after game handlers (including battle back) run.
for (const type of ["contextmenu", "dragstart", "dragover", "drop"]) {
  document.addEventListener(type, (event) => event.preventDefault());
}
document.addEventListener("mousedown", (event) => {
  if (event.button === 1) event.preventDefault();
});
if (!useSession.getState().mountain) document.title = "潮港 · 雾夜航灯";
useSession
  .getState()
  .boot()
  .finally(() =>
    createRoot(document.getElementById("root")!).render(<Title />),
  );
