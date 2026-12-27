using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Shelf;

internal static class VersionXp
{
    /// <summary>O jogador já zerou o original ou um remaster deste jogo?</summary>
    public static async Task<bool> CompletedInAnotherVersionAsync(AppDbContext db, UserGame userGame, CancellationToken ct)
    {
        // FindAsync e Local enxergam o que ainda não foi salvo (onboarding grava vários de uma vez).
        var game = await db.Games.FindAsync([userGame.GameId], ct);
        if (game is null)
        {
            return false;
        }

        // A moderação pode dizer que um remake é o mesmo jogo que o original.
        var sameAs = await db.GameRulings.AsNoTracking()
            .Where(r => r.IgdbId == game.IgdbId)
            .Select(r => r.SameAsIgdbId)
            .FirstOrDefaultAsync(ct);
        var root = sameAs ?? game.OriginalIgdbId ?? game.IgdbId;
        if (root <= 0)
        {
            return false;
        }

        var sameAsRoot = await db.GameRulings.AsNoTracking()
            .Where(r => r.SameAsIgdbId == root)
            .Select(r => r.IgdbId)
            .ToListAsync(ct);

        var family = await db.Games.AsNoTracking()
            .Where(g => g.IgdbId == root || g.OriginalIgdbId == root || sameAsRoot.Contains(g.IgdbId))
            .Select(g => g.Id)
            .ToListAsync(ct);
        family.AddRange(db.Games.Local
            .Where(g => g.IgdbId == root || g.OriginalIgdbId == root || sameAsRoot.Contains(g.IgdbId)).Select(g => g.Id));
        family.RemoveAll(id => id == game.Id);
        if (family.Count == 0)
        {
            return false;
        }

        return db.UserGames.Local.Any(ug => ug.UserId == userGame.UserId
                && family.Contains(ug.GameId)
                && ug.Runs.Any(r => r.Status == GameStatus.Completed && r.XpAwarded != null))
            || await db.UserGames.AnyAsync(ug => ug.UserId == userGame.UserId
                && family.Contains(ug.GameId)
                && ug.Runs.Any(r => r.Status == GameStatus.Completed && r.XpAwarded != null), ct);
    }
}
