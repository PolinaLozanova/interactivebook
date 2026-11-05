/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: {
    host: true,
    allowedHosts: [
      "allowing-oecd-poll-negotiation.trycloudflare.com",
      "chubby-maps-warn.loca.lt",
      "999618a04ccbf331-46-232-152-141.serveousercontent.com",
      "220a4ac0f0264224-46-232-152-141.serveousercontent.com",
    ],
    warmup: {
      clientFiles: [
        "./index.html",
        "./src/main.tsx",
        "./src/App.tsx",
        "./src/index.css",
        "./src/components/PlayShell.tsx",
        "./src/game/GameProvider.tsx",
      ],
    },
  },
  test: {
    environment: "node",
  },
});
