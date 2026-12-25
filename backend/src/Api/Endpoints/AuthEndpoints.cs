using Api.Features.Account;
using Application.Abstractions;
using Application.DTOs;
using Domain.Entities;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.Email;
using Infrastructure.Security;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Endpoints;

public static class AuthEndpoints
{
    internal const string RefreshCookieName = "spearow_refresh";
    private static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(14);
    private static readonly TimeSpan EmailVerificationLifetime = TimeSpan.FromHours(24);

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var secureCookies = !app.Environment.IsDevelopment();

        var auth = app.MapGroup("/api/auth")
            .RequireRateLimiting("auth-strict");

        PasswordReset.MapEndpoint(auth);

        auth.MapPost("/register", async Task<Results<Created, BadRequest<string>, Conflict<string>>> (
            RegisterRequest request,
            AppDbContext db,
            IPasswordHasher<User> hasher,
            IEmailSender emailSender,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var normalizedUsername = User.NormalizeUsername(request.Username);

            if (await db.Users.AnyAsync(
                u => u.NormalizedEmail == normalizedEmail || u.NormalizedUsername == normalizedUsername,
                ct))
            {
                return TypedResults.Conflict("E-mail ou username já cadastrado.");
            }

            try
            {
                var now = timeProvider.GetUtcNow().ToUniversalTime();
                var user = User.Create(request.DisplayName, request.Username, request.Email, now);
                user.SetPasswordHash(hasher.HashPassword(user, request.Password));

                var rawToken = AuthTokenService.GenerateRandomTokenBase64Url(32);
                var verification = EmailVerificationToken.Create(
                    user.Id,
                    AuthTokenService.ComputeSha256Hex(rawToken),
                    now.Add(EmailVerificationLifetime));

                db.Users.Add(user);
                db.EmailVerificationTokens.Add(verification);
                await db.SaveChangesAsync(ct);

                try
                {
                    await emailSender.SendEmailConfirmationAsync(user.Email, rawToken, ct);
                }
                catch
                {
                    // Sem reenvio disponível: desfaz o cadastro para o e-mail não ficar preso.
                    db.EmailVerificationTokens.Remove(verification);
                    db.Users.Remove(user);
                    await db.SaveChangesAsync(CancellationToken.None);
                    throw;
                }

                return TypedResults.Created();
            }
            catch (DomainException ex)
            {
                return TypedResults.BadRequest(ex.Message);
            }
        });

        auth.MapPost("/confirm-email", async Task<Results<NoContent, BadRequest<string>>> (
            ConfirmEmailRequest request,
            AppDbContext db,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var now = timeProvider.GetUtcNow();
            var hash = AuthTokenService.ComputeSha256Hex(request.Token.Trim());
            var tokenEntity = await db.EmailVerificationTokens
                .FirstOrDefaultAsync(t => t.TokenHashSha256 == hash, ct);

            if (tokenEntity is null || tokenEntity.ConsumedAt.HasValue || tokenEntity.ExpiresAt < now)
            {
                return TypedResults.BadRequest("Token de confirmação inválido ou expirado.");
            }

            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == tokenEntity.UserId, ct);
            if (user is null)
            {
                return TypedResults.BadRequest("Usuário não encontrado.");
            }

            user.ConfirmEmail();
            tokenEntity.Consume(now);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        auth.MapPost("/login", async Task<Results<Ok<AuthTokenResponse>, UnauthorizedHttpResult, StatusCodeHttpResult>> (
            LoginRequest request,
            HttpResponse httpResponse,
            AppDbContext db,
            IPasswordHasher<User> hasher,
            AuthTokenService tokenService,
            IEmailSender emailSender,
            ILoggerFactory loggerFactory,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var user = await db.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == normalizedEmail, ct);
            if (user is null || string.IsNullOrWhiteSpace(user.PasswordHash))
            {
                return TypedResults.Unauthorized();
            }

            var verify = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
            if (verify == PasswordVerificationResult.Failed)
            {
                return TypedResults.Unauthorized();
            }

            if (!user.EmailConfirmed)
            {
                return TypedResults.StatusCode(StatusCodes.Status403Forbidden);
            }

            if (verify == PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.SetPasswordHash(hasher.HashPassword(user, request.Password));
            }

            var response = await IssueSessionAsync(
                user,
                Guid.CreateVersion7(),
                timeProvider.GetUtcNow(),
                db,
                tokenService,
                httpResponse,
                secureCookies,
                ct);

            await NewDeviceAlert.HandleLoginAsync(
                user,
                httpResponse.HttpContext,
                db,
                emailSender,
                timeProvider.GetUtcNow(),
                secureCookies,
                loggerFactory.CreateLogger(nameof(NewDeviceAlert)),
                ct);

            return TypedResults.Ok(response);
        });

