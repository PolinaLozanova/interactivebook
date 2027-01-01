import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./fonts";
import "./index.css";
import "./parchment.css";
import "./phone.css";
import "./film.css";
import { watchAppVisibility } from "./audio/lifecycle";
import { PhoneFrame } from "./components/phone/PhoneFrame";

watchAppVisibility();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PhoneFrame>
      <App />
    </PhoneFrame>
  </StrictMode>,
);
