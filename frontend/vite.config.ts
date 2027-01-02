import { existsSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const PREVIEW_HEADER = "/src/__dev__/menu-plataforma/ProfileHeaderCard.tsx";

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@", replacement: "/src" },
      ...(command === "serve" && existsSync(new URL(`.${PREVIEW_HEADER}`, import.meta.url))
        ? [{ find: /^\.\/components\/ProfileHeaderCard$/, replacement: PREVIEW_HEADER }]
        : []),
    ],
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
      },
      "/health": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
      },
    },
  },
}));
