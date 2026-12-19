namespace Api.Endpoints;

public static class HealthEndpoints
{
    public static void MapHealthEndpoint(this WebApplication app)
    {
        app.MapGet("/health", () => TypedResults.Ok(new { status = "healthy" }))
            .DisableRateLimiting();
    }
}
