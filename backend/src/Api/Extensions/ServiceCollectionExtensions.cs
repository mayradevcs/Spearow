using System.Net;
using System.Net.Sockets;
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
    private static readonly TimeSpan PooledConnectionLifetime = TimeSpan.FromMinutes(5);

    public static bool AddSpearowServices(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        var isDevOrTesting = IsDevOrTesting(environment);

        services.AddSingleton(TimeProvider.System);
        services.AddMemoryCache();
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

        RegisterEmailSender(services, configuration, environment, isDevOrTesting);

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

        services.AddHttpClient<IgdbCatalogService>(client =>
            {
                client.Timeout = ExternalHttpTimeout;
            })
            .ConfigurePrimaryHttpMessageHandler(() => CreateSocketsHttpHandler(forceIpv4: true));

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
        services.AddScoped<SeedDurationProvider>();

        services.AddHttpClient<IgdbTimeToBeatProvider>(client =>
            {
                client.Timeout = ExternalHttpTimeout;
            })
            .ConfigurePrimaryHttpMessageHandler(() => CreateSocketsHttpHandler(forceIpv4: false));

        services.AddScoped<CompositeGameDurationProvider>();
        services.AddScoped<IGameDurationProvider>(sp => sp.GetRequiredService<CompositeGameDurationProvider>());
    }

    private static void RegisterEmailSender(
        IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment,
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