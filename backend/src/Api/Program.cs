using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Application.Analytics;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.Email;
using Infrastructure.Igdb;
using Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddValidation();
builder.Services.AddOpenApi();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
                       ?? Environment.GetEnvironmentVariable("SPEAROW_CONNECTION_STRING")
                       ?? "Data Source=spearow.db";
builder.Services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(connectionString));
builder.Services.AddHttpClient<IIgdbCatalogClient, IgdbCatalogClient>();
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<AuthTokenService>();

if (builder.Environment.IsProduction())
{
    builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>();
}
else
{
    builder.Services.AddScoped<IEmailSender, ConsoleEmailSender>();
}

var (jwtSecret, jwtIssuer, jwtAudience) = AuthTokenService.ResolveJwtSettings(builder.Configuration);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("ApiScope", policy => policy.RequireClaim("scope", "spearow.api"));

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy("auth-strict", context =>
    {
        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetTokenBucketLimiter(ip, _ =>
            new TokenBucketRateLimiterOptions
            {
                TokenLimit = 10,
                ReplenishmentPeriod = TimeSpan.FromSeconds(10),
                TokensPerPeriod = 2,
                QueueLimit = 0
            });
    });

    options.AddPolicy("api-read", context =>
    {
        var partitionKey = context.User.FindFirstValue(ClaimTypes.NameIdentifier)
                           ?? context.Connection.RemoteIpAddress?.ToString()
                           ?? "anonymous";
        return RateLimitPartition.GetSlidingWindowLimiter(partitionKey, _ =>
            new SlidingWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                SegmentsPerWindow = 4
            });
    });

    options.AddPolicy("api-write", context =>
    {
        var partitionKey = context.User.FindFirstValue(ClaimTypes.NameIdentifier)
                           ?? context.Connection.RemoteIpAddress?.ToString()
                           ?? "anonymous";
        return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ =>
            new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 2
            });
    });
});

var allowedOrigins = (builder.Configuration["Cors:AllowedOrigins"]
                      ?? Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS")
                      ?? "http://localhost:5173")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials());
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await DatabaseSeeder.SeedAsync(db);
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapOpenApi();

app.MapGet("/health", () => TypedResults.Ok(new { status = "healthy" }))
    .DisableRateLimiting();

var auth = app.MapGroup("/api/auth")
    .RequireRateLimiting("auth-strict");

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

    if (await db.Users.AnyAsync(u => u.Email == normalizedEmail || u.Username == normalizedUsername, ct))
    {
        return TypedResults.Conflict("E-mail ou username já cadastrado.");
    }

    try
    {
        var user = User.Create(request.DisplayName, request.Username, request.Email);
        user.SetPasswordHash(hasher.HashPassword(user, request.Password));

        var rawToken = AuthTokenService.GenerateRandomTokenBase64Url(32);
        var hash = AuthTokenService.ComputeSha256Hex(rawToken);
        var verification = EmailVerificationToken.Create(
            user.Id,
            hash,
            timeProvider.GetUtcNow().AddHours(24));

        db.Users.Add(user);
        db.EmailVerificationTokens.Add(verification);
        await db.SaveChangesAsync(ct);

        await emailSender.SendEmailConfirmationAsync(user.Email, rawToken, ct);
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
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var normalizedEmail = request.Email.Trim().ToLowerInvariant();
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);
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

    var now = timeProvider.GetUtcNow();
    var rawRefresh = AuthTokenService.GenerateRandomTokenBase64Url(64);
    var refreshEntity = RefreshToken.Create(
        user.Id,
        Guid.CreateVersion7(),
        AuthTokenService.ComputeSha256Hex(rawRefresh),
        now.AddDays(14));

    db.RefreshTokens.Add(refreshEntity);
    await db.SaveChangesAsync(ct);

    SetRefreshCookie(httpResponse, rawRefresh, now.AddDays(14));

    var jwt = tokenService.IssueJwtAccessToken(user);
    return TypedResults.Ok(new AuthTokenResponse(
        jwt,
        user.Id,
        user.DisplayName,
        user.Username,
        user.AvatarColor.ToString().ToLowerInvariant()));
});

