using System.Security.Claims;
using Api.Features.Notifications;
using Api.Features.Profile;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Staff;

/// <summary>Punir, desfazer, anotar, limpar conteúdo e dar cargo. A hierarquia é checada aqui, no servidor.</summary>
public static class ModerationEndpoints
{
    private static readonly TimeSpan IpBlock = TimeSpan.FromDays(30);
    private const string WrongPassword = "Senha incorreta.";

    private static readonly Dictionary<SanctionKind, string> Verbs = new()
    {
        [SanctionKind.Warning] = "advertiu",
        [SanctionKind.Silence] = "silenciou",
        [SanctionKind.Block] = "bloqueou",
        [SanctionKind.Ban] = "baniu"
    };

    private static readonly Dictionary<UserRole, string> RoleNames = new()
    {
        [UserRole.Player] = "Jogador",
        [UserRole.Contributor] = "Contribuidor",
        [UserRole.Moderator] = "Moderador",
        [UserRole.Admin] = "Admin"
    };

    public static void MapEndpoints(IEndpointRouteBuilder api)
    {
        var staff = api.MapGroup("/staff").RequireRole(UserRole.Moderator);
        // Ações que pedem senha usam o limite de autenticação contra tentativa e erro.
        staff.MapPost("/people/{username}/sanctions", SanctionAsync).RequireRateLimiting("api-write");
        staff.MapPost("/people/{username}/ban", BanAsync).RequireRole(UserRole.Owner).RequireRateLimiting("auth-strict");
        staff.MapDelete("/people/{username}/sanction", LiftAsync).RequireRateLimiting("api-write");
        staff.MapPost("/people/{username}/notes", AddNoteAsync).RequireRateLimiting("api-write");
        staff.MapPost("/people/{username}/clear", ClearAsync).RequireRateLimiting("api-write");
        staff.MapPut("/people/{username}/role", ChangeRoleAsync).RequireRole(UserRole.Owner).RequireRateLimiting("auth-strict");
        staff.MapDelete("/bans/{id:guid}", LiftBanAsync).RequireRole(UserRole.Owner).RequireRateLimiting("api-write");
    }

    private sealed record Context(StaffActor Actor, User Target, DateTimeOffset Now);

    private static async Task<Context?> LoadAsync(
        AppDbContext db, ClaimsPrincipal principal, string username, TimeProvider timeProvider, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = await StaffAccess.ActorAsync(db, principal, now, ct);
        var handle = User.NormalizeUsername(username);
        var target = await db.Users.FirstOrDefaultAsync(u => u.NormalizedUsername == handle, ct);
        return actor is null || target is null ? null : new Context(actor, target, now);
    }

    private static bool PasswordMatches(IPasswordHasher<User> hasher, Context context, string? password) =>
        !string.IsNullOrEmpty(password)
        && hasher.VerifyHashedPassword(context.Target, context.Actor.PasswordHash, password) != PasswordVerificationResult.Failed;

    private static void Log(AppDbContext db, Context context, string action) =>
        db.ModerationLog.Add(ModerationLogEntry.Create(context.Actor.Username, action, context.Now));

