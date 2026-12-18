using System.Net;
using System.Net.Sockets;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Api.Features.Community;
using Api.Features.Games;
using Api.Features.Profile;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Application.Abstractions;
using Application.Analytics;
using Application.Contracts;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Infrastructure.Data;
using Infrastructure.Email;
using Infrastructure.ExternalApis;
using Infrastructure.ExternalApis.Durations;
using Infrastructure.ExternalApis.Igdb;
using Infrastructure.Persistence.Seed;
using Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddMemoryCache();
builder.Services.AddValidation();
if (builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddOpenApi();
}

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
                       ?? Environment.GetEnvironmentVariable("SPEAROW_CONNECTION_STRING");
if (string.IsNullOrWhiteSpace(connectionString))
{
    if (builder.Environment.IsProduction())
    {
        throw new InvalidOperationException(
            "ConnectionStrings:DefaultConnection (ou SPEAROW_CONNECTION_STRING) é obrigatória em produção.");
    }

    connectionString = "Data Source=spearow.db";
}

builder.Services.AddDbContext<AppDbContext>(opt => opt
    .UseSqlite(connectionString)
    .AddInterceptors(SqlitePragmaConnectionInterceptor.Instance));

var twitchClientId = new[]
{
    builder.Configuration["Twitch:ClientId"],
    builder.Configuration["IGDB_CLIENT_ID"],
    Environment.GetEnvironmentVariable("IGDB_CLIENT_ID")
}.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

var twitchClientSecret = new[]
{
    builder.Configuration["Twitch:ClientSecret"],
    builder.Configuration["IGDB_CLIENT_SECRET"],
    Environment.GetEnvironmentVariable("IGDB_CLIENT_SECRET")
}.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

builder.Services.Configure<IgdbOptions>(options =>
{
    builder.Configuration.GetSection(IgdbOptions.SectionName).Bind(options);
    if (string.IsNullOrWhiteSpace(options.ClientId) && !string.IsNullOrWhiteSpace(twitchClientId))
    {
        options.ClientId = twitchClientId;
    }

    if (string.IsNullOrWhiteSpace(options.ClientSecret) && !string.IsNullOrWhiteSpace(twitchClientSecret))
    {
        options.ClientSecret = twitchClientSecret;
    }
});

builder.Services.AddHttpClient<IgdbCatalogService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
}).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
{
    PooledConnectionLifetime = TimeSpan.FromMinutes(5),
    AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Brotli,
    ConnectCallback = async (context, cancellationToken) =>
    {
        var addresses = await Dns.GetHostAddressesAsync(
            context.DnsEndPoint.Host,
            AddressFamily.InterNetwork,
            cancellationToken);
        var socket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp)
        {
            NoDelay = true
        };
        try
        {
            await socket.ConnectAsync(addresses, context.DnsEndPoint.Port, cancellationToken);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch
        {
            socket.Dispose();
            throw;
        }
    }
});

var hasTwitchCredentials =
    !string.IsNullOrWhiteSpace(twitchClientId) &&
    !string.IsNullOrWhiteSpace(twitchClientSecret);

if (hasTwitchCredentials)
{
    builder.Services.AddTransient<IGameCatalogProvider>(sp => sp.GetRequiredService<IgdbCatalogService>());
}
else if (builder.Environment.IsProduction())
{
    throw new InvalidOperationException(
        "Credenciais Twitch:ClientId e Twitch:ClientSecret (ou IGDB_CLIENT_ID / IGDB_CLIENT_SECRET) são obrigatórias em produção.");
}
else
{
    builder.Services.AddSingleton<IGameCatalogProvider, StubGameCatalogProvider>();
}
builder.Services.Configure<CatalogSeedOptions>(
    builder.Configuration.GetSection(CatalogSeedOptions.SectionName));
