using System.Security.Claims;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>Quem está no site, visto pela equipe.</summary>
public static class PeopleEndpoints
{
    private const int MaxItems = 100;
    private static readonly TimeSpan ActiveWindow = TimeSpan.FromDays(7);
    private static readonly string[] Filters = ["all", "active", "punished", "silenced", "blocked", "banned", "noted"];

    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        var staff = api.MapGroup("/staff").RequireRole(UserRole.Moderator);
        staff.MapGet("/people", ListAsync).RequireRateLimiting("api-read");
        staff.MapGet("/people/{username}", GetAsync).RequireRateLimiting("api-read");
        staff.MapGet("/team", TeamAsync).RequireRole(UserRole.Owner).RequireRateLimiting("api-read");
        staff.MapGet("/overview", OverviewAsync).RequireRole(UserRole.Owner).RequireRateLimiting("api-read");
    }

    public static SanctionDto ToDto(Sanction s) => new(
        s.Id, s.Kind.ToString(), s.Reason, s.ActorUsername, s.CreatedAtUtc, s.EndsAtUtc, s.LiftedAtUtc, s.LiftedByUsername);

    private static async Task<Ok<StaffPeopleDto>> ListAsync(
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct,
        string? search = null,
        string filter = "all")
    {
        var now = timeProvider.GetUtcNow();
        var counts = new Dictionary<string, int>();
        foreach (var name in Filters)
        {
            counts[name] = name == "banned"
                ? await Bans(db, now).CountAsync(ct)
                : await Filtered(db, now, name).CountAsync(ct);
        }

        var term = search?.Trim().TrimStart('@').ToLowerInvariant();
        if (filter == "banned")
        {
            var banned = (await Bans(db, now).AsNoTracking()
                    .Where(s => string.IsNullOrEmpty(term) || s.Username.Contains(term))
                    .OrderByDescending(s => s.CreatedAtUtc)
                    .Take(MaxItems)
                    .ToListAsync(ct))
                .Select(s => new StaffPersonDto(s.Username, s.Username, null, nameof(UserRole.Player), 0, ToDto(s), false, true))
                .ToList();
            return TypedResults.Ok(new StaffPeopleDto(banned, counts));
        }

        var users = Filtered(db, now, filter);
        if (!string.IsNullOrEmpty(term))
        {
            users = users.Where(u => u.NormalizedUsername.Contains(term) || u.DisplayName.ToLower().Contains(term));
        }

        var page = await users.OrderByDescending(u => u.LastLoginAtUtc).Take(MaxItems).ToListAsync(ct);
        return TypedResults.Ok(new StaffPeopleDto(await ToPeopleAsync(db, now, page, ct), counts));
    }

    private static IQueryable<Sanction> Bans(AppDbContext db, DateTimeOffset now) =>
        Restrictions.Active(db, now).Where(s => s.Kind == SanctionKind.Ban);

    private static IQueryable<User> Filtered(AppDbContext db, DateTimeOffset now, string filter)
    {
        var users = db.Users.AsNoTracking();
        var active = Restrictions.Active(db, now);
        var since = now - ActiveWindow;
        return filter switch
        {
            "active" => users.Where(u => u.LastLoginAtUtc >= since),
            "punished" => users.Where(u => active.Any(s => s.UserId == u.Id)),
            "silenced" => users.Where(u => active.Any(s => s.UserId == u.Id && s.Kind == SanctionKind.Silence)),
            "blocked" => users.Where(u => active.Any(s => s.UserId == u.Id && s.Kind == SanctionKind.Block)),
            "noted" => users.Where(u => db.StaffNotes.Any(n => n.UserId == u.Id)),
            _ => users
        };
    }

    private static async Task<List<StaffPersonDto>> ToPeopleAsync(
        AppDbContext db,
        DateTimeOffset now,
        IReadOnlyList<User> users,
        CancellationToken ct)
    {
        var ids = users.Select(u => u.Id).ToList();
        var games = await db.UserGames.AsNoTracking()
            .Where(g => ids.Contains(g.UserId))
            .GroupBy(g => g.UserId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToListAsync(ct);
        var sanctions = await Restrictions.Active(db, now).AsNoTracking()
            .Where(s => s.UserId != null && ids.Contains(s.UserId.Value))
            .ToListAsync(ct);
        var noted = await db.StaffNotes.AsNoTracking()
            .Where(n => ids.Contains(n.UserId))
            .Select(n => n.UserId)
            .Distinct()
            .ToListAsync(ct);

        return users.Select(u =>
        {
            var sanction = sanctions.Where(s => s.UserId == u.Id).MaxBy(s => s.Kind);
            return new StaffPersonDto(
                u.Username,
                u.DisplayName,
                u.AvatarUrl,
                u.Role.ToString(),
                games.FirstOrDefault(g => g.Key == u.Id)?.Count ?? 0,
                sanction is null ? null : ToDto(sanction),
                noted.Contains(u.Id));
        }).ToList();
    }

    private static async Task<Results<Ok<StaffPersonDetailDto>, NotFound>> GetAsync(
        string username,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = await StaffAccess.ActorAsync(db, principal, now, ct);
        var detail = await DetailAsync(db, actor!, username, now, ct);
        return detail is null ? TypedResults.NotFound() : TypedResults.Ok(detail);
    }

    public static async Task<StaffPersonDetailDto?> DetailAsync(
        AppDbContext db,
        StaffActor actor,
        string username,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var handle = User.NormalizeUsername(username);
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.NormalizedUsername == handle, ct);
        if (user is null)
        {
            return null;
        }

        var person = (await ToPeopleAsync(db, now, [user], ct))[0];
        // Histórico e observações são só sobre quem está abaixo.
        var above = actor.Role > user.Role;
        var history = above
            ? await db.Sanctions.AsNoTracking().Where(s => s.UserId == user.Id).OrderByDescending(s => s.CreatedAtUtc).ToListAsync(ct)
            : [];
        var notes = above
            ? await db.StaffNotes.AsNoTracking().Where(n => n.UserId == user.Id).OrderByDescending(n => n.CreatedAtUtc).ToListAsync(ct)
            : [];

        var current = await Restrictions.CurrentAsync(db, user.Id, now, ct);
        var canApply = Enum.GetValues<SanctionKind>()
            .Where(k => StaffRules.CanApply(actor.Role, user.Role, k) && StaffRules.Aggravates(k, current?.Kind))
            .Select(k => k.ToString())
            .ToList();

        return new StaffPersonDetailDto(
            person,
            user.Bio,
            await db.UserGames.CountAsync(g => g.UserId == user.Id && g.Status == GameStatus.Completed, ct),
            await db.Friendships.CountAsync(
                f => f.Status == FriendshipStatus.Accepted && (f.RequesterId == user.Id || f.AddresseeId == user.Id), ct),
            user.CreatedAtUtc,
            history.Select(ToDto).ToList(),
            notes.Select(n => new StaffNoteDto(n.Id, user.Username, n.Text, n.AuthorUsername, n.CreatedAtUtc)).ToList(),
            canApply,
            current is not null && StaffRules.CanApply(actor.Role, user.Role, current.Kind),
            above,
            actor.Role == UserRole.Owner && user.Role != UserRole.Owner);
    }

    private static async Task<Ok<IReadOnlyList<StaffPersonDto>>> TeamAsync(
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var team = await db.Users.AsNoTracking()
            .Where(u => u.Role != UserRole.Player && u.Role != UserRole.Owner)
            .OrderBy(u => u.NormalizedUsername)
            .ToListAsync(ct);
        return TypedResults.Ok<IReadOnlyList<StaffPersonDto>>(
            await ToPeopleAsync(db, timeProvider.GetUtcNow(), team, ct));
    }

    private static async Task<Ok<StaffOverviewDto>> OverviewAsync(AppDbContext db, TimeProvider timeProvider, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var notes = await db.StaffNotes.AsNoTracking()
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(4)
            .Join(db.Users.AsNoTracking(), n => n.UserId, u => u.Id,
                (n, u) => new StaffNoteDto(n.Id, u.Username, n.Text, n.AuthorUsername, n.CreatedAtUtc))
            .ToListAsync(ct);
        var log = await db.ModerationLog.AsNoTracking()
            .OrderByDescending(l => l.CreatedAtUtc)
            .Take(10)
            .ToListAsync(ct);

        return TypedResults.Ok(new StaffOverviewDto(
            await db.Users.CountAsync(ct),
            await Filtered(db, now, "active").CountAsync(ct),
            await Restrictions.Active(db, now).CountAsync(ct),
            await db.Users.CountAsync(u => u.Role != UserRole.Player && u.Role != UserRole.Owner, ct),
            notes.OrderByDescending(n => n.CreatedAtUtc).ToList(),
            log.Select(l => $"@{l.ActorUsername} {l.Action}").ToList()));
    }
}
