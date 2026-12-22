using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AuditUserMetadataAndOnboarding : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE Users
                SET IsProfilePublic = IsPublicProfile;
                """);

            migrationBuilder.Sql("""
                UPDATE Users
                SET CreatedAt = COALESCE(
                    NULLIF(CreatedAt, 0),
                    (SELECT MIN(gs.PlayedAt) FROM GameSessions gs WHERE gs.UserId = Users.Id),
                    (SELECT MIN(cr.CreatedAtUtc)
                     FROM CampaignRuns cr
                     INNER JOIN UserGames ug ON ug.Id = cr.UserGameId
                     WHERE ug.UserId = Users.Id),
                    (SELECT MIN(ug.UpdatedAt) FROM UserGames ug WHERE ug.UserId = Users.Id),
                    ((CAST(strftime('%s', 'now') AS INTEGER) * 10000 + 621355968000000) * 2048)
                )
                WHERE CreatedAt IS NULL OR CreatedAt = 0;
                """);

            migrationBuilder.DropColumn(
                name: "IsPublicProfile",
                table: "Users");

            migrationBuilder.RenameColumn(
                name: "CreatedAt",
                table: "Users",
                newName: "CreatedAtUtc");

            migrationBuilder.RenameColumn(
                name: "LastLoginAt",
                table: "Users",
                newName: "LastLoginAtUtc");

            migrationBuilder.AlterColumn<long>(
                name: "CreatedAtUtc",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "INTEGER",
                oldNullable: true);

            migrationBuilder.AddColumn<long>(
                name: "UpdatedAtUtc",
                table: "Users",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "OnboardingCompletedAtUtc",
                table: "Users",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE Users
                SET OnboardingCompletedAtUtc = COALESCE(LastLoginAtUtc, CreatedAtUtc)
                WHERE OnboardingCompletedAtUtc IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "OnboardingCompletedAtUtc",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "UpdatedAtUtc",
                table: "Users");

            migrationBuilder.AlterColumn<long>(
                name: "CreatedAtUtc",
                table: "Users",
                type: "INTEGER",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "INTEGER",
                oldNullable: false,
                oldDefaultValue: 0L);

            migrationBuilder.RenameColumn(
                name: "LastLoginAtUtc",
                table: "Users",
                newName: "LastLoginAt");

            migrationBuilder.RenameColumn(
                name: "CreatedAtUtc",
                table: "Users",
                newName: "CreatedAt");

            migrationBuilder.AddColumn<bool>(
                name: "IsPublicProfile",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("""
                UPDATE Users
                SET IsPublicProfile = IsProfilePublic;
                """);
        }
    }
}
