import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Mudanças em teste: no modo mock trocam o componente do site, que fica como está.
const EM_TESTE = ["components/ProfileOverviewBento", "components/ProfileHeaderCard"].map((alvo) => ({
  find: new RegExp(`^\\./${alvo}$`),
  replacement: `/src/__dev__/emteste/${alvo.split("/").pop()}.tsx`,
}));

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@\//, replacement: "/src/" },
      ...(mode === "mock" ? EM_TESTE : []),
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
