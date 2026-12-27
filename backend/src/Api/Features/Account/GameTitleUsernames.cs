using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

public static class GameTitleUsernames
{
    public const string Message = "Este username é o nome de um jogo. Escolha outro.";

    public static async Task<bool> IsGameTitleAsync(AppDbContext db, string handle, CancellationToken ct)
    {
        if (handle.Length == 0 || !handle.All(char.IsAsciiLetterOrDigit))
        {
            return false;
        }

        if (await db.DurationCatalogEntries.AnyAsync(e => e.NormalizedTitle.Replace(" ", "") == handle, ct))
        {
            return true;
        }

        var titles = db.Games.AsNoTracking().Select(g => g.Title).AsAsyncEnumerable();
        await foreach (var title in titles.WithCancellation(ct))
        {
            if (GameTitleNormalizer.Normalize(title).Replace(" ", "") == handle)
            {
                return true;
            }
        }

        return false;
    }
}