builder.Services.AddScoped<DurationCatalogSeedImporter>();
builder.Services.AddScoped<SeedDurationProvider>();
builder.Services.AddHttpClient<IgdbTimeToBeatProvider>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
}).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
{
    PooledConnectionLifetime = TimeSpan.FromMinutes(5),
    AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Brotli
});
builder.Services.AddScoped<CompositeGameDurationProvider>();
builder.Services.AddScoped<IGameDurationProvider>(sp => sp.GetRequiredService<CompositeGameDurationProvider>());

builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<AuthTokenService>();

if (builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddScoped<IEmailSender, ConsoleEmailSender>();
}
else
{
    var resendApiKey = builder.Configuration["Resend:ApiKey"]
                       ?? Environment.GetEnvironmentVariable("RESEND_API_KEY");
    if (builder.Environment.IsProduction() && string.IsNullOrWhiteSpace(resendApiKey))
    {
        throw new InvalidOperationException(
            "Resend:ApiKey (ou variável de ambiente RESEND_API_KEY) é obrigatória em produção.");
    }

    builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>();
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

var rawAllowedOrigins = builder.Configuration["Cors:AllowedOrigins"]
                        ?? Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS");
if (string.IsNullOrWhiteSpace(rawAllowedOrigins))
{
    if (builder.Environment.IsProduction())
    {
        throw new InvalidOperationException(
            "Cors:AllowedOrigins (ou CORS_ALLOWED_ORIGINS) é obrigatória em produção.");
    }

    rawAllowedOrigins = "http://localhost:5173";
}

var allowedOrigins = rawAllowedOrigins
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

if (!hasTwitchCredentials)
{
    app.Logger.LogWarning(
        "Credenciais Twitch:ClientId ou Twitch:ClientSecret não configuradas. Usando StubGameCatalogProvider como fallback.");
}

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.IsSqlite())
    {
        await db.Database.MigrateAsync();
        await db.InitializeSqlitePragmasAsync();
    }

    if (!app.Environment.IsEnvironment("Testing") ||
        !string.IsNullOrWhiteSpace(builder.Configuration["CatalogSeed:CsvPath"]))
    {
        var seedImporter = scope.ServiceProvider.GetRequiredService<DurationCatalogSeedImporter>();
        await seedImporter.ImportAsync(app.Environment.ContentRootPath);
    }

    if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing"))
    {
        await DatabaseSeeder.SeedAsync(db);
    }

    if (app.Environment.IsDevelopment())
    {
        var devSeedEmail = Environment.GetEnvironmentVariable("SPEAROW_DEV_SEED_EMAIL");
        var devSeedPassword = Environment.GetEnvironmentVariable("SPEAROW_DEV_SEED_PASSWORD");
        if (!string.IsNullOrWhiteSpace(devSeedPassword))
        {
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
            await DatabaseSeeder.EnsureDevSeedPasswordAsync(
                db,
                user => hasher.HashPassword(user, devSeedPassword),
                devSeedEmail);
        }
    }
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing"))
{
    app.MapOpenApi();
}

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

    if (await db.Users.AnyAsync(u => u.NormalizedEmail == normalizedEmail || u.NormalizedUsername == normalizedUsername, ct))
    {
        return TypedResults.Conflict("E-mail ou username já cadastrado.");
    }

    try
    {
        var user = User.Create(request.DisplayName, request.Username, request.Email, timeProvider.GetUtcNow());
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

    var now = timeProvider.GetUtcNow();
    user.RecordLastLogin(now);
    var rawRefresh = AuthTokenService.GenerateRandomTokenBase64Url(64);
    var refreshEntity = RefreshToken.Create(
        user.Id,
        Guid.CreateVersion7(),
        AuthTokenService.ComputeSha256Hex(rawRefresh),
        now.AddDays(14));

    db.RefreshTokens.Add(refreshEntity);
    await db.SaveChangesAsync(ct);

    SetRefreshCookie(httpResponse, rawRefresh, now.AddDays(14), !app.Environment.IsDevelopment());

    var jwt = tokenService.IssueJwtAccessToken(user);
    return TypedResults.Ok(new AuthTokenResponse(
        jwt,
        user.Id,
        user.DisplayName,
        user.Username,
        user.AvatarColor.ToString().ToLowerInvariant(),
        user.AvatarUrl));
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
    user.RecordLastLogin(now);
    var nextRawRefresh = AuthTokenService.GenerateRandomTokenBase64Url(64);
    var nextRefresh = RefreshToken.Create(
        user.Id,
        existing.FamilyId,
        AuthTokenService.ComputeSha256Hex(nextRawRefresh),
        now.AddDays(14));

    db.RefreshTokens.Add(nextRefresh);
    await db.SaveChangesAsync(ct);

    SetRefreshCookie(httpResponse, nextRawRefresh, now.AddDays(14), !app.Environment.IsDevelopment());

    var jwt = tokenService.IssueJwtAccessToken(user);
    return TypedResults.Ok(new AuthTokenResponse(
        jwt,
        user.Id,
        user.DisplayName,
        user.Username,
        user.AvatarColor.ToString().ToLowerInvariant(),
        user.AvatarUrl));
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
        Secure = !app.Environment.IsDevelopment(),
        SameSite = SameSiteMode.Strict
    });

    return TypedResults.NoContent();
});

