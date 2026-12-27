using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Infrastructure.Email;

public interface IEmailSender
{
    Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default);
    Task SendAsync(string toEmail, string subject, string text, CancellationToken ct = default);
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

    public Task SendAsync(string toEmail, string subject, string text, CancellationToken ct = default)
    {
        logger.LogInformation("[DEV EMAIL] {Subject} para {Email}: {Text}", subject, toEmail, text);
        return Task.CompletedTask;
    }
}

public sealed class ResendEmailSender(
    HttpClient httpClient,
    IConfiguration configuration) : IEmailSender
{
    public Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default) =>
        SendAsync(
            toEmail,
            "Confirme seu e-mail no Spearow",
            $"Confirme seu e-mail pelo link (válido por 24h): {BuildConfirmationLink(rawToken)}",
            ct);

    private string BuildConfirmationLink(string rawToken)
    {
        var publicUrl = configuration["APP_PUBLIC_URL"]
                        ?? throw new InvalidOperationException("APP_PUBLIC_URL não configurada.");
        return $"{publicUrl.TrimEnd('/')}/confirm-email?token={Uri.EscapeDataString(rawToken)}";
    }

    public async Task SendAsync(string toEmail, string subject, string text, CancellationToken ct = default)
    {
        var apiKey = configuration["Resend:ApiKey"]
                     ?? configuration["RESEND_API_KEY"]
                     ?? throw new InvalidOperationException("Resend:ApiKey não configurado.");
        var from = configuration["Resend:From"]
                   ?? configuration["RESEND_FROM"]
                   ?? "Spearow <noreply@spearow.app>";

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        req.Content = JsonContent.Create(new
        {
            from,
            to = new[] { toEmail },
            subject,
            text
        });

        using var resp = await httpClient.SendAsync(req, ct);
        resp.EnsureSuccessStatusCode();
    }
}
