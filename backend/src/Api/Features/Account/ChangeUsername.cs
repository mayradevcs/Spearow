using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Domain.Entities;
using Domain.Exceptions;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

public static class ChangeUsername
{
    private const string Taken = "Este username já está em uso.";

    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPut("/account/username", HandleAsync)
            .RequireRateLimiting("auth-strict");
    }

    public static async Task<Results<NoContent, NotFound, BadRequest<string>, Conflict<string>>> HandleAsync(
        ChangeUsernameRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return TypedResults.NotFound();
        }

        if (hasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            return TypedResults.BadRequest("Senha atual incorreta.");
        }

        var handle = User.NormalizeUsername(request.NewUsername);
        if (await db.Users.AnyAsync(u => u.NormalizedUsername == handle && u.Id != userId, ct))
        {
            return TypedResults.Conflict(Taken);
        }

        try
        {
            user.ChangeUsername(handle, timeProvider.GetUtcNow());
            await db.SaveChangesAsync(ct);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }
        catch (DbUpdateException)
        {
            // Outra pessoa ficou com o nome entre a checagem e a gravação (índice único).
            return TypedResults.Conflict(Taken);
        }

        return TypedResults.NoContent();
    }
}
