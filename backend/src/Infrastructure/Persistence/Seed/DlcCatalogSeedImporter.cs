using System.Text.Json;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Persistence.Seed;

public sealed class DlcCatalogSeedImporter(AppDbContext db, TimeProvider timeProvider)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private sealed record SeedItem(
        long IgdbId,
        long ParentIgdbId,
        string Kind,
        string Name,
        string? CoverUrl,
        int? ReleaseYear,
        long[]? AlsoIn);

    public async Task ImportAsync(string path, CancellationToken ct = default)
    {
        await using var file = File.OpenRead(path);
        var items = await JsonSerializer.DeserializeAsync<List<SeedItem>>(file, JsonOptions, ct) ?? [];
        var existing = await db.Dlcs.ToDictionaryAsync(d => d.IgdbId, ct);

        foreach (var item in items.DistinctBy(i => i.IgdbId))
        {
            if (!existing.TryGetValue(item.IgdbId, out var dlc))
            {
                db.Dlcs.Add(Dlc.Create(
                    item.IgdbId,
                    item.ParentIgdbId,
                    item.Name,
                    Enum.Parse<DlcKind>(item.Kind, ignoreCase: true),
                    item.CoverUrl,
                    item.ReleaseYear,
                    item.AlsoIn));
            }
            else if (dlc.AlsoInIgdbIds.Count == 0 && item.AlsoIn is { Length: > 0 })
            {
                dlc.LinkVersions(item.AlsoIn);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task ImportIgnoredAsync(string path, CancellationToken ct = default)
    {
        await using var file = File.OpenRead(path);
        var ids = await JsonSerializer.DeserializeAsync<List<long>>(file, JsonOptions, ct) ?? [];
        var approved = await db.Dlcs.AsNoTracking().Select(d => d.IgdbId).ToHashSetAsync(ct);
        var ignored = await db.IgnoredDlcs.AsNoTracking().Select(d => d.IgdbId).ToHashSetAsync(ct);
        var now = timeProvider.GetUtcNow();

        db.IgnoredDlcs.AddRange(ids
            .Distinct()
            .Where(id => id > 0 && !approved.Contains(id) && !ignored.Contains(id))
            .Select(id => IgnoredDlc.Create(id, now)));

        await db.SaveChangesAsync(ct);
    }
}