    private static Task<Results<NoContent, NotFound, ForbidHttpResult, BadRequest<string>>> SanctionAsync(
        string username,
        ApplySanctionRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        Enum.TryParse<SanctionKind>(request.Kind, out var kind) && kind is SanctionKind.Warning or SanctionKind.Silence or SanctionKind.Block
            ? ApplyAsync(kind, username, request, principal, db, hasher, media, timeProvider, ct)
            : Task.FromResult<Results<NoContent, NotFound, ForbidHttpResult, BadRequest<string>>>(
                TypedResults.BadRequest("Punição desconhecida."));

    private static Task<Results<NoContent, NotFound, ForbidHttpResult, BadRequest<string>>> BanAsync(
        string username,
        ApplySanctionRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct) =>
        ApplyAsync(SanctionKind.Ban, username, request, principal, db, hasher, media, timeProvider, ct);

    private static async Task<Results<NoContent, NotFound, ForbidHttpResult, BadRequest<string>>> ApplyAsync(
        SanctionKind kind,
        string username,
        ApplySanctionRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var context = await LoadAsync(db, principal, username, timeProvider, ct);
        if (context is null) return TypedResults.NotFound();
        var (actor, target, now) = context;
        if (!StaffRules.CanApply(actor.Role, target.Role, kind)) return TypedResults.Forbid();

        var current = await Restrictions.CurrentAsync(db, target.Id, now, ct);
        // O silêncio automático é provisório: a equipe pode trocar pelo prazo que decidir.
        var replacesAutomatic = kind == SanctionKind.Silence && current is { Kind: SanctionKind.Silence, IsAutomatic: true };
        if (!replacesAutomatic && !StaffRules.Aggravates(kind, current?.Kind))
        {
            return TypedResults.BadRequest("Essa pessoa já tem uma punição igual ou mais pesada.");
        }

        if (kind == SanctionKind.Silence && !StaffRules.SilenceDays.Contains(request.Days ?? 0))
        {
            return TypedResults.BadRequest("Silêncio vale por 1, 7 ou 30 dias.");
        }

        if (kind == SanctionKind.Ban)
        {
            if (!PasswordMatches(hasher, context, request.Password)) return TypedResults.BadRequest(WrongPassword);
            if (User.NormalizeUsername(request.ConfirmUsername ?? string.Empty) != target.NormalizedUsername)
            {
                return TypedResults.BadRequest("Digite o username para confirmar o banimento.");
            }
        }

        Sanction sanction;
        try
        {
            sanction = Sanction.Create(
                target.Id, Restrictions.EmailHash(target.NormalizedEmail), target.Username,
                kind, request.Reason, actor.Username, now, request.Days);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        // A mais pesada substitui as que estavam valendo.
        if (kind != SanctionKind.Warning)
        {
            var lighter = await Restrictions.Active(db, now).Where(s => s.UserId == target.Id).ToListAsync(ct);
            lighter.ForEach(s => s.Lift(actor.Username, now));
        }

        db.Sanctions.Add(sanction);
        Log(db, context, $"{Verbs[kind]} @{target.Username}");

        if (kind >= SanctionKind.Block)
        {
            var sessions = await db.RefreshTokens.Where(t => t.UserId == target.Id && t.RevokedAt == null).ToListAsync(ct);
            sessions.ForEach(t => t.Revoke(now));
        }

        if (kind == SanctionKind.Ban)
        {
            var devices = await db.KnownDevices.AsNoTracking()
                .Where(d => d.UserId == target.Id)
                .Select(d => d.DeviceHashSha256)
                .ToListAsync(ct);
            db.SignupBlocks.AddRange(devices.Select(hash => SignupBlock.Create(sanction.Id, SignupBlockKind.Device, hash)));
            if (target.LastIpHash is { } ip)
            {
                db.SignupBlocks.Add(SignupBlock.Create(sanction.Id, SignupBlockKind.Ip, ip, now + IpBlock));
            }
        }

        if (kind == SanctionKind.Warning)
        {
            db.Notifications.Add(Notification.Create(
                target.Id, actor.Id, NotificationType.Warning, sanction.Id, now, $"Você recebeu uma advertência: {sanction.Reason}"));
        }
        else if (kind != SanctionKind.Ban)
        {
            var verb = kind == SanctionKind.Silence ? "silenciou" : "bloqueou";
            await StaffNotices.ToOwnerAsync(
                db, actor.Id, NotificationType.SanctionByStaff, $"{verb} @{target.Username}.", now, ct);
        }

        await db.SaveChangesAsync(ct);
        if (kind == SanctionKind.Ban)
        {
            await AccountEraser.EraseAsync(db, media, target, ct);
        }

        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound, ForbidHttpResult>> LiftAsync(
        string username, ClaimsPrincipal principal, AppDbContext db, TimeProvider timeProvider, CancellationToken ct)
    {
        var context = await LoadAsync(db, principal, username, timeProvider, ct);
        if (context is null) return TypedResults.NotFound();
        var (actor, target, now) = context;

        var active = await Restrictions.Active(db, now).Where(s => s.UserId == target.Id).ToListAsync(ct);
        if (active.Count == 0) return TypedResults.NotFound();
        if (!StaffRules.CanApply(actor.Role, target.Role, active.Max(s => s.Kind))) return TypedResults.Forbid();

        active.ForEach(s => s.Lift(actor.Username, now));
        Log(db, context, $"tirou a punição de @{target.Username}");
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound>> LiftBanAsync(
        Guid id, ClaimsPrincipal principal, AppDbContext db, TimeProvider timeProvider, CancellationToken ct)
    {
        var now = timeProvider.GetUtcNow();
        var actor = await StaffAccess.ActorAsync(db, principal, now, ct);
        var ban = await db.Sanctions.FirstOrDefaultAsync(
            s => s.Id == id && s.Kind == SanctionKind.Ban && s.LiftedAtUtc == null, ct);
        if (actor is null || ban is null) return TypedResults.NotFound();

        ban.Lift(actor.Username, now);
        db.SignupBlocks.RemoveRange(await db.SignupBlocks.Where(b => b.SanctionId == id).ToListAsync(ct));
        db.ModerationLog.Add(ModerationLogEntry.Create(actor.Username, $"liberou @{ban.Username}", now));
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound, ForbidHttpResult, BadRequest<string>>> AddNoteAsync(
        string username,
        AddStaffNoteRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var context = await LoadAsync(db, principal, username, timeProvider, ct);
        if (context is null) return TypedResults.NotFound();
        if (context.Actor.Role <= context.Target.Role) return TypedResults.Forbid();

        try
        {
            db.StaffNotes.Add(StaffNote.Create(context.Target.Id, context.Actor.Username, request.Text, context.Now));
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        Log(db, context, $"anotou sobre @{context.Target.Username}");
        await StaffNotices.ToOwnerAsync(
            db, context.Actor.Id, NotificationType.StaffNoteAdded,
            $"anotou uma observação sobre @{context.Target.Username}.", context.Now, ct);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound, ForbidHttpResult>> ClearAsync(
        string username,
        ClearProfileContentRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        MediaStore media,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        var context = await LoadAsync(db, principal, username, timeProvider, ct);
        if (context is null) return TypedResults.NotFound();
        if (context.Actor.Role <= context.Target.Role) return TypedResults.Forbid();

        context.Target.ClearByStaff(request.Bio, request.Avatar, request.DisplayName);
        Log(db, context, $"removeu conteúdo do perfil de @{context.Target.Username}");
        await db.SaveChangesAsync(ct);
        if (request.Avatar) media.DeleteAvatar(context.Target.Id);
        return TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, NotFound, ForbidHttpResult, BadRequest<string>>> ChangeRoleAsync(
        string username,
        ChangeRoleRequest request,
        ClaimsPrincipal principal,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        TimeProvider timeProvider,
        CancellationToken ct)
    {
        if (!Enum.TryParse<UserRole>(request.Role, out var role) || !Enum.IsDefined(role))
        {
            return TypedResults.BadRequest("Cargo desconhecido.");
        }

        var context = await LoadAsync(db, principal, username, timeProvider, ct);
        if (context is null) return TypedResults.NotFound();
        if (!PasswordMatches(hasher, context, request.Password)) return TypedResults.BadRequest(WrongPassword);

        try
        {
            context.Target.ChangeRole(role);
        }
        catch (DomainException ex)
        {
            return TypedResults.BadRequest(ex.Message);
        }

        Log(db, context, $"mudou o cargo de @{context.Target.Username} para {RoleNames[role]}");
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
