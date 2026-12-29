using Infrastructure.ExternalApis.SteamGridDb;
using System.Net;
using System.Net.Sockets;
using Api.Endpoints;
using Api.Features.Account;
using Api.Features.Games;
using Application.Abstractions;
using Application.Contracts;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Email;
using Infrastructure.ExternalApis;
using Infrastructure.ExternalApis.Durations;
using Infrastructure.ExternalApis.Igdb;
using Infrastructure.Persistence.Seed;
using Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Extensions;

public static class ServiceCollectionExtensions
{
    private const string DefaultDevConnectionString = "Data Source=spearow.db";
    private static readonly TimeSpan ExternalHttpTimeout = TimeSpan.FromSeconds(10);
    private static readonly TimeSpan IgdbTotalTimeout = TimeSpan.FromSeconds(25);
    private static readonly TimeSpan PooledConnectionLifetime = TimeSpan.FromMinutes(5);

    public static bool AddSpearowServices(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        var isDevOrTesting = IsDevOrTesting(environment);

        services.AddSingleton(TimeProvider.System);
        services.AddMemoryCache(options => options.SizeLimit = 5_000);
        services.AddValidation();

        if (isDevOrTesting)
        {
            services.AddOpenApi();
        }

        var connectionString = ResolveConnectionString(configuration, environment);
        services.AddDbContext<AppDbContext>(opt => opt
            .UseSqlite(connectionString)
            .AddInterceptors(SqlitePragmaConnectionInterceptor.Instance));

        var hasTwitchCredentials = RegisterGameCatalog(services, configuration, environment);
        RegisterDurations(services, configuration);

        services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
        services.AddScoped<AuthTokenService>();
        services.AddScoped<TwoFactorService>();
        services.AddHostedService<ExpiredCredentialCleanup>();
        services.AddSingleton<CatalogRefreshQueue>();
        services.AddSingleton<ICatalogRefresh>(sp => sp.GetRequiredService<CatalogRefreshQueue>());
        services.AddHostedService(sp => sp.GetRequiredService<CatalogRefreshQueue>());
        services.AddSingleton<LoginThrottle>();
        services.AddSingleton<BackgroundEmailQueue>();
        services.AddSingleton<IBackgroundEmail>(sp => sp.GetRequiredService<BackgroundEmailQueue>());
        services.AddHostedService(sp => sp.GetRequiredService<BackgroundEmailQueue>());

        RegisterEmailSender(services, configuration, isDevOrTesting);

        return hasTwitchCredentials;
    }

    private static string ResolveConnectionString(IConfiguration configuration, IWebHostEnvironment environment)
    {
        var connectionString = FirstNonEmpty(
            configuration.GetConnectionString("DefaultConnection"),
            configuration["SPEAROW_CONNECTION_STRING"]);

        if (!string.IsNullOrWhiteSpace(connectionString))
        {
            return connectionString;
        }

        if (!IsDevOrTesting(environment))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:DefaultConnection (ou SPEAROW_CONNECTION_STRING) é obrigatória em produção.");
        }