SearchGames.MapEndpoint(app.MapGroup("/api"));
DiscoverGames.MapEndpoint(app.MapGroup("/api"));
GetCommunityStats.MapEndpoint(app.MapGroup("/api"));

var api = app.MapGroup("/api")
    .RequireAuthorization("ApiScope");

api.MapGet("/catalog", async (AppDbContext db, TimeProvider timeProvider, CancellationToken ct) =>
{
    var now = timeProvider.GetUtcNow();
    var games = await db.Games.AsNoTracking().OrderBy(g => g.Title).ToListAsync(ct);
    var dtos = games.Select(g => new Application.DTOs.CatalogGameDto(
        g.Id,
        g.IgdbId,
        g.Title,
        g.CoverUrl,
        g.ReleaseYear,
        g.Genres,
        g.OfficialPlatforms,
        g.GetAvailableShelfPlatforms(),
        g.MainStoryMinutes,
        g.ExplorerMinutes,
        g.CompletionistMinutes,
        g.DurationSource,
        g.FirstReleaseDate,
        g.IsUnreleased(now))).ToList();
    return TypedResults.Ok(dtos);
}).RequireRateLimiting("api-read");

GetMyShelf.MapEndpoint(api);
AddGameToShelf.MapEndpoint(api);
UpdateShelfStatus.MapEndpoint(api);
RegisterReplay.MapEndpoint(api);
UpdateCampaignRun.MapEndpoint(api);
DeleteCampaignRun.MapEndpoint(api);
BulkManageShelf.MapEndpoint(api);
GetGameDetails.MapEndpoint(api);
GetCatalogFranchises.MapEndpoint(app.MapGroup("/api"), api, app.Environment.IsDevelopment());
UpdateGameDurations.MapEndpoint(api);
Api.Features.Profile.DeleteAccount.MapEndpoint(api);
LogSession.MapEndpoint(api);
GetGameSessions.MapEndpoint(api);
UpdateSession.MapEndpoint(api);
DeleteSession.MapEndpoint(api);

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

api.MapGet("/analytics", async (
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var catalog = await db.Games.AsNoTracking().ToListAsync(ct);
    var catalogById = catalog.ToDictionary(g => g.Id);

    var userGamesRaw = await db.UserGames
        .AsNoTracking()
        .Where(ug => ug.UserId == userId)
        .ToListAsync(ct);

    var sessions = await db.GameSessions
        .AsNoTracking()
        .Where(s => s.UserId == userId)
        .ToListAsync(ct);

    if (userGamesRaw.Count > 0 || sessions.Count > 0)
    {
        var userGames = userGamesRaw
            .Where(ug => catalogById.ContainsKey(ug.GameId))
            .Select(ug => (ug, catalogById[ug.GameId]))
            .ToList();

        return TypedResults.Ok(
            AnalyticsCalculator.ComputeFromUserGames(userGames, sessions, catalog, timeProvider));
    }

    var legacyShelf = await db.UserGameEntries
        .AsNoTracking()
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId == userId)
        .ToListAsync(ct);

    return TypedResults.Ok(AnalyticsCalculator.Compute(legacyShelf, catalog, timeProvider));
}).RequireRateLimiting("api-read");

