import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const rootEl = document.getElementById("root")!;
const rawInitial = rootEl.getAttribute("data-initial-route") || "";
const initialRoute = rawInitial && !rawInitial.includes("<?") ? rawInitial : "home";

createRoot(rootEl).render(
  <StrictMode>
    <App initialRoute={initialRoute} />
  </StrictMode>,
);
