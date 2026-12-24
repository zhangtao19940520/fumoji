import { useSession } from "./app/session";
import { createRoot } from "react-dom/client";
import { Title } from "./ui/Title";
import "./ui/style.css";
import "./ui/title.css";
useSession
  .getState()
  .boot()
  .finally(() => createRoot(document.getElementById("root")!).render(<Title />));
