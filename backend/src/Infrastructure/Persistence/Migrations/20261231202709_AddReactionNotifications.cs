using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    public partial class AddReactionNotifications : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "NotifyReactions",
                table: "Users",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "ReferenceKind",
                table: "Notifications",
                type: "TEXT",
                maxLength: 32,
                nullable: true);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_LastRemoved AFTER DELETE ON FeedReactions
                WHEN NOT EXISTS (SELECT 1 FROM FeedReactions WHERE ActivityId = OLD.ActivityId AND Action = OLD.Action)
                BEGIN
                    DELETE FROM Notifications WHERE Type = 9 AND ReferenceId = OLD.ActivityId AND ReferenceKind = OLD.Action;
                END;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP TRIGGER TR_FeedReactions_LastRemoved;");

            migrationBuilder.DropColumn(
                name: "NotifyReactions",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ReferenceKind",
                table: "Notifications");
        }
    }
}
