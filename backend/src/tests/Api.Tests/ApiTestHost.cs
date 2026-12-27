using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Application.Contracts;
using Api.Features.Account;
using Api.Features.Games;
using Application.DTOs;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using NUnit.Framework;

namespace Api.Tests;

internal static class ApiTestHost
{
    private const string JwtSecret = "spearow-super-secret-jwt-signing-key-at-least-32-bytes!";
    private const string JwtIssuer = "spearow-test";
    private const string JwtAudience = "spearow-api";
    private const string Password = "SenhaForte!2026";

    // Chaves lidas pela API: vazias, impedem que credenciais do ambiente ativem o IGDB real.
    private static readonly string[] IgdbCredentialKeys =
    [
        "Igdb:ClientId", "Igdb:ClientSecret",
        "Twitch:ClientId", "Twitch:ClientSecret",
        "IGDB_CLIENT_ID", "IGDB_CLIENT_SECRET"
    ];

    public static WebApplicationFactory<Program> CreateFactory(
        SqliteConnection connection,
        IEmailSender? emailSender = null,
        Action<IServiceCollection>? configureServices = null) =>
        new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting("Media:RootPath", Path.Combine(Path.GetTempPath(), "spearow-testes-media"));
                builder.UseSetting("Jwt:Secret", JwtSecret);
                builder.UseSetting("Jwt:Issuer", JwtIssuer);
                builder.UseSetting("Jwt:Audience", JwtAudience);
                foreach (var key in IgdbCredentialKeys)
                {
                    builder.UseSetting(key, string.Empty);
                }

                builder.ConfigureServices(services =>
                {
                    var descriptor = services.SingleOrDefault(
                        d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));
                    if (descriptor is not null) services.Remove(descriptor);

                    services.AddDbContext<AppDbContext>(opt => opt.UseSqlite(connection));
                    var catalog = new SimulatedCatalog();
                    services.RemoveAll<IGameCatalogProvider>();
                    services.AddSingleton<IGameCatalogProvider>(catalog);
                    services.AddSingleton<IStartupFilter>(catalog);
                    services.AddSingleton<IBackgroundEmail, InlineEmail>();
                    services.AddSingleton<ICatalogRefresh, InlineCatalogRefresh>();
                    if (emailSender is not null) services.AddSingleton(emailSender);
                    configureServices?.Invoke(services);
                });
            });

    /// <summary>A equipe só exerce o cargo com as duas etapas ativas.</summary>
    public static async Task EnableTwoFactorAsync(this AppDbContext db, Guid userId)
    {
        if (await db.UserTwoFactors.AnyAsync(t => t.UserId == userId)) return;

        var twoFactor = UserTwoFactor.Create(userId, "segredo-de-teste");
        twoFactor.Enable([], DateTimeOffset.UtcNow);
        db.UserTwoFactors.Add(twoFactor);
        await db.SaveChangesAsync();
    }

    public static HttpClient CreateAuthenticatedClient(
        this WebApplicationFactory<Program> factory,
        Guid userId,
        string username)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(JwtSecret));
        var token = new JwtSecurityToken(
            issuer: JwtIssuer,
            audience: JwtAudience,
            claims:
            [
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Name, username),
                new Claim("scope", "spearow.api")
            ],
            expires: DateTime.UtcNow.AddMinutes(15),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
        return client;
    }

    public static async Task<(HttpClient Client, AuthTokenResponse Auth)> RegisterConfirmAndLoginAsync(
        this WebApplicationFactory<Program> factory,
        CapturingEmailSender emailSender,
        string email,
        string username,
        string displayName = "Jogador Teste")
    {
        var client = factory.CreateClient();

        var register = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(displayName, username, email, Password));
        Assert.That(register.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var confirm = await client.PostAsJsonAsync("/api/auth/confirm-email",
            new ConfirmEmailRequest(emailSender.LastToken!));
        Assert.That(confirm.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, Password));
        Assert.That(login.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var auth = (await login.Content.ReadFromJsonAsync<AuthTokenResponse>())!;
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (client, auth);
    }
}

/// <summary>Entrega na hora o que a API mandaria para a fila, para o teste poder conferir.</summary>
internal sealed class InlineEmail(IServiceScopeFactory scopeFactory) : IBackgroundEmail
{
    public void Enqueue(string toEmail, string subject, string text)
    {
        using var scope = scopeFactory.CreateScope();
        scope.ServiceProvider.GetRequiredService<IEmailSender>()
            .SendAsync(toEmail, subject, text).GetAwaiter().GetResult();
    }
}

/// <summary>Atualiza o jogo na hora: a conexão única do SQLite em memória não aceita o worker em paralelo.</summary>
internal sealed class InlineCatalogRefresh(CatalogRefreshQueue queue) : ICatalogRefresh
{
    public void Enqueue(Guid gameId) =>
        queue.RefreshAsync(gameId, CancellationToken.None).GetAwaiter().GetResult();
}

internal sealed class CapturingEmailSender : IEmailSender
{
    public string? LastToken { get; private set; }

    public List<(string To, string Text)> Sent { get; } = [];

    public Task SendAsync(string toEmail, string subject, string text, CancellationToken ct = default)
    {
        Sent.Add((toEmail, text));
        return Task.CompletedTask;
    }

    public Task SendEmailConfirmationAsync(string toEmail, string rawToken, CancellationToken ct = default)
    {
        LastToken = rawToken;
        return Task.CompletedTask;
    }
}
