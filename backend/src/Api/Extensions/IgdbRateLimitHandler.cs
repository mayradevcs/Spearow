using System.Threading.RateLimiting;

namespace Api.Extensions;

/// <summary>A IGDB aceita 4 requisições por segundo por credencial; o excedente espera na fila.</summary>
internal sealed class IgdbRateLimitHandler : DelegatingHandler
{
    private static readonly TokenBucketRateLimiter Limiter = new(new TokenBucketRateLimiterOptions
    {
        TokenLimit = 4,
        TokensPerPeriod = 4,
        ReplenishmentPeriod = TimeSpan.FromSeconds(1),
        QueueLimit = 100,
        QueueProcessingOrder = QueueProcessingOrder.OldestFirst
    });

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        using var lease = await Limiter.AcquireAsync(1, cancellationToken);
        if (!lease.IsAcquired)
        {
            throw new HttpRequestException("Fila de chamadas à IGDB cheia.");
        }

        return await base.SendAsync(request, cancellationToken);
    }
}
