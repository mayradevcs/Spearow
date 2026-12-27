using System.Globalization;
using System.Security.Claims;
using Api.Features.Notifications;
using Api.Features.Staff;
using Application.Abstractions;
using Application.Contracts;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Games;

/// <summary>
/// Correção proposta na ficha do jogo. De contribuidor para cima vai para a fila; a do Dono vale na hora.
/// </summary>
public static class CorrectGame
{
    public static void MapEndpoint(IEndpointRouteBuilder api) =>
        api.MapPost("/games/corrections", HandleAsync)
            .RequireRole(UserRole.Contributor)
            .RequireRateLimiting("api-write");

    private sealed record Change(SuggestionField Field, string? Old, string New, Guid Id);

    private static async Task<Results<Ok<CorrectionResultDto>, BadRequest<string>>> HandleAsync(
        GameCorrectionRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        IGameDurationProvider durationProvider,
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = (await StaffAccess.ActorAsync(db, principal, now, ct))!;
        var userId = Api.Endpoints.EndpointHelpers.GetUserId(principal);

        try
        {
            var game = await db.Games.FirstOrDefaultAsync(g => g.IgdbId == request.IgdbId, ct);
            var catalog = await FindInCatalogAsync(catalogProvider, request.IgdbId, ct);
            if (catalog is null)
            {
                return TypedResults.BadRequest(CatalogGameFactory.UnavailableMessage);
            }

            if (game is null)
            {
                game = CatalogGameFactory.Create(catalog);
                db.Games.Add(game);
            }

            await MatchWhatTheSheetShowsAsync(game, catalog, db, durationProvider, now, ct);

            var changes = new List<Change>();
            AddHours(changes, game, SuggestionField.MainStory, request.MainStoryHours);
            AddHours(changes, game, SuggestionField.Explorer, request.ExplorerHours);
            AddHours(changes, game, SuggestionField.Completionist, request.CompletionistHours);
            AddPlatforms(changes, game, request);

            byte[]? cover = null;
            if (!string.IsNullOrEmpty(request.CoverDataUrl))
            {
                cover = MediaStore.EncodeCover(request.CoverDataUrl);
                var coverId = Guid.CreateVersion7();
                changes.Add(new Change(SuggestionField.Cover, game.CoverUrl, MediaStore.CoverUrl(coverId), coverId));
            }

            if (changes.Count == 0)
            {
                return TypedResults.BadRequest("Nada mudou em relação ao que o jogo já tem.");
            }

            var direct = actor.Role == UserRole.Owner;
            var rows = changes
                .Select(c => GameSuggestion.Create(
                    game.Id, userId, actor.Username, c.Field, c.Old, c.New, request.Note, now, c.Id))
                .ToList();

            // A sugestão nova da mesma pessoa toma o lugar da que ainda esperava.
            var pending = await db.GameSuggestions
                .Where(s => s.GameId == game.Id && s.AuthorId == userId && s.Status == SuggestionStatus.Pending)
                .ToListAsync(ct);
            db.GameSuggestions.RemoveRange(pending.Where(old => rows.Any(row => SameTarget(old, row))));
            db.GameSuggestions.AddRange(rows);

            if (direct)
            {
                GameCorrections.Apply(game, rows, now);
                rows.ForEach(r => r.Decide(true, actor.Username, now));
                db.ModerationLog.Add(ModerationLogEntry.Create(actor.Username, $"corrigiu {game.Title}", now));
            }

            // O arquivo vem antes: o registro nunca aponta para uma imagem que não existe.
            if (cover is not null)
            {
                await media.WriteCoverAsync(rows.Single(r => r.Field == SuggestionField.Cover).Id, cover, ct);
            }

            await db.SaveChangesAsync(ct);
            await StaffNotices.RefreshWaitingAsync(db, direct ? null : userId, now, ct);
            return TypedResults.Ok(new CorrectionResultDto(direct));
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
    }

    private static async Task<CatalogGameDto?> FindInCatalogAsync(
        IGameCatalogProvider catalogProvider, int igdbId, CancellationToken ct)
    {
        try
        {
            return (await catalogProvider.GetByIdsAsync([igdbId], ct)).FirstOrDefault();
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            return null;
        }
    }

    /// <summary>
    /// A ficha completa o jogo com o que vem do catálogo sem gravar. Isso precisa estar gravado antes de
    /// corrigir, senão mudar um campo apagaria os outros que a pessoa estava vendo.
    /// </summary>
    private static async Task MatchWhatTheSheetShowsAsync(
        Game game,
        CatalogGameDto catalog,
        AppDbContext db,
        IGameDurationProvider durationProvider,
        DateTimeOffset now,
        CancellationToken ct)
    {
        await GameDurationSync.ApplyIfNeededAsync(game, durationProvider, now, ct);
        var shown = (await LocalDurationEnricher.EnrichAsync([catalog], db, ct))[0];
        game.FillMissingDurations(
            shown.MainStoryMinutes, shown.ExplorerMinutes, shown.CompletionistMinutes, shown.DurationSource, now);
        game.ApplyCatalog(catalog, mergePlatforms: true);
    }

    private static bool SameTarget(GameSuggestion old, GameSuggestion next) =>
        old.Field is SuggestionField.PlatformAdd or SuggestionField.PlatformRemove
            ? next.Field is SuggestionField.PlatformAdd or SuggestionField.PlatformRemove
              && string.Equals(old.NewValue, next.NewValue, StringComparison.OrdinalIgnoreCase)
            : old.Field == next.Field;

    private static void AddHours(List<Change> changes, Game game, SuggestionField field, int? hours)
    {
        var current = GameCorrections.CurrentValue(field, game);
        // Igual ao que a ficha já mostra (horas arredondadas) não é correção.
        if (hours is null
            || (current is not null && (int)Math.Round(int.Parse(current, CultureInfo.InvariantCulture) / 60.0) == hours))
        {
            return;
        }

        changes.Add(new Change(field, current, (hours.Value * 60).ToString(CultureInfo.InvariantCulture), Guid.CreateVersion7()));
    }

    private static void AddPlatforms(List<Change> changes, Game game, GameCorrectionRequest request)
    {
        var current = PlatformNormalizer.NormalizeLabels(game.OfficialPlatforms);

        foreach (var raw in (request.AddPlatforms ?? []).Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var platform = PlatformNormalizer.NormalizeOptionalUserPlatform(raw);
            if (platform is null || platform is Game.GenericEmulatorPlatform or Game.GenericPortablePlatform)
            {
                throw new DomainException("Escolha uma plataforma da lista.");
            }

            if (!current.Contains(platform, StringComparer.OrdinalIgnoreCase))
            {
                changes.Add(new Change(SuggestionField.PlatformAdd, null, platform, Guid.CreateVersion7()));
            }
        }

        foreach (var raw in (request.RemovePlatforms ?? []).Distinct(StringComparer.OrdinalIgnoreCase))
        {
            if (current.FirstOrDefault(p => string.Equals(p, raw, StringComparison.OrdinalIgnoreCase)) is { } platform)
            {
                changes.Add(new Change(SuggestionField.PlatformRemove, null, platform, Guid.CreateVersion7()));
            }
        }
    }
}