auth.MapPost("/refresh", async Task<Results<Ok<AuthTokenResponse>, UnauthorizedHttpResult>> (
    HttpRequest httpRequest,
    HttpResponse httpResponse,
    AppDbContext db,
    AuthTokenService tokenService,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    if (!httpRequest.Cookies.TryGetValue("spearow_refresh", out var rawRefresh) ||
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

    // Detecção de reuso: se já foi rotacionado ou revogado, revoga toda a família
    if (existing.IsRotated || existing.RevokedAt.HasValue || existing.ExpiresAt < now)
    {
        var familyTokens = await db.RefreshTokens
            .Where(t => t.FamilyId == existing.FamilyId && t.RevokedAt == null)
            .ToListAsync(ct);
        foreach (var t in familyTokens)
        {
            t.Revoke(now);
        }
        await db.SaveChangesAsync(ct);
        return TypedResults.Unauthorized();
    }

    var user = await db.Users.FirstOrDefaultAsync(u => u.Id == existing.UserId, ct);
    if (user is null)
    {
        return TypedResults.Unauthorized();
    }

    existing.MarkRotated();
    var nextRawRefresh = AuthTokenService.GenerateRandomTokenBase64Url(64);
    var nextRefresh = RefreshToken.Create(
        user.Id,
        existing.FamilyId,
        AuthTokenService.ComputeSha256Hex(nextRawRefresh),
        now.AddDays(14));

    db.RefreshTokens.Add(nextRefresh);
    await db.SaveChangesAsync(ct);

    SetRefreshCookie(httpResponse, nextRawRefresh, now.AddDays(14));

    var jwt = tokenService.IssueJwtAccessToken(user);
    return TypedResults.Ok(new AuthTokenResponse(
        jwt,
        user.Id,
        user.DisplayName,
        user.Username,
        user.AvatarColor.ToString().ToLowerInvariant()));
});

auth.MapPost("/logout", async (
    HttpRequest httpRequest,
    HttpResponse httpResponse,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    if (httpRequest.Cookies.TryGetValue("spearow_refresh", out var rawRefresh) &&
        !string.IsNullOrWhiteSpace(rawRefresh))
    {
        var hash = AuthTokenService.ComputeSha256Hex(rawRefresh);
        var existing = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHashSha256 == hash, ct);
        if (existing is not null)
        {
            var now = timeProvider.GetUtcNow();
            var family = await db.RefreshTokens
                .Where(t => t.FamilyId == existing.FamilyId && t.RevokedAt == null)
                .ToListAsync(ct);
            foreach (var t in family) t.Revoke(now);
            await db.SaveChangesAsync(ct);
        }
    }

    httpResponse.Cookies.Delete("spearow_refresh", new CookieOptions
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict
    });

    return TypedResults.NoContent();
});

var api = app.MapGroup("/api")
    .RequireAuthorization("ApiScope");

api.MapGet("/catalog", async (AppDbContext db, CancellationToken ct) =>
{
    var games = await db.Games.OrderBy(g => g.Title).ToListAsync(ct);
    var dtos = games.Select(g => new CatalogGameDto(
        g.Id,
        g.IgdbId,
        g.Title,
        g.CoverUrl,
        g.ReleaseYear,
        g.Genres,
        g.OfficialPlatforms,
        g.GetAvailableShelfPlatforms())).ToList();
    return TypedResults.Ok(dtos);
}).RequireRateLimiting("api-read");

api.MapGet("/shelf", async (ClaimsPrincipal user, AppDbContext db, CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var entries = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId == userId)
        .ToListAsync(ct);
    return TypedResults.Ok(entries.Select(MapShelfEntry).ToList());
}).RequireRateLimiting("api-read");

api.MapPost("/shelf", async Task<Results<Created<ShelfEntryDto>, BadRequest<string>, NotFound>> (
    AddToShelfRequest request,
    ClaimsPrincipal user,
    AppDbContext db,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    if (!ShelfStatusExtensions.TryFromSlug(request.Status, out var status))
    {
        return TypedResults.BadRequest("Status inválido.");
    }

    var game = await db.Games.FirstOrDefaultAsync(g => g.Id == request.GameId, ct);
    if (game is null) return TypedResults.NotFound();

    var alreadyExists = await db.UserGameEntries
        .AnyAsync(e => e.UserId == userId && e.GameId == request.GameId, ct);
    if (alreadyExists)
    {
        return TypedResults.BadRequest("Este jogo já está na sua estante.");
    }

    try
    {
        var entry = UserGameEntry.Create(userId, game, request.Platform, status);
        db.UserGameEntries.Add(entry);
        await db.SaveChangesAsync(ct);
        var dto = MapShelfEntry(entry);
        return TypedResults.Created($"/api/shelf/{entry.Id}", dto);
    }
    catch (DomainException ex)
    {
        return TypedResults.BadRequest(ex.Message);
    }
}).RequireRateLimiting("api-write");

api.MapPost("/shelf/{entryId:guid}/sessions", async Task<Results<Ok<ShelfEntryDto>, BadRequest<string>, NotFound>> (
    Guid entryId,
    LogProgressRequest request,
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var entry = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .FirstOrDefaultAsync(e => e.Id == entryId && e.UserId == userId, ct);
    if (entry is null) return TypedResults.NotFound();

    var date = request.SessionDate ?? DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
    try
    {
        var log = entry.LogProgress(request.PercentageReached, request.MinutesPlayed, request.Note, date);
        db.GameProgressLogs.Add(log);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(MapShelfEntry(entry));
    }
    catch (DomainException ex)
    {
        return TypedResults.BadRequest(ex.Message);
    }
}).RequireRateLimiting("api-write");

