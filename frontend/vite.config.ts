import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@", replacement: "/src" },
      ...(command === "serve"
        ? [{ find: /^\.\/components\/ProfileHeaderCard$/, replacement: "/src/__dev__/menu-plataforma/ProfileHeaderCard.tsx" }]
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
