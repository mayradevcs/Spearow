using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddGameRulings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "GameRulings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    IgdbId = table.Column<long>(type: "INTEGER", nullable: false),
                    Title = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    IsHidden = table.Column<bool>(type: "INTEGER", nullable: false),
                    SameAsIgdbId = table.Column<long>(type: "INTEGER", nullable: true),
                    UpdatedBy = table.Column<string>(type: "TEXT", maxLength: 20, nullable: false),
                    UpdatedAtUtc = table.Column<long>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GameRulings", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GameRulings_IgdbId",
                table: "GameRulings",
                column: "IgdbId",
                unique: true);

            // The Last of Us Part I é remake só no nome: vale, para o XP, como o mesmo jogo de 2013.
            migrationBuilder.InsertData(
                table: "GameRulings",
                columns: ["Id", "IgdbId", "Title", "IsHidden", "SameAsIgdbId", "UpdatedBy", "UpdatedAtUtc"],
                values: new object[]
                {
                    new Guid("019b76da-a800-7000-8000-000000000001"), 204350L, "The Last of Us Part I", false, 1009L,
                    "spearow", (new DateTime(2026, 12, 27).Ticks / 1000) << 11
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GameRulings");
        }
    }
}
