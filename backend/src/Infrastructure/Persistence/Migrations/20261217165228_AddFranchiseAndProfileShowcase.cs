using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFranchiseAndProfileShowcase : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "FavoriteFranchiseName",
                table: "Users",
                type: "TEXT",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FavoriteFranchiseSlug",
                table: "Users",
                type: "TEXT",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "FavoriteGameId",
                table: "Users",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "GuiltyPleasureGameId",
                table: "Users",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OwnedPlatforms",
                table: "Users",
                type: "TEXT",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "FranchiseName",
                table: "Games",
                type: "TEXT",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FranchiseSlug",
                table: "Games",
                type: "TEXT",
                maxLength: 160,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Games_FranchiseSlug",
                table: "Games",
                column: "FranchiseSlug");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Games_FranchiseSlug",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "FavoriteFranchiseName",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "FavoriteFranchiseSlug",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "FavoriteGameId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "GuiltyPleasureGameId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "OwnedPlatforms",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "FranchiseName",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "FranchiseSlug",
                table: "Games");
        }
    }
}
