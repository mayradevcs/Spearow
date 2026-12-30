using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    public partial class AddUserProfileCustomization : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BannerStyle",
                table: "Users",
                type: "TEXT",
                maxLength: 24,
                nullable: false,
                defaultValue: "ambient");

            migrationBuilder.AddColumn<string>(
                name: "GamerTitle",
                table: "Users",
                type: "TEXT",
                maxLength: 36,
                nullable: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BannerStyle",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "GamerTitle",
                table: "Users");
        }
    }
}
