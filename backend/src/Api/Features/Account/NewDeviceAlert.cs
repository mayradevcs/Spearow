using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Email;
using Infrastructure.Security;
using Microsoft.EntityFrameworkCore;

namespace Api.Features.Account;

/// <summary>
/// Avisa por e-mail quando um navegador desconhecido entra na conta. O primeiro
/// navegador registrado não gera aviso, e há um teto diário para poupar a cota de envio.
/// </summary>
public static class NewDeviceAlert
{
    private const string CookieName = "spearow_device";
    private const int MaxAlertsPerDay = 3;
    private static readonly TimeSpan CookieLifetime = TimeSpan.FromDays(365);
    private static readonly TimeSpan BrasiliaOffset = TimeSpan.FromHours(-3);

    public static async Task HandleLoginAsync(
        User user,
        HttpContext http,
        AppDbContext db,
        IEmailSender emailSender,
        DateTimeOffset now,
        bool secureCookies,
        ILogger logger,
        CancellationToken ct)
    {
        if (!http.Request.Cookies.TryGetValue(CookieName, out var deviceId) || string.IsNullOrWhiteSpace(deviceId))
        {
            deviceId = AuthTokenService.GenerateRandomTokenBase64Url(32);
        }

        http.Response.Cookies.Append(CookieName, deviceId, new CookieOptions
        {
            HttpOnly = true,
            Secure = secureCookies,
            SameSite = SameSiteMode.Strict,
            Path = "/api/auth",
            Expires = now.Add(CookieLifetime)
        });

        var hash = AuthTokenService.ComputeSha256Hex(deviceId);
        var known = await db.KnownDevices
            .AsNoTracking()
            .Where(d => d.UserId == user.Id)
            .Select(d => new { d.DeviceHashSha256, d.FirstSeenAtUtc })
            .ToListAsync(ct);
        if (known.Any(d => d.DeviceHashSha256 == hash))
        {
            return;
        }

        db.KnownDevices.Add(KnownDevice.Create(user.Id, hash, now));
        await db.SaveChangesAsync(ct);

        if (known.Count == 0 || known.Count(d => now - d.FirstSeenAtUtc < TimeSpan.FromDays(1)) >= MaxAlertsPerDay)
        {
            return;
        }

        try
        {
            await emailSender.SendAsync(
                user.Email,
                "Novo acesso à sua conta do Spearow",
                $"Sua conta foi acessada por um dispositivo novo ({Describe(http.Request.Headers.UserAgent.ToString())}) " +
                $"em {now.ToOffset(BrasiliaOffset):dd/MM/yyyy 'às' HH:mm} (horário de Brasília). " +
                "Se foi você, não precisa fazer nada. Se não foi, altere sua senha em Configurações: " +
                "isso desconecta os outros dispositivos.",
                ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException)
        {
            // O aviso é acessório: falha no provedor não pode impedir o login.
            logger.LogWarning(ex, "Falha ao enviar aviso de novo dispositivo.");
        }
    }

    private static string Describe(string userAgent)
    {
        // A ordem importa: Edge e Opera também se anunciam como Chrome, e o Chrome como Safari.
        var browser = Find(userAgent, ("Edg/", "Edge"), ("OPR/", "Opera"), ("Firefox/", "Firefox"), ("Chrome/", "Chrome"), ("Safari/", "Safari"));
        var system = Find(userAgent, ("Android", "Android"), ("iPhone", "iPhone"), ("iPad", "iPad"), ("Windows", "Windows"), ("Mac OS", "macOS"), ("Linux", "Linux"));
        return $"{browser ?? "navegador desconhecido"}, {system ?? "sistema desconhecido"}";
    }

    private static string? Find(string userAgent, params (string Token, string Name)[] options) =>
        options.FirstOrDefault(o => userAgent.Contains(o.Token, StringComparison.Ordinal)).Name;
}