api.MapPost("/shelf/{entryId:guid}/complete", async Task<Results<Ok<ShelfEntryDto>, BadRequest<string>, NotFound>> (
    Guid entryId,
    CompleteGameRequest request,
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var entry = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .FirstOrDefaultAsync(e => e.Id == entryId && e.UserId == userId, ct);
    if (entry is null) return TypedResults.NotFound();

    try
    {
        var releaseYear = entry.Game?.ReleaseYear ?? 1970;
        entry.Complete(request.CompletedMainStory, request.Completed100Percent, request.CompletionYear, releaseYear, timeProvider);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(MapShelfEntry(entry));
    }
    catch (DomainException ex)
    {
        return TypedResults.BadRequest(ex.Message);
    }
}).RequireRateLimiting("api-write");

api.MapPatch("/shelf/{entryId:guid}/status", async Task<Results<Ok<ShelfEntryDto>, BadRequest<string>, NotFound>> (
    Guid entryId,
    MoveStatusRequest request,
    ClaimsPrincipal user,
    AppDbContext db,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    if (!ShelfStatusExtensions.TryFromSlug(request.Status, out var nextStatus))
    {
        return TypedResults.BadRequest("Status inválido.");
    }

    var entry = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .FirstOrDefaultAsync(e => e.Id == entryId && e.UserId == userId, ct);
    if (entry is null) return TypedResults.NotFound();

    try
    {
        entry.MoveTo(nextStatus);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(MapShelfEntry(entry));
    }
    catch (DomainException ex)
    {
        return TypedResults.BadRequest(ex.Message);
    }
}).RequireRateLimiting("api-write");

api.MapGet("/analytics", async (
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var shelf = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId == userId)
        .ToListAsync(ct);
    var catalog = await db.Games.ToListAsync(ct);

    return TypedResults.Ok(AnalyticsCalculator.Compute(shelf, catalog, timeProvider));
}).RequireRateLimiting("api-read");

api.MapGet("/profile", async Task<Results<Ok<PlayerProfileDto>, NotFound>> (
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
    if (player is null) return TypedResults.NotFound();

    var shelf = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId == userId)
        .ToListAsync(ct);
    var analytics = AnalyticsCalculator.Compute(shelf, [], timeProvider);

    return TypedResults.Ok(new PlayerProfileDto(
        player.Id,
        player.DisplayName,
        player.Username,
        player.Email,
        player.EmailConfirmed,
        player.Bio,
        player.FavoritePlatform,
        player.AvatarColor.ToString().ToLowerInvariant(),
        player.IsPublicProfile,
        analytics.DominantGenre));
}).RequireRateLimiting("api-read");

api.MapPut("/profile", async Task<Results<Ok<PlayerProfileDto>, BadRequest<string>, NotFound>> (
    UpdateProfileRequest request,
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var player = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
    if (player is null) return TypedResults.NotFound();

    if (!Enum.TryParse<AvatarColor>(request.AvatarColor, true, out var color))
    {
        color = AvatarColor.Violet;
    }

    try
    {
        player.UpdateProfile(
            request.DisplayName,
            request.Username,
            request.Bio,
            request.FavoritePlatform,
            color,
            request.IsPublicProfile);
        await db.SaveChangesAsync(ct);
    }
    catch (DomainException ex)
    {
        return TypedResults.BadRequest(ex.Message);
    }

    var shelf = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId == userId)
        .ToListAsync(ct);
    var analytics = AnalyticsCalculator.Compute(shelf, [], timeProvider);

    return TypedResults.Ok(new PlayerProfileDto(
        player.Id,
        player.DisplayName,
        player.Username,
        player.Email,
        player.EmailConfirmed,
        player.Bio,
        player.FavoritePlatform,
        player.AvatarColor.ToString().ToLowerInvariant(),
        player.IsPublicProfile,
        analytics.DominantGenre));
}).RequireRateLimiting("api-write");

