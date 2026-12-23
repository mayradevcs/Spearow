using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFriendshipWorkflowAndNotifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Friendships_AddresseeId",
                table: "Friendships");

            migrationBuilder.AddColumn<long>(
                name: "CreatedAtUtc",
                table: "Friendships",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "RespondedAtUtc",
                table: "Friendships",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "Friendships",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.Sql("""
                DELETE FROM Friendships
                WHERE rowid NOT IN (
                    SELECT MIN(rowid)
                    FROM Friendships
                    GROUP BY
                        CASE WHEN RequesterId < AddresseeId THEN RequesterId ELSE AddresseeId END,
                        CASE WHEN RequesterId < AddresseeId THEN AddresseeId ELSE RequesterId END
                );
                """);

            migrationBuilder.Sql("""
                UPDATE Friendships
                SET Status = 1,
                    CreatedAtUtc = CASE WHEN CreatedAtUtc = 0 THEN ((CAST(strftime('%s', 'now') AS INTEGER) * 10000 + 621355968000000) * 2048) ELSE CreatedAtUtc END,
                    RespondedAtUtc = COALESCE(RespondedAtUtc, ((CAST(strftime('%s', 'now') AS INTEGER) * 10000 + 621355968000000) * 2048));
                """);

            migrationBuilder.Sql("""
                CREATE UNIQUE INDEX IX_Friendships_BidirectionalPair
                ON Friendships (
                    CASE WHEN RequesterId < AddresseeId THEN RequesterId ELSE AddresseeId END,
                    CASE WHEN RequesterId < AddresseeId THEN AddresseeId ELSE RequesterId END
                );
                """);

            migrationBuilder.CreateTable(
                name: "Notifications",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    RecipientUserId = table.Column<Guid>(type: "TEXT", nullable: false),
                    ActorUserId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Type = table.Column<int>(type: "INTEGER", nullable: false),
                    ReferenceId = table.Column<Guid>(type: "TEXT", nullable: false),
                    IsRead = table.Column<bool>(type: "INTEGER", nullable: false),
                    CreatedAtUtc = table.Column<long>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Notifications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Notifications_Users_ActorUserId",
                        column: x => x.ActorUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Notifications_Users_RecipientUserId",
                        column: x => x.RecipientUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Friendships_AddresseeId_Status",
                table: "Friendships",
                columns: new[] { "AddresseeId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_ActorUserId",
                table: "Notifications",
                column: "ActorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_RecipientUserId_IsRead_CreatedAtUtc",
                table: "Notifications",
                columns: new[] { "RecipientUserId", "IsRead", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_ReferenceId_Type",
                table: "Notifications",
                columns: new[] { "ReferenceId", "Type" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX IF EXISTS IX_Friendships_BidirectionalPair;");

            migrationBuilder.DropTable(
                name: "Notifications");

            migrationBuilder.DropIndex(
                name: "IX_Friendships_AddresseeId_Status",
                table: "Friendships");

            migrationBuilder.DropColumn(
                name: "CreatedAtUtc",
                table: "Friendships");

            migrationBuilder.DropColumn(
                name: "RespondedAtUtc",
                table: "Friendships");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Friendships");

            migrationBuilder.CreateIndex(
                name: "IX_Friendships_AddresseeId",
                table: "Friendships",
                column: "AddresseeId");
        }
    }
}
