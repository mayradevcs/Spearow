using Infrastructure.Data;

namespace Api.Endpoints;

public static class HealthEndpoints
{
    public static void MapHealthEndpoint(this WebApplication app)
    {
        app.MapGet("/health", async (AppDbContext db, CancellationToken ct) =>
                await db.Database.CanConnectAsync(ct)
                    ? Results.Ok(new { status = "healthy" })
                    : Results.StatusCode(StatusCodes.Status503ServiceUnavailable))
            .DisableRateLimiting();
    }
}
