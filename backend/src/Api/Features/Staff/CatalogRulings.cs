using System.Security.Claims;
using Application.Contracts;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

public static class CatalogRulings
{
    public const string NotAVisualRemakeMessage = "Só um remake com jogo original conhecido pode ser marcado assim.";
    private const int RemakeGameType = 8;

    public sealed record DlcItem(long IgdbId, string Name, string? CoverUrl, int? ReleaseYear, bool Listed);

    public sealed record Sheet(
        long IgdbId,
        string Title,
        bool Hidden,
        bool SameGame,
        bool CanBeSameGame,
        string? OriginalTitle,
        IReadOnlyList<DlcItem> Dlcs);

    public sealed record GameRequest(bool Hidden, bool SameGame);

    public sealed record DlcRequest(bool Listed);

    public sealed record QueueRequest(IReadOnlyList<long> IgdbIds, bool Listed);

    public sealed record Queued(long IgdbId, long ParentIgdbId, string? ParentTitle, string Name, string? CoverUrl, int? ReleaseYear);

    public sealed record Ruled(long IgdbId, string Title, string? CoverUrl, bool SameGame);

    public sealed record HiddenDlc(long IgdbId, long ParentIgdbId, string? ParentTitle, string Name, string? CoverUrl);

    public sealed record RuledList(IReadOnlyList<Ruled> Games, IReadOnlyList<HiddenDlc> Dlcs);

    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        var group = api.MapGroup("/staff/catalog").RequireRole(UserRole.Admin);
        group.MapGet("", ListAsync).RequireRateLimiting("api-read");
        group.MapGet("/queue", QueueAsync).RequireRateLimiting("api-read");
        group.MapPost("/queue", DecideQueueAsync).RequireRateLimiting("api-write");
        group.MapGet("/{igdbId:long}", SheetAsync).RequireRateLimiting("api-read");
        group.MapPut("/{igdbId:long}", DecideAsync).RequireRateLimiting("api-write");
        group.MapPut("/{igdbId:long}/dlcs/{dlcIgdbId:long}", DecideDlcAsync).RequireRateLimiting("api-write");
    }

    private static async Task<Ok<RuledList>> ListAsync(AppDbContext db, IGameCatalogProvider catalog, CancellationToken ct)
    {
        var games = await db.GameRulings.AsNoTracking()
            .Where(r => r.IsHidden)
            .OrderBy(r => r.Title)
            .Select(r => new { r.IgdbId, r.Title, r.SameAsIgdbId })
            .ToListAsync(ct);
        var dlcs = await db.Dlcs.AsNoTracking()
            .Where(d => d.IsHidden)
            .OrderBy(d => d.Name)
            .Select(d => new { d.IgdbId, d.ParentIgdbId, d.Name, d.CoverUrl })
            .ToListAsync(ct);

        var ids = games.Select(g => g.IgdbId).Concat(dlcs.Select(d => d.ParentIgdbId))
            .Where(id => id is > 0 and <= int.MaxValue)
            .Select(id => (int)id);
        var found = (await catalog.GetByIdsAsync(ids, ct))
            .DistinctBy(g => g.IgdbId)
            .ToDictionary(g => (long)g.IgdbId);

        return TypedResults.Ok(new RuledList(
            [.. games.Select(g => new Ruled(g.IgdbId, g.Title, found.GetValueOrDefault(g.IgdbId)?.CoverUrl, g.SameAsIgdbId != null))],
            [.. dlcs.Select(d => new HiddenDlc(d.IgdbId, d.ParentIgdbId, found.GetValueOrDefault(d.ParentIgdbId)?.Title, d.Name, d.CoverUrl))]));
    }

    private static async Task<Ok<IReadOnlyList<Queued>>> QueueAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.PendingDlcs.AsNoTracking()
            .Select(d => new Queued(
                d.IgdbId,
                d.ParentIgdbId,
                db.Games.Where(g => g.IgdbId == d.ParentIgdbId).Select(g => g.Title).FirstOrDefault(),
                d.Name,
                d.CoverUrl,
                d.ReleaseYear))
            .ToListAsync(ct);

        return TypedResults.Ok<IReadOnlyList<Queued>>([.. rows.OrderBy(r => r.ParentTitle).ThenBy(r => r.Name)]);
    }

    private static async Task<Results<NoContent, NotFound>> DecideQueueAsync(
        QueueRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var pending = await db.PendingDlcs.Where(d => request.IgdbIds.Contains(d.IgdbId)).ToListAsync(ct);
        if (pending.Count == 0)
        {
            return TypedResults.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var actor = (await StaffAccess.ActorAsync(db, principal, now, ct))!;
        if (request.Listed)
        {
            var ids = pending.Select(d => d.IgdbId).ToList();
            db.IgnoredDlcs.RemoveRange(await db.IgnoredDlcs.Where(d => ids.Contains(d.IgdbId)).ToListAsync(ct));
            var existing = await db.Dlcs.Where(d => ids.Contains(d.IgdbId)).ToListAsync(ct);
            existing.ForEach(d => d.Show());
            var listed = existing.Select(d => d.IgdbId).ToHashSet();
            db.Dlcs.AddRange(pending.Where(d => !listed.Contains(d.IgdbId)).Select(d => d.Approve()));
        }
        else
        {
            db.IgnoredDlcs.AddRange(pending.Select(d => IgnoredDlc.Create(d.IgdbId, now)));
        }

        db.PendingDlcs.RemoveRange(pending);
        var verb = request.Listed ? "aprovou" : "recusou";
        db.ModerationLog.Add(ModerationLogEntry.Create(actor.Username, $"{verb} {pending.Count} DLC(s) da fila", now));
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<Sheet>, NotFound>> SheetAsync(
        long igdbId, AppDbContext db, IGameCatalogProvider catalog, CancellationToken ct)
    {
        var relations = await catalog.GetRelationsAsync(igdbId, ct);
        return relations is null
            ? TypedResults.NotFound()
            : TypedResults.Ok(await BuildAsync(db, igdbId, relations, ct));
    }

    private static async Task<Results<Ok<Sheet>, NotFound, BadRequest<string>>> DecideAsync(
        long igdbId,
        GameRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IGameCatalogProvider catalog,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var relations = await catalog.GetRelationsAsync(igdbId, ct);
        if (relations is null)
        {
            return TypedResults.NotFound();
        }

        if (request.SameGame && !CanBeSameGame(relations))
        {
            return TypedResults.BadRequest(NotAVisualRemakeMessage);
        }

        var now = timeProvider.GetUtcNow();
        var actor = (await StaffAccess.ActorAsync(db, principal, now, ct))!;
        var ruling = await db.GameRulings.FirstOrDefaultAsync(r => r.IgdbId == igdbId, ct);
        if (ruling is null)
        {
            ruling = GameRuling.Create(igdbId, relations.Title);
            db.GameRulings.Add(ruling);
        }

        ruling.Decide(request.Hidden, request.SameGame ? relations.OriginalIgdbId : null, actor.Username, now);
        db.ModerationLog.Add(ModerationLogEntry.Create(actor.Username, $"moderou {relations.Title} no catálogo", now));
        await db.SaveChangesAsync(ct);

        return TypedResults.Ok(await BuildAsync(db, igdbId, relations, ct));
    }

    private static async Task<Results<Ok<Sheet>, NotFound>> DecideDlcAsync(
        long igdbId,
        long dlcIgdbId,
        DlcRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IGameCatalogProvider catalog,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var relations = await catalog.GetRelationsAsync(igdbId, ct);
        if (relations is null)
        {
            return TypedResults.NotFound();
        }

        var dlc = await db.Dlcs.FirstOrDefaultAsync(d => d.IgdbId == dlcIgdbId, ct);
        var related = relations.Dlcs.FirstOrDefault(d => d.IgdbId == dlcIgdbId);
        if (dlc is null)
        {
            if (related is null)
            {
                return TypedResults.NotFound();
            }

            if (request.Listed)
            {
                dlc = Dlc.Create(
                    dlcIgdbId,
                    igdbId,
                    Dlc.FitName(related.Name),
                    related.IsStandalone ? DlcKind.Standalone : DlcKind.Campaign,
                    related.CoverUrl,
                    related.ReleaseYear);
                db.Dlcs.Add(dlc);
            }
        }
        else if (request.Listed)
        {
            dlc.Show();
        }
        else
        {
            dlc.Hide();
        }

        if (request.Listed)
        {
            db.IgnoredDlcs.RemoveRange(await db.IgnoredDlcs.Where(d => d.IgdbId == dlcIgdbId).ToListAsync(ct));
            db.PendingDlcs.RemoveRange(await db.PendingDlcs.Where(d => d.IgdbId == dlcIgdbId).ToListAsync(ct));
        }

        if (dlc is not null)
        {
            var now = timeProvider.GetUtcNow();
            var actor = (await StaffAccess.ActorAsync(db, principal, now, ct))!;
            var verb = request.Listed ? "aprovou" : "ocultou";
            db.ModerationLog.Add(ModerationLogEntry.Create(actor.Username, $"{verb} a DLC {dlc.Name}", now));
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(await BuildAsync(db, igdbId, relations, ct));
    }

    private static bool CanBeSameGame(CatalogRelations relations) =>
        relations is { GameType: RemakeGameType, OriginalIgdbId: > 0 };

    private static async Task<Sheet> BuildAsync(AppDbContext db, long igdbId, CatalogRelations relations, CancellationToken ct)
    {
        var ruling = await db.GameRulings.AsNoTracking().FirstOrDefaultAsync(r => r.IgdbId == igdbId, ct);
        var relatedIds = relations.Dlcs.Select(d => (long)d.IgdbId).ToList();
        var curated = await db.Dlcs.AsNoTracking()
            .Where(d => relatedIds.Contains(d.IgdbId) || d.ParentIgdbId == igdbId || d.AlsoInIgdbIds.Contains(igdbId))
            .ToDictionaryAsync(d => d.IgdbId, ct);

        var dlcs = curated.Values
            .Select(d => new DlcItem(d.IgdbId, d.Name, d.CoverUrl, d.ReleaseYear, !d.IsHidden))
            .Concat(relations.Dlcs
                .Where(d => !curated.ContainsKey(d.IgdbId))
                .Select(d => new DlcItem(d.IgdbId, d.Name, d.CoverUrl, d.ReleaseYear, false)))
            .OrderByDescending(d => d.Listed)
            .ThenBy(d => d.ReleaseYear)
            .ThenBy(d => d.Name)
            .ToList();

        return new Sheet(
            igdbId,
            relations.Title,
            ruling?.IsHidden ?? false,
            ruling?.SameAsIgdbId is not null,
            CanBeSameGame(relations),
            relations.OriginalTitle,
            dlcs);
    }
}
