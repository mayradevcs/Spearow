using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCampaignRunXpAwarded : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CampaignRuns_UserGameId_Platform",
                table: "CampaignRuns");

            migrationBuilder.AddColumn<int>(
                name: "XpAwarded",
                table: "CampaignRuns",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CampaignRuns_UserGameId_Platform",
                table: "CampaignRuns",
                columns: new[] { "UserGameId", "Platform" });

            // Grava o XP das runs já zeradas (Status = 2) com a fórmula vigente até aqui, para que o total
            // de cada jogador não mude: a 1ª conclusão do jogo vale 100% e as demais 50%.
            // CompletedAtUtc usa DateTimeOffsetToBinaryConverter: ticks = (valor >> 11) * 1000.
            migrationBuilder.Sql(
                """
                WITH completed AS (
                    SELECT r.Id,
                           r.CompletionTier AS Tier,
                           ROW_NUMBER() OVER (
                               PARTITION BY r.UserGameId
                               ORDER BY COALESCE(
                                            r.CompletedYear,
                                            CAST(strftime('%Y', ((r.CompletedAtUtc >> 11) * 1000 - 621355968000000000) / 10000000, 'unixepoch') AS INTEGER),
                                            9999),
                                        r.CreatedAtUtc,
                                        r.Id) AS Position,
                           CASE WHEN g.MainStoryMinutes > 0 THEN g.MainStoryMinutes END AS Main,
                           CASE WHEN g.ExplorerMinutes > 0 THEN g.ExplorerMinutes END AS Explorer,
                           CASE WHEN g.CompletionistMinutes > 0 THEN g.CompletionistMinutes END AS Completionist
                    FROM CampaignRuns r
                    JOIN UserGames ug ON ug.Id = r.UserGameId
                    JOIN Games g ON g.Id = ug.GameId
                    WHERE r.Status = 2
                ),
                timed AS (
                    SELECT Id, Tier, Position,
                           CASE Tier
                               WHEN 3 THEN COALESCE(Completionist, Explorer, Main)
                               WHEN 2 THEN COALESCE(Explorer, Main)
                               ELSE Main
                           END AS Minutes
                    FROM completed
                ),
                scored AS (
                    SELECT Id,
                           -- base * multiplicador do nível (x10) * fração (x2), arredondado em /20
                           (CASE WHEN Minutes IS NULL THEN 100
                                 ELSE 80 + 6 * MAX(1, Minutes / 60 + (Minutes % 60 > 30)) END
                            * CASE Tier WHEN 3 THEN 16 WHEN 2 THEN 13 ELSE 10 END
                            * CASE Position WHEN 1 THEN 2 ELSE 1 END
                            + 10) / 20 AS Xp
                    FROM timed
                )
                UPDATE CampaignRuns
                SET XpAwarded = (SELECT Xp FROM scored WHERE scored.Id = CampaignRuns.Id)
                WHERE Status = 2;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CampaignRuns_UserGameId_Platform",
                table: "CampaignRuns");

            migrationBuilder.DropColumn(
                name: "XpAwarded",
                table: "CampaignRuns");

            migrationBuilder.CreateIndex(
                name: "IX_CampaignRuns_UserGameId_Platform",
                table: "CampaignRuns",
                columns: new[] { "UserGameId", "Platform" },
                unique: true);
        }
    }
}