api.MapGet("/friends", async (
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);

    var friendIds = (await db.Friendships
        .Where(f => f.PlayerId == userId)
        .Select(f => f.FriendId)
        .ToListAsync(ct)).ToHashSet();

    var otherUsers = await db.Users.Where(u => u.Id != userId).ToListAsync(ct);
    var otherEntries = await db.UserGameEntries
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId != userId)
        .ToListAsync(ct);

    var result = otherUsers.Select(u =>
    {
        var userEntries = otherEntries.Where(e => e.UserId == u.Id).ToList();
        var mainEntry = userEntries.FirstOrDefault(e => e.Status == ShelfStatus.JogandoAgora)
                        ?? userEntries.LastOrDefault();

        if (mainEntry is null)
        {
            return new FriendActivityDto(
                u.Id,
                u.DisplayName,
                u.Username,
                u.AvatarColor.ToString().ToLowerInvariant(),
                friendIds.Contains(u.Id),
                "Explorando catálogo",
                null,
                null,
                0,
                "Sem sessão recente");
        }

        var todayMinutes = userEntries
            .SelectMany(e => e.Logs)
            .Where(l => l.SessionDate == today && l.MinutesPlayed is > 0)
            .Sum(l => l.MinutesPlayed ?? 0);

        var lastNote = mainEntry.Logs.OrderByDescending(l => l.SessionDate).ThenByDescending(l => l.Id)
            .Select(l => l.Note)
            .FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)) ?? "Em andamento";

        var activityText = todayMinutes > 0
            ? $"{Math.Round(todayMinutes / 60.0, 1).ToString().Replace('.', ',')} h hoje • {lastNote}"
            : lastNote;

        return new FriendActivityDto(
            u.Id,
            u.DisplayName,
            u.Username,
            u.AvatarColor.ToString().ToLowerInvariant(),
            friendIds.Contains(u.Id),
            mainEntry.Game?.Title ?? string.Empty,
            mainEntry.Game?.Genres.FirstOrDefault(),
            mainEntry.PercentageReached,
            todayMinutes,
            activityText);
    }).ToList();

    return TypedResults.Ok(result);
}).RequireRateLimiting("api-read");

api.MapPost("/friends/{friendId:guid}", async Task<Results<NoContent, BadRequest<string>, NotFound>> (
    Guid friendId,
    ClaimsPrincipal user,
    AppDbContext db,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var targetExists = await db.Users.AnyAsync(u => u.Id == friendId, ct);
    if (!targetExists) return TypedResults.NotFound();

    var exists = await db.Friendships.AnyAsync(f => f.PlayerId == userId && f.FriendId == friendId, ct);
    if (exists) return TypedResults.NoContent();

    try
    {
        db.Friendships.Add(Friendship.Create(userId, friendId));
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
    catch (DomainException ex)
    {
        return TypedResults.BadRequest(ex.Message);
    }
}).RequireRateLimiting("api-write");

api.MapDelete("/friends/{friendId:guid}", async (
    Guid friendId,
    ClaimsPrincipal user,
    AppDbContext db,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var friendship = await db.Friendships
        .FirstOrDefaultAsync(f => f.PlayerId == userId && f.FriendId == friendId, ct);
    if (friendship is not null)
    {
        db.Friendships.Remove(friendship);
        await db.SaveChangesAsync(ct);
    }
    return TypedResults.NoContent();
}).RequireRateLimiting("api-write");

app.Run();

static void SetRefreshCookie(HttpResponse response, string rawRefresh, DateTimeOffset expiresAt)
{
    response.Cookies.Append("spearow_refresh", rawRefresh, new CookieOptions
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Expires = expiresAt
    });
}

static Guid GetUserId(ClaimsPrincipal user)
{
    var raw = user.FindFirstValue(ClaimTypes.NameIdentifier);
    return Guid.TryParse(raw, out var id) ? id : throw new UnauthorizedAccessException();
}

static ShelfEntryDto MapShelfEntry(UserGameEntry e)
{
    var totalMinutes = e.Logs.Sum(l => l.MinutesPlayed ?? 0);
    var sessionCount = e.Logs.Count(l => l.MinutesPlayed is > 0);
    var orderedLogs = e.Logs
        .OrderByDescending(l => l.SessionDate)
        .ThenByDescending(l => l.Id)
        .ToList();

    var lastLog = orderedLogs.FirstOrDefault();
    var lastNote = orderedLogs.Select(l => l.Note).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n));

    CompletionRecordDto? completion = e.Status == ShelfStatus.Finalizados
        ? new CompletionRecordDto(e.CompletedMainStory, e.Completed100Percent, e.CompletionYear)
        : null;

    return new ShelfEntryDto(
        e.Id,
        e.GameId,
        e.Game?.Title ?? string.Empty,
        e.Game?.CoverUrl ?? string.Empty,
        e.Game?.ReleaseYear ?? 0,
        e.Game?.Genres ?? [],
        e.Platform,
        e.Status.ToSlug(),
        e.PercentageReached,
        totalMinutes,
        sessionCount,
        lastLog?.SessionDate,
        lastNote,
        completion,
        orderedLogs.Select(l => new ProgressLogDto(
            l.Id,
            l.PercentageReached,
            l.MinutesPlayed,
            l.Note,
            l.SessionDate)).ToList());
}

public partial class Program;
