using System.Threading.Channels;
using Infrastructure.Email;

namespace Api.Features.Account;

/// <summary>Avisos que não podem atrasar (nem denunciar, pelo tempo) a resposta da requisição.</summary>
public interface IBackgroundEmail
{
    void Enqueue(string toEmail, string subject, string text);
}

public sealed class BackgroundEmailQueue(
    IServiceScopeFactory scopeFactory,
    ILogger<BackgroundEmailQueue> logger) : BackgroundService, IBackgroundEmail
{
    private readonly Channel<(string To, string Subject, string Text)> _channel =
        Channel.CreateBounded<(string, string, string)>(
            new BoundedChannelOptions(500) { FullMode = BoundedChannelFullMode.DropWrite },
            dropped => logger.LogWarning("Fila de e-mail cheia: aviso descartado."));

    public void Enqueue(string toEmail, string subject, string text) =>
        _channel.Writer.TryWrite((toEmail, subject, text));

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var mail in _channel.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();
                await sender.SendAsync(mail.To, mail.Subject, mail.Text, stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Falha ao enviar e-mail em segundo plano.");
            }
        }
    }
}
