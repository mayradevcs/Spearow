using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddRunDlcs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DlcId",
                table: "GameSessions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "RunDlcs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    CampaignRunId = table.Column<Guid>(type: "TEXT", nullable: false),
                    DlcId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Status = table.Column<int>(type: "INTEGER", nullable: false),
                    CompletedYear = table.Column<int>(type: "INTEGER", nullable: true),
                    CreatedAtUtc = table.Column<long>(type: "INTEGER", nullable: false),
                    CompletedAtUtc = table.Column<long>(type: "INTEGER", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RunDlcs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RunDlcs_CampaignRuns_CampaignRunId",
                        column: x => x.CampaignRunId,
                        principalTable: "CampaignRuns",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_RunDlcs_Dlcs_DlcId",
                        column: x => x.DlcId,
                        principalTable: "Dlcs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GameSessions_DlcId",
                table: "GameSessions",
                column: "DlcId");

            migrationBuilder.CreateIndex(
                name: "IX_RunDlcs_CampaignRunId_DlcId",
                table: "RunDlcs",
                columns: new[] { "CampaignRunId", "DlcId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RunDlcs_DlcId",
                table: "RunDlcs",
                column: "DlcId");

            migrationBuilder.AddForeignKey(
                name: "FK_GameSessions_Dlcs_DlcId",
                table: "GameSessions",
                column: "DlcId",
                principalTable: "Dlcs",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_GameSessions_Dlcs_DlcId",
                table: "GameSessions");

            migrationBuilder.DropTable(
                name: "RunDlcs");

            migrationBuilder.DropIndex(
                name: "IX_GameSessions_DlcId",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "DlcId",
                table: "GameSessions");
        }
    }
}