        auth.MapPost("/refresh", async Task<Results<Ok<AuthTokenResponse>, UnauthorizedHttpResult>> (
            HttpRequest httpRequest,
            HttpResponse httpResponse,
            AppDbContext db,
            AuthTokenService tokenService,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            if (!httpRequest.Cookies.TryGetValue(RefreshCookieName, out var rawRefresh) ||
                string.IsNullOrWhiteSpace(rawRefresh))
            {
                return TypedResults.Unauthorized();
            }

            var now = timeProvider.GetUtcNow();
            var hash = AuthTokenService.ComputeSha256Hex(rawRefresh);
            var existing = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHashSha256 == hash, ct);
            if (existing is null)
            {
                return TypedResults.Unauthorized();
            }

            if (existing.IsRotated || existing.RevokedAt.HasValue || existing.ExpiresAt < now)
            {
                await RevokeTokenFamilyAsync(db, existing.FamilyId, now, ct);
                return TypedResults.Unauthorized();
            }

            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == existing.UserId, ct);
            if (user is null)
            {
                return TypedResults.Unauthorized();
            }

            existing.MarkRotated();

            var response = await IssueSessionAsync(
                user,
                existing.FamilyId,
                now,
                db,
                tokenService,
                httpResponse,
                secureCookies,
                ct);

            return TypedResults.Ok(response);
        });

        auth.MapPost("/logout", async (
            HttpRequest httpRequest,
            HttpResponse httpResponse,
            AppDbContext db,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            if (httpRequest.Cookies.TryGetValue(RefreshCookieName, out var rawRefresh) &&
                !string.IsNullOrWhiteSpace(rawRefresh))
            {
                var hash = AuthTokenService.ComputeSha256Hex(rawRefresh);
                var existing = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHashSha256 == hash, ct);
                if (existing is not null)
                {
                    await RevokeTokenFamilyAsync(db, existing.FamilyId, timeProvider.GetUtcNow(), ct);
                }
            }

            httpResponse.Cookies.Delete(RefreshCookieName, BuildRefreshCookieOptions(secureCookies));
            return TypedResults.NoContent();
        });
    }

    private static async Task<AuthTokenResponse> IssueSessionAsync(
        User user,
        Guid familyId,
        DateTimeOffset now,
        AppDbContext db,
        AuthTokenService tokenService,
        HttpResponse httpResponse,
        bool secureCookies,
        CancellationToken ct)
    {
        var utcNow = now.ToUniversalTime();
        user.RecordLastLogin(utcNow);

        var expiresAt = utcNow.Add(RefreshTokenLifetime);
        var rawRefresh = AuthTokenService.GenerateRandomTokenBase64Url(64);
        var refreshEntity = RefreshToken.Create(
            user.Id,
            familyId,
            AuthTokenService.ComputeSha256Hex(rawRefresh),
            expiresAt,
            httpResponse.HttpContext.Request.Headers.UserAgent.ToString(),
            utcNow);

        db.RefreshTokens.Add(refreshEntity);
        await db.SaveChangesAsync(ct);

        httpResponse.Cookies.Append(
            RefreshCookieName,
            rawRefresh,
            BuildRefreshCookieOptions(secureCookies, expiresAt));

        var jwt = tokenService.IssueJwtAccessToken(user);
        return new AuthTokenResponse(
            jwt,
            user.Id,
            user.DisplayName,
            user.Username,
            user.AvatarUrl);
    }

    private static async Task RevokeTokenFamilyAsync(
        AppDbContext db,
        Guid familyId,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var familyTokens = await db.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
            .ToListAsync(ct);

        foreach (var token in familyTokens)
        {
            token.Revoke(now);
        }

        await db.SaveChangesAsync(ct);
    }

    private static CookieOptions BuildRefreshCookieOptions(bool secure, DateTimeOffset? expiresAt = null) => new()
    {
        HttpOnly = true,
        Secure = secure,
        SameSite = SameSiteMode.Strict,
        Path = "/",
        Expires = expiresAt
    };
}