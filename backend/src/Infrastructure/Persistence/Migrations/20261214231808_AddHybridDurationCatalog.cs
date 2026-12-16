using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddHybridDurationCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CompletionistMinutes",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DurationSource",
                table: "Games",
                type: "TEXT",
                maxLength: 16,
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "DurationSyncedAtUtc",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ExplorerMinutes",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MainStoryMinutes",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "DurationCatalogEntries",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    OriginalTitle = table.Column<string>(type: "TEXT", maxLength: 256, nullable: false),
                    NormalizedTitle = table.Column<string>(type: "TEXT", maxLength: 256, nullable: false),
                    Developer = table.Column<string>(type: "TEXT", maxLength: 256, nullable: true),
                    ReleaseYear = table.Column<int>(type: "INTEGER", nullable: true),
                    MainStoryMinutes = table.Column<int>(type: "INTEGER", nullable: true),
                    ExplorerMinutes = table.Column<int>(type: "INTEGER", nullable: true),
                    CompletionistMinutes = table.Column<int>(type: "INTEGER", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DurationCatalogEntries", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DurationCatalogEntries_NormalizedTitle",
                table: "DurationCatalogEntries",
                column: "NormalizedTitle");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DurationCatalogEntries");

            migrationBuilder.DropColumn(
                name: "CompletionistMinutes",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "DurationSource",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "DurationSyncedAtUtc",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "ExplorerMinutes",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "MainStoryMinutes",
                table: "Games");
        }
    }
}
