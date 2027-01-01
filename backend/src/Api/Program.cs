using Api.Features.Staff;
using Api.Endpoints;
using Api.Extensions;
using Api.Features.Account;
using Api.Features.Community;
using Api.Features.Friends;
using Api.Features.Games;
using Api.Features.Media;
using Api.Features.Notifications;
using Api.Features.Profile;
using Api.Features.Sessions;
using Api.Features.Shelf;
using Application.Contracts;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);
var hasTwitchCredentials = builder.Services.AddSpearowServices(
    builder.Configuration,
    builder.Environment);
builder.Services.AddAuthAndCors(builder.Configuration, builder.Environment);
builder.Services.AddProblemDetails();
builder.Services.AddOutputCache();
builder.Services.AddSingleton(sp => new MediaStore(
    sp.GetRequiredService<IConfiguration>()["Media:RootPath"]
        ?? Path.Combine(builder.Environment.ContentRootPath, "data", "media")));
builder.Services.AddHttpClient();
builder.Services.AddHttpClient(MediaStore.DownloadClient, client =>
    {
        client.Timeout = TimeSpan.FromSeconds(20);
        client.MaxResponseContentBufferSize = MediaStore.MaxDownloadBytes;
    })
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
if (!builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddHostedService<CatalogArtMirror>();
    builder.Services.AddHostedService<DlcDiscovery>();
}

builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 1_000_000);

var app = builder.Build();

if (!hasTwitchCredentials)
{
    app.Logger.LogWarning(
        "Credenciais Twitch:ClientId ou Twitch:ClientSecret não configuradas. Usando StubGameCatalogProvider como fallback.");
}

await app.InitializeDatabaseAsync(builder.Configuration);

if (args.Contains(ResyncPlatforms.CommandName))
{
    await using var scope = app.Services.CreateAsyncScope();
    var updated = await ResyncPlatforms.RunAsync(
        scope.ServiceProvider.GetRequiredService<AppDbContext>(),
        scope.ServiceProvider.GetRequiredService<IGameCatalogProvider>(),
        CancellationToken.None);
    app.Logger.LogInformation("Plataformas atualizadas em {Count} jogos.", updated);
    return;
}

app.UseForwardedHeaders();
app.UseExceptionHandler(new ExceptionHandlerOptions
{
    StatusCodeSelector = exception => exception switch
    {
        BadHttpRequestException badRequest => badRequest.StatusCode,
        UnauthorizedAccessException => StatusCodes.Status401Unauthorized,
        DbUpdateException { InnerException: SqliteException { SqliteExtendedErrorCode: 2067 or 1555 } } =>
            StatusCodes.Status409Conflict,
        _ => StatusCodes.Status500InternalServerError
    }
});
app.Use((context, next) =>
{
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers.XFrameOptions = "DENY";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    return next(context);
});
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(app.Services.GetRequiredService<MediaStore>().RootPath),
    RequestPath = MediaStore.RequestPath,
    OnPrepareResponse = context => context.Context.Response.Headers.CacheControl = "public, max-age=604800"
});
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.UseOutputCache();

if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing"))
{
    app.MapOpenApi();
}

app.MapHealthEndpoint();
app.MapAuthEndpoints();

SearchGames.MapEndpoint(app.MapGroup("/api"));
DiscoverGames.MapEndpoint(app.MapGroup("/api"));
GetCommunityStats.MapEndpoint(app.MapGroup("/api"));
ProfileEndpoints.MapPublicEndpoints(app.MapGroup("/api"));

var api = app.MapGroup("/api")
    .RequireAuthorization("ApiScope");

api.MapCatalogEndpoint();

GetMyShelf.MapEndpoint(api);
DlcMarks.MapEndpoint(api);
AddGameToShelf.MapEndpoint(api);
UpdateShelfStatus.MapEndpoint(api);
UpdateShelfStatusBatch.MapEndpoint(api);
CompleteShelfGame.MapEndpoint(api);
RegisterReplay.MapEndpoint(api);
UpdateCampaignRun.MapEndpoint(api);
DeleteCampaignRun.MapEndpoint(api);
GetGameDetails.MapEndpoint(api);
GetGameDlcs.MapEndpoint(api);
GetUpcomingGames.MapEndpoint(api);
GetCatalogFranchises.MapEndpoint(app.MapGroup("/api"));
if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing"))
{
    UpdateGameDurations.MapEndpoint(api);
}
Api.Features.Profile.DeleteAccount.MapEndpoint(api);
ChangePassword.MapEndpoint(api);
TwoFactor.MapEndpoint(api);
ChangeEmail.MapEndpoint(api);
DeviceSessions.MapEndpoint(api);
UpdatePrivacy.MapEndpoint(api);
UpdateNotifications.MapEndpoint(api);
ChangeUsername.MapEndpoint(api);
ExportAccountData.MapEndpoint(api);
LogSession.MapEndpoint(api);
GetGameSessions.MapEndpoint(api);
UpdateSession.MapEndpoint(api);
DeleteSession.MapEndpoint(api);

api.MapAnalyticsEndpoint();
ProfileEndpoints.MapEndpoints(api);
ProfileLayout.MapEndpoints(api);
CompleteOnboarding.MapEndpoint(api);
GetFriends.MapEndpoint(api);
RemoveFriend.MapEndpoint(api);
FriendRequestEndpoints.MapEndpoints(api);
GetFriendsFeed.MapEndpoint(api);
ReactToActivity.MapEndpoint(api);
GetCommunityHighlights.MapEndpoint(api);
NotificationEndpoints.MapEndpoints(api);
PeopleEndpoints.MapEndpoints(api);
ModerationEndpoints.MapEndpoints(api);
MyWarnings.MapEndpoint(api);
WordEndpoints.MapEndpoints(api);
SuggestionEndpoints.MapEndpoints(api);
CorrectGame.MapEndpoint(api);
HighlightEndpoints.MapEndpoints(api);
CatalogRulings.MapEndpoints(api);
Api.Features.Profile.ReportPlayer.MapEndpoint(api);

app.Run();

public partial class Program;
