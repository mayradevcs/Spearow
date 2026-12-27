using System.Security.Claims;
using Api.Features.Account;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>A lista de palavras, só para o Dono.</summary>
public static class WordEndpoints
{
    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        var words = api.MapGroup("/staff/words").RequireRole(UserRole.Owner);
        words.MapGet("", ListAsync).RequireRateLimiting("api-read");
        words.MapGet("/check", CheckAsync).RequireRateLimiting("api-read");
        words.MapPost("", AddAsync).RequireRateLimiting("api-write");
        words.MapDelete("/{term}", RemoveAsync).RequireRateLimiting("api-write");
    }

    private static async Task<Ok<List<string>>> ListAsync(AppDbContext db, CancellationToken ct) =>
        TypedResults.Ok(await db.BlockedTerms.AsNoTracking().OrderBy(t => t.Term).Select(t => t.Term).ToListAsync(ct));

    /// <summary>Testa um texto com as mesmas regras de quem salva o perfil.</summary>
    private static async Task<Ok<TextCheckDto>> CheckAsync(string field, string text, AppDbContext db, CancellationToken ct)
    {
        var problem = User.ProblemWith(field, text);
        if (problem is null && field == "Username"
            && await GameTitleUsernames.IsGameTitleAsync(db, User.NormalizeUsername(text), ct))
        {
            problem = GameTitleUsernames.Message;
        }

        return TypedResults.Ok(new TextCheckDto(problem));
    }

    private static async Task<Results<NoContent, BadRequest<string>>> AddAsync(
        AddBlockedTermRequest request, ClaimsPrincipal principal, AppDbContext db, TimeProvider timeProvider, CancellationToken ct)
    {
        var term = request.Term.Trim().ToLowerInvariant();
        if (!BlockedWords.IsValidTerm(term))
        {
            return TypedResults.BadRequest($"Use de 2 a {BlockedWords.MaxTermLength} caracteres, com pelo menos duas letras.");
        }

        if (await db.BlockedTerms.AnyAsync(t => t.Term == term, ct))
        {
            return TypedResults.BadRequest("Essa já está na lista.");
        }

        db.BlockedTerms.Add(BlockedTerm.Create(term));
        await SaveAsync(db, principal, "adicionou uma palavra à lista", timeProvider, ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound>> RemoveAsync(
        string term, ClaimsPrincipal principal, AppDbContext db, TimeProvider timeProvider, CancellationToken ct)
    {
        var found = await db.BlockedTerms.FirstOrDefaultAsync(t => t.Term == term, ct);
        if (found is null) return TypedResults.NotFound();

        db.BlockedTerms.Remove(found);
        await SaveAsync(db, principal, "tirou uma palavra da lista", timeProvider, ct);
        return TypedResults.NoContent();
    }

    // O registro não repete a palavra: ninguém precisa ficar lendo a lista.
    private static async Task SaveAsync(
        AppDbContext db, ClaimsPrincipal principal, string action, TimeProvider timeProvider, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = await StaffAccess.ActorAsync(db, principal, now, ct);
        db.ModerationLog.Add(ModerationLogEntry.Create(actor!.Username, action, now));
        await db.SaveChangesAsync(ct);
        await BlockedTermsStore.ReloadAsync(db, ct);
    }
}
