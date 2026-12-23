using Api.Endpoints;
using Api.Extensions;
using Api.Features.Community;
using Api.Features.Friends;
using Api.Features.Games;
using Api.Features.Notifications;
using Api.Features.Profile;
using Api.Features.Sessions;
using Api.Features.Shelf;

var builder = WebApplication.CreateBuilder(args);
var hasTwitchCredentials = builder.Services.AddSpearowServices(
    builder.Configuration,
    builder.Environment);
builder.Services.AddAuthAndCors(builder.Configuration, builder.Environment);

var app = builder.Build();

if (!hasTwitchCredentials)
{
    app.Logger.LogWarning(
        "Credenciais Twitch:ClientId ou Twitch:ClientSecret não configuradas. Usando StubGameCatalogProvider como fallback.");
}

await app.InitializeDatabaseAsync(builder.Configuration);

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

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
AddGameToShelf.MapEndpoint(api);
UpdateShelfStatus.MapEndpoint(api);
CompleteShelfGame.MapEndpoint(api);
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

api.MapAnalyticsEndpoint();
ProfileEndpoints.MapEndpoints(api);
CompleteOnboarding.MapEndpoint(api);
api.MapCommunityEndpoints();
FriendRequestEndpoints.MapEndpoints(api);
NotificationEndpoints.MapEndpoints(api);

app.Run();

public partial class Program;
