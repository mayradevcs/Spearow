using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddGameMetadataAndUserGamePlatform : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Platform",
                table: "UserGames",
                type: "TEXT",
                maxLength: 60,
                nullable: false,
                defaultValue: "PC");

            migrationBuilder.AddColumn<string>(
                name: "Developer",
                table: "Games",
                type: "TEXT",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Summary",
                table: "Games",
                type: "TEXT",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TimeToBeatCompletelyMinutes",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TimeToBeatHastilyMinutes",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TimeToBeatNormallyMinutes",
                table: "Games",
                type: "INTEGER",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Platform",
                table: "UserGames");

            migrationBuilder.DropColumn(
                name: "Developer",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "Summary",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "TimeToBeatCompletelyMinutes",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "TimeToBeatHastilyMinutes",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "TimeToBeatNormallyMinutes",
                table: "Games");
        }
    }
}
