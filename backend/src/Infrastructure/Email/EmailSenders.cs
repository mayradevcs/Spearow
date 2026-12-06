using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Infrastructure.Email;

public interface IEmailSender
{
    Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default);
}

public sealed class ConsoleEmailSender(ILogger<ConsoleEmailSender> logger) : IEmailSender
{
    public Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default)
    {
        logger.LogInformation(
            "[DEV EMAIL] Confirmação para {Email}: token={Token}",
            toEmail,
            rawToken);
        return Task.CompletedTask;
    }
}

public sealed class ResendEmailSender(
    HttpClient httpClient,
    IConfiguration configuration) : IEmailSender
{
    public async Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default)
    {
        var apiKey = configuration["Resend:ApiKey"]
                     ?? Environment.GetEnvironmentVariable("RESEND_API_KEY")
                     ?? throw new InvalidOperationException("Resend:ApiKey não configurado.");
        var from = configuration["Resend:From"]
                   ?? Environment.GetEnvironmentVariable("RESEND_FROM")
                   ?? "Spearow <noreply@spearow.app>";

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        req.Content = JsonContent.Create(new
        {
            from,
            to = new[] { toEmail },
            subject = "Confirme seu e-mail no Spearow",
            text = $"Use este token para confirmar seu e-mail (válido por 24h): {rawToken}"
        });

        using var resp = await httpClient.SendAsync(req, ct);
        resp.EnsureSuccessStatusCode();
    }
}
