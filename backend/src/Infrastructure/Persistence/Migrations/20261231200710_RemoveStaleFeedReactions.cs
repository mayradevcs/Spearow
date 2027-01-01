using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    public partial class RemoveStaleFeedReactions : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_SessionDeleted
                AFTER DELETE ON GameSessions
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id;
                END;
                """);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_RunDeleted
                AFTER DELETE ON CampaignRuns
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id;
                END;
                """);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_UserGameDeleted
                AFTER DELETE ON UserGames
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id;
                END;
                """);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_RunUncompleted
                AFTER UPDATE OF Status ON CampaignRuns
                WHEN OLD.Status = 2 AND NEW.Status <> 2
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id AND Action = 'CompletedGame';
                END;
                """);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_RunUnstarted
                AFTER UPDATE OF Status ON CampaignRuns
                WHEN OLD.Status <> 0 AND NEW.Status = 0
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id AND Action = 'StartedGame';
                END;
                """);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_NoLongerWanted
                AFTER UPDATE OF Status ON UserGames
                WHEN OLD.Status = 0 AND NEW.Status <> 0
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id AND Action = 'AddedToWantToPlay';
                END;
                """);

            migrationBuilder.Sql("""
                CREATE TRIGGER TR_FeedReactions_Resumed
                AFTER UPDATE OF Status ON UserGames
                WHEN OLD.Status = 4 AND NEW.Status <> 4
                BEGIN
                    DELETE FROM FeedReactions WHERE ActivityId = OLD.Id AND Action = 'PausedGame';
                END;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_SessionDeleted;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_RunDeleted;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_UserGameDeleted;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_RunUncompleted;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_RunUnstarted;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_NoLongerWanted;");
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS TR_FeedReactions_Resumed;");
        }
    }
}
