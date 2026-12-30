using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    public partial class ConvertDroppedToPaused : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE UserGames SET Status = 4 WHERE Status = 3;");
            migrationBuilder.Sql("UPDATE CampaignRuns SET Status = 4 WHERE Status = 3;");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
