using System.Security.Claims;
using Api.Endpoints;
using Application.DTOs;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

public static class UpdatePrivacy
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapPut("/account/privacy", HandleAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<NoContent, NotFound, BadRequest<string>>> HandleAsync(
        UpdatePrivacyRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        CancellationToken ct)
    {
        if (!Enum.IsDefined(request.FriendListVisibility))
        {
            return TypedResults.BadRequest("Visibilidade da lista de amigos inválida.");
        }

        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return TypedResults.NotFound();
        }

        user.UpdatePrivacy(
            request.IsProfilePublic,
            request.IsListedInDiscover,
            request.ShowActivityToFriends,
            request.AllowFriendRequests,
            request.FriendListVisibility);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
