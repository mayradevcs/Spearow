using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ConvertDroppedToPaused : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // O status 3 (abandonado) deixou de existir: vira 4 (pausado).
            migrationBuilder.Sql("UPDATE UserGames SET Status = 4 WHERE Status = 3;");
            migrationBuilder.Sql("UPDATE CampaignRuns SET Status = 4 WHERE Status = 3;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Sem volta: depois da conversão não dá para saber quais eram abandonados.
        }
    }
}
