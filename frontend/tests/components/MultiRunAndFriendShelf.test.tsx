import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CampaignReplayForm } from "../../src/features/sessions/components/CampaignReplayForm";
import { PublicProfileShelfView } from "../../src/features/profile/components/PublicProfileShelfView";
import type { ReplayPayload } from "../../src/features/sessions/lib/campaignDrawerHelpers";
import { normalizeShelfEntry } from "../../src/shared/lib/shelfNormalizers";

describe("Múltiplas runs e estante de amigos", () => {
  test("permite registrar replay numa plataforma que já tem run", async () => {
    const calls: ReplayPayload[] = [];
    render(
      <CampaignReplayForm
        entry={normalizeShelfEntry({
          gameId: "g-1",
          title: "God of War",
          status: 2,
          platform: "PS2",
          runs: [{ id: "r-1", platform: "PS2", status: 2, completionTier: 1, isReplay: false }],
        })}
        gameReplayPlatforms={["PS2", "PC"]}
        tierDurationLabels={{ MainStory: null, Explorer: null, Platinum: null }}
        maxYear={2027}
        onSubmit={async (_userGameId, payload) => {
          calls.push(payload);
        }}
        onClose={() => {}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Salvar Replay" }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.platform).toBe("PS2");
  });

  test("não oferece Todos e mostra run, replay e última sessão do jogo em andamento", () => {
    render(
      <PublicProfileShelfView
        username="lucas"
        entries={[
          normalizeShelfEntry({
            gameId: "g-1",
            title: "God of War",
            status: 4,
            platform: "PS5",
            lastCheckpointNote: "Templo de Pandora",
            lastSessionDate: "2026-12-20T18:00:00+00:00",
            runNumber: 2,
            isReplay: true,
          }),
        ]}
      />
    );

    expect(screen.queryByRole("button", { name: /Todos/ })).toBeNull();
    expect(
      screen.getByRole("button", { name: /Pausado.*\(1\)/ }).getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      screen.getByText("PS5 · Run #2 · Replay · Última sessão 20/12/2026")
    ).toBeTruthy();
    expect(screen.getByText("Templo de Pandora")).toBeTruthy();
  });
});
