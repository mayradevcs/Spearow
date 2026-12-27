using System.Security.Claims;
using Application.Contracts;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Features.Games;

public static partial class SearchGames
{
    private const int MinSearchLength = 2;
    private const int MaxSearchLength = 80;
    private const string LoggerCategory = "Api.Features.Games.SearchGames";

    public sealed record Response(IReadOnlyList<CatalogGameDto> Items);

    public static void MapEndpoint(IEndpointRouteBuilder routes)
    {
        routes.MapGet("/games/search", HandleAsync)
            .RequireRateLimiting("api-read");
    }

    public static async Task<Results<Ok<Response>, BadRequest<string>>> HandleAsync(
        string? q,
        ClaimsPrincipal user,
        AppDbContext db,
        IGameCatalogProvider catalogProvider,
        TimeProvider timeProvider,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var term = q?.Trim() ?? string.Empty;
        if (term.Length < MinSearchLength)
        {
            return TypedResults.BadRequest("A busca deve ter pelo menos 2 caracteres.");
        }

        if (term.Length > MaxSearchLength)
        {
            return TypedResults.BadRequest($"A busca deve ter no máximo {MaxSearchLength} caracteres.");
        }

        var parsedQuery = IgdbSearchQueryParser.Parse(term);
        var localSearchTerm = parsedQuery.CleanedTerm.Length >= MinSearchLength
            ? parsedQuery.CleanedTerm
            : term;

        var now = timeProvider.GetUtcNow();
        var localResults = await LoadLocalResultsAsync(db, localSearchTerm, now, ct);

        IReadOnlyList<CatalogGameDto> rawExternalResults;
        try
        {
            rawExternalResults = await catalogProvider.SearchAsync(term, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            loggerFactory.CreateLogger(LoggerCategory).LogWarning(
                ex,
                "Falha ao consultar o provedor externo de catálogo para '{Term}'. Usando fallback local ({LocalCount} jogos).",
                term,
                localResults.Count);
            rawExternalResults = [];
        }

        var merged = MergeResults(
            await CurationFilter.ApplyAsync(localResults, db, ct),
            await CurationFilter.ApplyAsync(rawExternalResults, db, ct), parsedQuery.HasRemakeIntent, now);
        if (merged.Count == 0)
        {
            return TypedResults.Ok(new Response([]));
        }

        var enrichedMerged = await StaffEdits.ApplyAsync(
            await LocalDurationEnricher.EnrichAsync(merged, db, ct), db, ct);
        var withRunsMerged = await EnrichUserRunsAsync(enrichedMerged, user, db, ct);

        return TypedResults.Ok(new Response(withRunsMerged));
    }
}