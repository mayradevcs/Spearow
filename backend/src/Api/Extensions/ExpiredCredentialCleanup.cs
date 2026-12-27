using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Extensions;

/// <summary>Apaga tokens e códigos que já não servem nem para detectar reuso.</summary>
internal sealed class ExpiredCredentialCleanup(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<ExpiredCredentialCleanup> logger) : BackgroundService
{
    private static readonly TimeSpan FirstRunDelay = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan Interval = TimeSpan.FromHours(6);
    private static readonly TimeSpan Grace = TimeSpan.FromDays(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(FirstRunDelay, timeProvider, stoppingToken);
            using var timer = new PeriodicTimer(Interval, timeProvider);
            do
            {
                await PurgeAsync(stoppingToken);
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Desligamento normal.
        }
    }

    private async Task PurgeAsync(CancellationToken ct)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var cutoff = timeProvider.GetUtcNow() - Grace;

            await db.RefreshTokens.Where(t => t.ExpiresAt < cutoff).ExecuteDeleteAsync(ct);
            await db.EmailVerificationTokens.Where(t => t.ExpiresAt < cutoff).ExecuteDeleteAsync(ct);
            // Os códigos da última hora contam para o limite de pedidos; a folga de um dia os preserva.
            await db.EmailCodes.Where(c => c.ExpiresAt < cutoff).ExecuteDeleteAsync(ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Falha ao limpar credenciais expiradas.");
        }
    }
}
