import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./fonts";
import "./index.css";
import "./parchment.css";
import "./phone.css";
import { markPhone } from "./components/phone/usePhone";

markPhone();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
