using Api.Features.Account;
using Api.Features.Staff;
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
    private static string? _dummyHash;

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var secureCookies = !app.Environment.IsDevelopment();

        var auth = app.MapGroup("/api/auth")
            .RequireRateLimiting("auth-strict");

        PasswordReset.MapEndpoint(auth);

        auth.MapPost("/register", async Task<Results<Created, BadRequest<string>, Conflict<string>>> (
            RegisterRequest request,
            HttpRequest httpRequest,
            AppDbContext db,
            IPasswordHasher<User> hasher,
            AuthTokenService tokenService,
            IEmailSender emailSender,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var normalizedUsername = User.NormalizeUsername(request.Username);

            if (await SignupGuard.IsRefusedAsync(db, httpRequest.HttpContext, tokenService, normalizedEmail, timeProvider.GetUtcNow(), ct))
            {
                return TypedResults.BadRequest("Não foi possível criar a conta.");
            }

            // Username é público; já o e-mail não pode ser confirmado por quem não é o dono.
            if (await db.Users.AnyAsync(u => u.NormalizedUsername == normalizedUsername, ct))
            {
                return TypedResults.Conflict("Este username já está em uso.");
            }

            if (await GameTitleUsernames.IsGameTitleAsync(db, normalizedUsername, ct))
            {
                return TypedResults.BadRequest(GameTitleUsernames.Message);
            }

            try
            {
                var now = timeProvider.GetUtcNow().ToUniversalTime();
                var user = User.Create(request.DisplayName, request.Username, request.Email, now);
                user.SetPasswordHash(hasher.HashPassword(user, request.Password));

                if (await db.Users.AnyAsync(u => u.NormalizedEmail == normalizedEmail, ct))
                {
                    await emailSender.SendAsync(
                        user.Email,
                        "Você já tem uma conta no Spearow",
                        "Alguém tentou criar uma conta com este e-mail. Se foi você, entre normalmente " +
                        "ou use \"Esqueci minha senha\". Se não foi, ignore este aviso.",
                        ct);
                    return TypedResults.Created();
                }

                var rawToken = AuthTokenService.GenerateRandomTokenBase64Url(32);
                var verification = EmailVerificationToken.Create(
                    user.Id,
                    AuthTokenService.ComputeSha256Hex(rawToken),
                    now.Add(EmailVerificationLifetime));

                db.Users.Add(user);
                db.EmailVerificationTokens.Add(verification);

                // Quem apagou a conta para fugir de uma punição volta com ela.
                var emailHash = Restrictions.EmailHash(normalizedEmail);
                var carried = await db.Sanctions.Where(s => s.UserId == null && s.EmailHash == emailHash).ToListAsync(ct);
                carried.ForEach(s => s.Attach(user.Id));

                await db.SaveChangesAsync(ct);

                try
                {
                    await emailSender.SendEmailConfirmationAsync(user.Email, rawToken, ct);
                }
                catch
                {
                    // Sem reenvio disponível: desfaz o cadastro para o e-mail não ficar preso.
                    carried.ForEach(s => s.Detach(emailHash));
                    db.EmailVerificationTokens.Remove(verification);
                    db.Users.Remove(user);
                    await db.SaveChangesAsync(CancellationToken.None);
                    throw;
                }

                if (httpRequest.HttpContext.Connection.RemoteIpAddress is { } ip)
                {
                    await AbuseWatch.SignupAsync(db, user.Id, tokenService.ComputeIpHash(ip.ToString()), now, ct);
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
            IBackgroundEmail emails,
            LoginThrottle throttle,
            TwoFactorService twoFactor,
            TimeProvider timeProvider,
            CancellationToken ct) =>
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            if (!throttle.TryAcquire(normalizedEmail))
            {
                return TypedResults.StatusCode(StatusCodes.Status429TooManyRequests);
            }

            var user = await db.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == normalizedEmail, ct);
            if (user is null || string.IsNullOrWhiteSpace(user.PasswordHash))
            {
                // Mesmo custo de uma conta existente, para o tempo de resposta não revelar o cadastro.
                _dummyHash ??= hasher.HashPassword(null!, Guid.NewGuid().ToString());
                hasher.VerifyHashedPassword(null!, _dummyHash, request.Password);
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

            // 403 já quer dizer "confirme o e-mail"; bloqueio usa 423.
            if (await Restrictions.IsBlockedAsync(db, user.Id, timeProvider.GetUtcNow(), ct))
            {
                return TypedResults.StatusCode(StatusCodes.Status423Locked);
            }

            // 428: a senha está certa e falta o código. 422: o código não serve.
            var secondFactor = await db.UserTwoFactors
                .FirstOrDefaultAsync(t => t.UserId == user.Id && t.EnabledAtUtc != null, ct);
            if (secondFactor is not null)
            {
                if (string.IsNullOrWhiteSpace(request.TwoFactorCode))
                {
                    return TypedResults.StatusCode(StatusCodes.Status428PreconditionRequired);
                }

                if (!twoFactor.TryRedeem(secondFactor, request.TwoFactorCode))
                {
                    return TypedResults.StatusCode(StatusCodes.Status422UnprocessableEntity);
                }
            }

            if (httpResponse.HttpContext.Connection.RemoteIpAddress is { } ip)
            {
                user.RecordIp(tokenService.ComputeIpHash(ip.ToString()));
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
                emails,
                timeProvider.GetUtcNow(),
                secureCookies,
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

            if (await Restrictions.IsBlockedAsync(db, user.Id, now, ct))
            {
                await RevokeTokenFamilyAsync(db, existing.FamilyId, now, ct);
                return TypedResults.Unauthorized();
            }

            existing.MarkRotated();

            try
            {
                return TypedResults.Ok(await IssueSessionAsync(
                    user,
                    existing.FamilyId,
                    now,
                    db,
                    tokenService,
                    httpResponse,
                    secureCookies,
                    ct));
            }
            catch (DbUpdateConcurrencyException)
            {
                // Outra requisição girou este token primeiro: é reuso, e nada daqui foi gravado.
                db.ChangeTracker.Clear();
                await RevokeTokenFamilyAsync(db, existing.FamilyId, now, ct);
                return TypedResults.Unauthorized();
            }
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

        var jwt = tokenService.IssueJwtAccessToken(user, familyId);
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
        await db.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.RevokedAt, now), ct);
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