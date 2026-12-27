using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionGameIndexAndFriendshipPair : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Pedidos cruzados criados antes do índice: mantém a amizade aceita (ou o pedido mais antigo).
            migrationBuilder.Sql("""
                DELETE FROM "Friendships" WHERE "Status" = 0 AND EXISTS (
                    SELECT 1 FROM "Friendships" AS o
                    WHERE o."RequesterId" = "Friendships"."AddresseeId"
                      AND o."AddresseeId" = "Friendships"."RequesterId"
                      AND (o."Status" <> 0 OR o."Id" < "Friendships"."Id"));
                """);
            // O EF não modela índice de expressão: uma linha por par, qualquer que seja o remetente.
            migrationBuilder.Sql("""
                CREATE UNIQUE INDEX "IX_Friendships_Pair" ON "Friendships" (
                    min("RequesterId", "AddresseeId"), max("RequesterId", "AddresseeId"));
                """);

            migrationBuilder.CreateIndex(
                name: "IX_GameSessions_UserId_GameId_PlayedAt",
                table: "GameSessions",
                columns: new[] { "UserId", "GameId", "PlayedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""DROP INDEX "IX_Friendships_Pair";""");

            migrationBuilder.DropIndex(
                name: "IX_GameSessions_UserId_GameId_PlayedAt",
                table: "GameSessions");
        }
    }
}
