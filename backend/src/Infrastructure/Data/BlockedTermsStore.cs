using Domain.Entities;
using Domain.Services;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Data;

/// <summary>Mantém o filtro em memória igual à lista do banco.</summary>
public static class BlockedTermsStore
{
    /// <summary>Na primeira subida, grava a lista inicial.</summary>
    public static async Task InitializeAsync(AppDbContext db, CancellationToken ct)
    {
        if (!await db.BlockedTerms.AnyAsync(ct))
        {
            db.BlockedTerms.AddRange(BlockedWords.InitialTerms().Distinct().Select(BlockedTerm.Create));
            await db.SaveChangesAsync(ct);
        }

        await ReloadAsync(db, ct);
    }

    public static async Task ReloadAsync(AppDbContext db, CancellationToken ct) =>
        BlockedWords.Use(await db.BlockedTerms.AsNoTracking().Select(t => t.Term).ToListAsync(ct));
}
