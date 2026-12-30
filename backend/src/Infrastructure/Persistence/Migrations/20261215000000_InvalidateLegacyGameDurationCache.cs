using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    public partial class InvalidateLegacyGameDurationCache : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE "Games"
                SET "DurationSyncedAtUtc" = NULL,
                    "MainStoryMinutes" = NULL,
                    "ExplorerMinutes" = NULL,
                    "CompletionistMinutes" = NULL,
                    "DurationSource" = NULL,
                    "TimeToBeatHastilyMinutes" = NULL,
                    "TimeToBeatNormallyMinutes" = NULL,
                    "TimeToBeatCompletelyMinutes" = NULL
                WHERE "DurationSource" IS DISTINCT FROM 'manual';
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