ProfileEndpoints.MapEndpoints(api);

api.MapGet("/friends", async (
    ClaimsPrincipal user,
    AppDbContext db,
    TimeProvider timeProvider,
    CancellationToken ct) =>
{
    var userId = GetUserId(user);
    var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);

    var friendIds = (await db.Friendships
        .Where(f => f.RequesterId == userId)
        .Select(f => f.AddresseeId)
        .ToListAsync(ct)).ToHashSet();

    var otherUsers = await db.Users
        .AsNoTracking()
        .Where(u => u.Id != userId && (u.IsPublicProfile || friendIds.Contains(u.Id)))
        .OrderBy(u => u.DisplayName)
        .Take(100)
        .ToListAsync(ct);
    var otherUserIds = otherUsers.Select(u => u.Id).ToList();

    var otherUserGames = await db.UserGames
        .AsNoTracking()
        .Where(ug => otherUserIds.Contains(ug.UserId))
        .Join(
            db.Games.AsNoTracking(),
            ug => ug.GameId,
            g => g.Id,
            (ug, g) => new { ug.UserId, ug.GameId, ug.Status, ug.UpdatedAt, Game = g })
        .ToListAsync(ct);

    var otherSessions = await db.GameSessions
        .AsNoTracking()
        .Where(s => otherUserIds.Contains(s.UserId))
        .Join(
            db.Games.AsNoTracking(),
            s => s.GameId,
            g => g.Id,
            (s, g) => new { s.UserId, s.GameId, s.DurationMinutes, s.CheckpointNote, s.PlayedAt, Game = g })
        .ToListAsync(ct);

    var otherEntries = await db.UserGameEntries
        .AsNoTracking()
        .Include(e => e.Game)
        .Include(e => e.Logs)
        .Where(e => e.UserId != userId)
        .ToListAsync(ct);

    var result = otherUsers.Select(u =>
    {
        var userSessions = otherSessions
            .Where(s => s.UserId == u.Id)
            .OrderByDescending(s => s.PlayedAt)
            .ToList();
        var userGames = otherUserGames.Where(ug => ug.UserId == u.Id).ToList();
        var userEntries = otherEntries.Where(e => e.UserId == u.Id).ToList();

        var latestSession = userSessions.FirstOrDefault();
        var activeOrPlayedUserGame = userGames
            .Where(ug => ug.Status is GameStatus.Playing or GameStatus.Completed or GameStatus.Paused)
            .OrderByDescending(ug => ug.Status == GameStatus.Playing)
            .ThenByDescending(ug => ug.UpdatedAt)
            .FirstOrDefault();
        var activeOrPlayedEntry = userEntries
            .Where(e => e.Status is ShelfStatus.JogandoAgora or ShelfStatus.Finalizados or ShelfStatus.Pausados)
            .OrderByDescending(e => e.Status == ShelfStatus.JogandoAgora)
            .FirstOrDefault();

        if (latestSession is not null || activeOrPlayedUserGame is not null || activeOrPlayedEntry is not null)
        {
            var gameTitle = latestSession?.Game.Title
                ?? activeOrPlayedUserGame?.Game.Title
                ?? activeOrPlayedEntry?.Game?.Title
                ?? string.Empty;
            var gameGenre = latestSession?.Game.Genres.FirstOrDefault()
                ?? activeOrPlayedUserGame?.Game.Genres.FirstOrDefault()
                ?? activeOrPlayedEntry?.Game?.Genres.FirstOrDefault();

            var todayMinutes = userSessions
                .Where(s => DateOnly.FromDateTime(s.PlayedAt.UtcDateTime) == today)
                .Sum(s => s.DurationMinutes);
            if (todayMinutes == 0)
            {
                todayMinutes = userEntries
                    .SelectMany(e => e.Logs)
                    .Where(l => l.SessionDate == today && l.MinutesPlayed is > 0)
                    .Sum(l => l.MinutesPlayed ?? 0);
            }

            var lastNote = latestSession?.CheckpointNote
                ?? activeOrPlayedEntry?.Logs
                    .OrderByDescending(l => l.SessionDate)
                    .ThenByDescending(l => l.Id)
                    .Select(l => l.Note)
                    .FirstOrDefault(n => !string.IsNullOrWhiteSpace(n));

            var activityText = !string.IsNullOrWhiteSpace(lastNote)
                ? lastNote!
                : "Último jogado";

            if (todayMinutes > 0)
            {
                activityText = $"{Math.Round(todayMinutes / 60.0, 1).ToString().Replace('.', ',')} h hoje • {activityText}";
            }

            return new FriendActivityDto(
                u.Id,
                u.DisplayName,
                u.Username,
                u.AvatarColor.ToString().ToLowerInvariant(),
                friendIds.Contains(u.Id),
                gameTitle,
                gameGenre,
                activeOrPlayedEntry?.PercentageReached,
                todayMinutes,
                activityText);
        }

        var wantToPlayGame = userGames
            .Where(ug => ug.Status == GameStatus.WantToPlay)
            .OrderByDescending(ug => ug.UpdatedAt)
            .Select(ug => ug.Game)
            .FirstOrDefault()
            ?? userEntries
                .Where(e => e.Status == ShelfStatus.QueroJogar)
                .Select(e => e.Game)
                .FirstOrDefault();

        if (wantToPlayGame is not null)
        {
            return new FriendActivityDto(
                u.Id,
                u.DisplayName,
                u.Username,
                u.AvatarColor.ToString().ToLowerInvariant(),
                friendIds.Contains(u.Id),
                $"Quer jogar: {wantToPlayGame.Title}",
                wantToPlayGame.Genres.FirstOrDefault(),
                null,
                0,
                "Quer jogar");
        }

        var platform = !string.IsNullOrWhiteSpace(u.FavoritePlatform)
            ? u.FavoritePlatform.Trim()
            : u.OwnedPlatforms.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p))?.Trim();

        return new FriendActivityDto(
            u.Id,
            u.DisplayName,
            u.Username,
            u.AvatarColor.ToString().ToLowerInvariant(),
            friendIds.Contains(u.Id),
            !string.IsNullOrWhiteSpace(platform) ? $"Plataforma: {platform}" : "Sem atividade recente",
            null,
            null,
            0,
            !string.IsNullOrWhiteSpace(platform) ? "Plataforma" : string.Empty);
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

    var exists = await db.Friendships.AnyAsync(f => f.RequesterId == userId && f.AddresseeId == friendId, ct);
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
        .FirstOrDefaultAsync(f => f.RequesterId == userId && f.AddresseeId == friendId, ct);
    if (friendship is not null)
    {
        db.Friendships.Remove(friendship);
        await db.SaveChangesAsync(ct);
    }
    return TypedResults.NoContent();
}).RequireRateLimiting("api-write");

app.Run();

static void SetRefreshCookie(HttpResponse response, string rawRefresh, DateTimeOffset expiresAt, bool secure)
{
    response.Cookies.Append("spearow_refresh", rawRefresh, new CookieOptions
    {
        HttpOnly = true,
        Secure = secure,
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
    var lastCheckpointNote = string.IsNullOrWhiteSpace(e.LastCheckpointNote) ? lastNote : e.LastCheckpointNote;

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
            l.SessionDate)).ToList(),
        lastCheckpointNote);
}

public partial class Program;
