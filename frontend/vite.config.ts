import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      ...(mode === "mock"
        ? [
            { find: /^.*\/ProfileArchetypesCard$/, replacement: "/src/__dev__/arquetipos/ProfileArchetypesCard.tsx" },
            { find: /^.*\/shelfViewParts$/, replacement: "/src/__dev__/runs/shelfViewParts.tsx" },
            { find: /^.*\/ShelfCompletedView$/, replacement: "/src/__dev__/runs/ShelfCompletedView.tsx" },
            { find: /^.*\/campaignDrawerHelpers$/, replacement: "/src/__dev__/runs/campaignDrawerHelpers.ts" },
            { find: /^.*\/CampaignRunsSection$/, replacement: "/src/__dev__/gaveta/CampaignRunsSection.tsx" },
            { find: /^.*\/CampaignRunCard$/, replacement: "/src/__dev__/gaveta/CampaignRunCard.tsx" },
            { find: /^.*\/shelfNormalizers$/, replacement: "/src/__dev__/runs/shelfNormalizers.ts" },
            { find: /^.*\/CampaignRunEditForm$/, replacement: "/src/__dev__/gaveta/CampaignRunEditForm.tsx" },
            { find: /^.*\/DlcViews$/, replacement: "/src/__dev__/gaveta/DlcViews.tsx" },
            { find: /^.*\/SaveSlotCard$/, replacement: "/src/__dev__/saves/SaveSlotCard.tsx" },
            { find: /^.*\/CampaignDrawerHeader$/, replacement: "/src/__dev__/botoes/CampaignDrawerHeader.tsx" },
            { find: /^.*\/LogSessionModal$/, replacement: "/src/__dev__/botoes/LogSessionModal.tsx" },
            { find: /^.*\/PauseGameModal$/, replacement: "/src/__dev__/botoes/PauseGameModal.tsx" },
          ]
        : []),
      { find: "@", replacement: "/src" },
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
