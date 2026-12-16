using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCampaignRunsAndReplayHistory : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CompletionTier",
                table: "UserGames",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<Guid>(
                name: "CampaignRunId",
                table: "GameSessions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CampaignRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    UserGameId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Platform = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false, collation: "NOCASE"),
                    Status = table.Column<int>(type: "INTEGER", nullable: false),
                    CompletionTier = table.Column<int>(type: "INTEGER", nullable: false, defaultValue: 0),
                    CompletedYear = table.Column<int>(type: "INTEGER", nullable: true),
                    IsReplay = table.Column<bool>(type: "INTEGER", nullable: false, defaultValue: false),
                    CreatedAtUtc = table.Column<long>(type: "INTEGER", nullable: false),
                    CompletedAtUtc = table.Column<long>(type: "INTEGER", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CampaignRuns", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CampaignRuns_UserGames_UserGameId",
                        column: x => x.UserGameId,
                        principalTable: "UserGames",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GameSessions_CampaignRunId",
                table: "GameSessions",
                column: "CampaignRunId");

            migrationBuilder.CreateIndex(
                name: "IX_CampaignRuns_UserGameId_CreatedAtUtc",
                table: "CampaignRuns",
                columns: new[] { "UserGameId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_CampaignRuns_UserGameId_Platform",
                table: "CampaignRuns",
                columns: new[] { "UserGameId", "Platform" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_GameSessions_CampaignRuns_CampaignRunId",
                table: "GameSessions",
                column: "CampaignRunId",
                principalTable: "CampaignRuns",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.Sql("""
                UPDATE UserGames
                SET CompletionTier = 1
                WHERE Status = 2 AND CompletionTier = 0;
                """);

            migrationBuilder.Sql("""
                INSERT INTO CampaignRuns (Id, UserGameId, Platform, Status, CompletionTier, CompletedYear, IsReplay, CreatedAtUtc, CompletedAtUtc)
                SELECT
                    upper(
                        hex(randomblob(4)) || '-' ||
                        hex(randomblob(2)) || '-4' ||
                        substr(hex(randomblob(2)), 2) || '-' ||
                        substr('89AB', abs(random()) % 4 + 1, 1) ||
                        substr(hex(randomblob(2)), 2) || '-' ||
                        hex(randomblob(6))
                    ),
                    ug.Id,
                    COALESCE(NULLIF(TRIM(ug.PlayedPlatform), ''), NULLIF(TRIM(ug.Platform), ''), 'PC'),
                    ug.Status,
                    CASE WHEN ug.Status = 2 THEN 1 ELSE 0 END,
                    CASE WHEN ug.Status = 2 THEN ug.CompletionYear ELSE NULL END,
                    0,
                    ug.UpdatedAt,
                    CASE WHEN ug.Status = 2 THEN ug.UpdatedAt ELSE NULL END
                FROM UserGames ug
                WHERE NOT EXISTS (
                    SELECT 1 FROM CampaignRuns cr WHERE cr.UserGameId = ug.Id
                );
                """);

            migrationBuilder.Sql("""
                UPDATE GameSessions
                SET CampaignRunId = (
                    SELECT cr.Id
                    FROM CampaignRuns cr
                    INNER JOIN UserGames ug ON ug.Id = cr.UserGameId
                    WHERE ug.UserId = GameSessions.UserId AND ug.GameId = GameSessions.GameId
                    ORDER BY cr.CreatedAtUtc ASC
                    LIMIT 1
                )
                WHERE CampaignRunId IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_GameSessions_CampaignRuns_CampaignRunId",
                table: "GameSessions");

            migrationBuilder.DropTable(
                name: "CampaignRuns");

            migrationBuilder.DropIndex(
                name: "IX_GameSessions_CampaignRunId",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "CompletionTier",
                table: "UserGames");

            migrationBuilder.DropColumn(
                name: "CampaignRunId",
                table: "GameSessions");
        }
    }
}
