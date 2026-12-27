using System.Security.Claims;
using Api.Endpoints;
using Domain.Enums;
using Domain.Services;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

public sealed record StaffActor(Guid Id, string Username, string PasswordHash, UserRole Role);

public static class StaffAccess
{
    /// <summary>Dono, admin e moderador só usam o cargo com as duas etapas ativas.</summary>
    public static async Task<bool> MissingTwoFactorAsync(
        AppDbContext db,
        Guid userId,
        UserRole role,
        CancellationToken ct) =>
        StaffRules.RequiresTwoFactor(role)
        && !await db.UserTwoFactors.AnyAsync(t => t.UserId == userId && t.EnabledAtUtc != null, ct);

    /// <summary>
    /// Quem está pedindo. Equipe punida ou sem as duas etapas obrigatórias vale como jogador enquanto durar.
    /// </summary>
    public static async Task<StaffActor?> ActorAsync(
        AppDbContext db,
        ClaimsPrincipal principal,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var userId = EndpointHelpers.GetUserId(principal);
        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new StaffActor(u.Id, u.Username, u.PasswordHash, u.Role))
            .FirstOrDefaultAsync(ct);
        if (user is null)
        {
            return null;
        }

        var suspended = await Restrictions.CurrentAsync(db, userId, now, ct) is not null
            || await MissingTwoFactorAsync(db, userId, user.Role, ct);
        return suspended ? user with { Role = UserRole.Player } : user;
    }

    /// <summary>Barra a rota para quem não tem o cargo mínimo. O cargo vem do banco, não do token.</summary>
    public static TBuilder RequireRole<TBuilder>(this TBuilder builder, UserRole minimum)
        where TBuilder : IEndpointConventionBuilder =>
        builder.AddEndpointFilter(async (context, next) =>
        {
            var services = context.HttpContext.RequestServices;
            var actor = await ActorAsync(
                services.GetRequiredService<AppDbContext>(),
                context.HttpContext.User,
                services.GetRequiredService<TimeProvider>().GetUtcNow(),
                context.HttpContext.RequestAborted);

            return actor is not null && actor.Role >= minimum ? await next(context) : Results.Forbid();
        });
}