        return DefaultDevConnectionString;
    }

    private static void AddIgdbResilience(this IHttpClientBuilder builder)
    {
        builder.AddStandardResilienceHandler(options =>
        {
            options.Retry.MaxRetryAttempts = 2;
            options.AttemptTimeout.Timeout = ExternalHttpTimeout;
            options.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
            options.TotalRequestTimeout.Timeout = IgdbTotalTimeout;
        });
        builder.AddHttpMessageHandler(() => new IgdbRateLimitHandler());
    }

    private static bool RegisterGameCatalog(
        IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        var twitchClientId = FirstNonEmpty(
            configuration[$"{IgdbOptions.SectionName}:ClientId"],
            configuration["Twitch:ClientId"],
            configuration["IGDB_CLIENT_ID"]);

        var twitchClientSecret = FirstNonEmpty(
            configuration[$"{IgdbOptions.SectionName}:ClientSecret"],
            configuration["Twitch:ClientSecret"],
            configuration["IGDB_CLIENT_SECRET"]);

        services.Configure<IgdbOptions>(options =>
        {
            configuration.GetSection(IgdbOptions.SectionName).Bind(options);
            if (string.IsNullOrWhiteSpace(options.ClientId) && !string.IsNullOrWhiteSpace(twitchClientId))
            {
                options.ClientId = twitchClientId;
            }

            if (string.IsNullOrWhiteSpace(options.ClientSecret) && !string.IsNullOrWhiteSpace(twitchClientSecret))
            {
                options.ClientSecret = twitchClientSecret;
            }
        });

        services.AddHttpClient<IGameArtProvider, SteamGridDbArtProvider>(client =>
        {
            client.BaseAddress = new Uri("https://www.steamgriddb.com/api/v2/");
            client.Timeout = TimeSpan.FromSeconds(10);
        });

        services.AddHttpClient<IgdbCatalogService>(client =>
            {
                client.Timeout = IgdbTotalTimeout;
            })
            .ConfigurePrimaryHttpMessageHandler(() => CreateSocketsHttpHandler(forceIpv4: true))
            .AddIgdbResilience();

        var hasTwitchCredentials =
            !string.IsNullOrWhiteSpace(twitchClientId) &&
            !string.IsNullOrWhiteSpace(twitchClientSecret);

        if (hasTwitchCredentials)
        {
            services.AddTransient<IGameCatalogProvider>(sp => sp.GetRequiredService<IgdbCatalogService>());
        }
        else if (!IsDevOrTesting(environment))
        {
            throw new InvalidOperationException(
                "Credenciais Twitch:ClientId e Twitch:ClientSecret (ou IGDB_CLIENT_ID / IGDB_CLIENT_SECRET) são obrigatórias em produção.");
        }
        else
        {
            services.AddSingleton<IGameCatalogProvider, StubGameCatalogProvider>();
        }

        return hasTwitchCredentials;
    }

    private static void RegisterDurations(IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<CatalogSeedOptions>(
            configuration.GetSection(CatalogSeedOptions.SectionName));

        services.AddScoped<DurationCatalogSeedImporter>();
        services.AddScoped<DlcCatalogSeedImporter>();
        services.AddScoped<SeedDurationProvider>();

        services.AddHttpClient<IgdbTimeToBeatProvider>(client =>
            {
                client.Timeout = IgdbTotalTimeout;
            })
            .ConfigurePrimaryHttpMessageHandler(() => CreateSocketsHttpHandler(forceIpv4: false))
            .AddIgdbResilience();

        services.AddScoped<CompositeGameDurationProvider>();
        services.AddScoped<IGameDurationProvider>(sp => sp.GetRequiredService<CompositeGameDurationProvider>());
    }

    private static void RegisterEmailSender(
        IServiceCollection services,
        IConfiguration configuration,
        bool isDevOrTesting)
    {
        if (isDevOrTesting)
        {
            services.AddScoped<IEmailSender, ConsoleEmailSender>();
            return;
        }

        var resendApiKey = FirstNonEmpty(
            configuration["Resend:ApiKey"],
            configuration["RESEND_API_KEY"]);

        if (string.IsNullOrWhiteSpace(resendApiKey))
        {
            throw new InvalidOperationException(
                "Resend:ApiKey (ou variável de ambiente RESEND_API_KEY) é obrigatória em produção.");
        }

        if (string.IsNullOrWhiteSpace(configuration["APP_PUBLIC_URL"]))
        {
            throw new InvalidOperationException(
                "APP_PUBLIC_URL é obrigatória em produção (usada nos links enviados por e-mail).");
        }

        services.AddHttpClient<IEmailSender, ResendEmailSender>(client =>
        {
            client.Timeout = ExternalHttpTimeout;
        });
    }

    private static SocketsHttpHandler CreateSocketsHttpHandler(bool forceIpv4)
    {
        var handler = new SocketsHttpHandler
        {
            PooledConnectionLifetime = PooledConnectionLifetime,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Brotli
        };

        if (forceIpv4)
        {
            handler.ConnectCallback = async (context, cancellationToken) =>
            {
                var addresses = await Dns.GetHostAddressesAsync(
                    context.DnsEndPoint.Host,
                    AddressFamily.InterNetwork,
                    cancellationToken);

                var socket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp)
                {
                    NoDelay = true
                };

                try
                {
                    await socket.ConnectAsync(addresses, context.DnsEndPoint.Port, cancellationToken);
                    return new NetworkStream(socket, ownsSocket: true);
                }
                catch
                {
                    socket.Dispose();
                    throw;
                }
            };
        }

        return handler;
    }

    private static bool IsDevOrTesting(IWebHostEnvironment environment) =>
        environment.IsDevelopment() || environment.IsEnvironment("Testing");

    private static string? FirstNonEmpty(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));
}