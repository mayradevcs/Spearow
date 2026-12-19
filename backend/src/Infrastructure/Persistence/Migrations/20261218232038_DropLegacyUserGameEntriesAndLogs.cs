using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DropLegacyUserGameEntriesAndLogs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GameProgressLogs");

            migrationBuilder.DropTable(
                name: "UserGameEntries");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "UserGameEntries",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    GameId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Completed100Percent = table.Column<bool>(type: "INTEGER", nullable: false),
                    CompletedMainStory = table.Column<bool>(type: "INTEGER", nullable: false),
                    CompletionYear = table.Column<int>(type: "INTEGER", nullable: true),
                    LastCheckpointNote = table.Column<string>(type: "TEXT", maxLength: 140, nullable: true),
                    PercentageReached = table.Column<int>(type: "INTEGER", nullable: false),
                    Platform = table.Column<string>(type: "TEXT", nullable: false),
                    Status = table.Column<int>(type: "INTEGER", nullable: false),
                    UserId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserGameEntries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserGameEntries_Games_GameId",
                        column: x => x.GameId,
                        principalTable: "Games",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_UserGameEntries_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "GameProgressLogs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    MinutesPlayed = table.Column<int>(type: "INTEGER", nullable: true),
                    Note = table.Column<string>(type: "TEXT", maxLength: 140, nullable: true),
                    PercentageReached = table.Column<int>(type: "INTEGER", nullable: false),
                    SessionDate = table.Column<DateOnly>(type: "TEXT", nullable: false),
                    UserGameEntryId = table.Column<Guid>(type: "TEXT", nullable: false),
                    UserId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GameProgressLogs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_GameProgressLogs_UserGameEntries_UserGameEntryId",
                        column: x => x.UserGameEntryId,
                        principalTable: "UserGameEntries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GameProgressLogs_UserGameEntryId",
                table: "GameProgressLogs",
                column: "UserGameEntryId");

            migrationBuilder.CreateIndex(
                name: "IX_GameProgressLogs_UserId",
                table: "GameProgressLogs",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_UserGameEntries_GameId",
                table: "UserGameEntries",
                column: "GameId");

            migrationBuilder.CreateIndex(
                name: "IX_UserGameEntries_UserId_GameId",
                table: "UserGameEntries",
                columns: new[] { "UserId", "GameId" },
                unique: true);
        }
    }
}
