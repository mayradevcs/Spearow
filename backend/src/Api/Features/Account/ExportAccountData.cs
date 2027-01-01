using System.Security.Claims;
using Api.Endpoints;
using Api.Features.Shelf;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

public static class ExportAccountData
{
    public static void MapEndpoint(IEndpointRouteBuilder group)
    {
        group.MapGet("/account/export", HandleAsync)
            .RequireRateLimiting("api-write");
    }

    public static async Task<Results<Ok<object>, NotFound>> HandleAsync(
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return TypedResults.NotFound();
        }

        var shelf = await GetMyShelf.BuildResponseAsync(db, userId, timeProvider, ct);

        var sessions = await db.GameSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Join(db.Games, s => s.GameId, g => g.Id, (s, g) => new
            {
                s.GameId,
                g.Title,
                s.CampaignRunId,
                s.DurationMinutes,
                s.PlayedAt,
                s.CheckpointNote,
                Dlc = db.Dlcs.Where(d => d.Id == s.DlcId).Select(d => d.Name).FirstOrDefault()
            })
            .ToListAsync(ct);

        var friendships = await db.Friendships
            .AsNoTracking()
            .Where(f => f.RequesterId == userId || f.AddresseeId == userId)
            .Join(
                db.Users,
                f => f.RequesterId == userId ? f.AddresseeId : f.RequesterId,
                u => u.Id,
                (f, u) => new
                {
                    u.Username,
                    u.DisplayName,
                    f.Status,
                    SentByMe = f.RequesterId == userId,
                    f.CreatedAtUtc,
                    f.RespondedAtUtc
                })
            .ToListAsync(ct);

        var gameIds = new[] { user.FavoriteGameId, user.GuiltyPleasureGameId };
        var showcaseTitles = await db.Games
            .AsNoTracking()
            .Where(g => gameIds.Contains(g.Id))
            .Select(g => new { g.Id, g.Title })
            .ToListAsync(ct);
        string? TitleOf(Guid? id) => showcaseTitles.FirstOrDefault(g => g.Id == id)?.Title;

        var devices = await db.RefreshTokens
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .Select(t => new { t.UserAgent, t.IssuedAtUtc })
            .ToListAsync(ct);

        var reactions = await db.FeedReactions
            .AsNoTracking()
            .Where(r => r.UserId == userId)
            .Select(r => new { r.Reaction, r.Action, r.ActivityId, r.CreatedAtUtc })
            .ToListAsync(ct);

        return TypedResults.Ok<object>(new
        {
            ExportedAtUtc = timeProvider.GetUtcNow(),
            Account = new
            {
                user.DisplayName,
                user.Username,
                user.Email,
                user.Bio,
                user.AvatarUrl,
                user.BannerStyle,
                user.FavoritePlatform,
                user.OwnedPlatforms,
                FavoriteGame = TitleOf(user.FavoriteGameId),
                user.FavoriteFranchiseName,
                GuiltyPleasure = TitleOf(user.GuiltyPleasureGameId),
                user.CreatedAtUtc,
                user.UpdatedAtUtc,
                user.LastLoginAtUtc,
                user.OnboardingCompletedAtUtc,
                user.UsernameChangedAtUtc
            },
            Privacy = new
            {
                user.IsProfilePublic,
                user.IsListedInDiscover,
                user.ShowActivityToFriends,
                user.AllowFriendRequests,
                user.FriendListVisibility,
                user.NotifyReactions
            },
            Shelf = shelf.Items,
            Dlcs = await DlcMarks.LoadAsync(db, userId, ct),
            Sessions = sessions.OrderByDescending(s => s.PlayedAt),
            Friendships = friendships.Select(f => new
            {
                f.Username,
                f.DisplayName,
                Status = f.Status == FriendshipStatus.Accepted ? "accepted" : "pending",
                f.SentByMe,
                f.CreatedAtUtc,
                f.RespondedAtUtc
            }),
            Reactions = reactions.OrderByDescending(r => r.CreatedAtUtc),
            Accesses = devices.OrderByDescending(d => d.IssuedAtUtc)
        });
    }
}
