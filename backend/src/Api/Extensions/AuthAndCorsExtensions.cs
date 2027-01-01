using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;

namespace Api.Extensions;

public static class AuthAndCorsExtensions
{
    private const string DefaultDevOrigin = "http://localhost:5173";
    private static readonly string[] PrivateProxyNetworks = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"];

    public static IServiceCollection AddAuthAndCors(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        var (jwtSecret, jwtIssuer, jwtAudience) = AuthTokenService.ResolveJwtSettings(configuration);

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwtIssuer,
                    ValidateAudience = true,
                    ValidAudience = jwtAudience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30)
                };
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = AccessTokenValidation.RejectRevokedAsync
                };
            });

        services.AddAuthorizationBuilder()
            .AddPolicy("ApiScope", policy => policy.RequireClaim("scope", "spearow.api"));

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor;
            options.ForwardLimit = 2;
            foreach (var network in PrivateProxyNetworks)
            {
                options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(network));
            }
        });

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, ct) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                context.HttpContext.Response.ContentType = "text/plain; charset=utf-8";
                await context.HttpContext.Response.WriteAsync(
                    "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.",
                    ct);
            };

            options.AddPolicy("auth-strict", context =>
            {
                var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                return RateLimitPartition.GetTokenBucketLimiter(ip, _ =>
                    new TokenBucketRateLimiterOptions
                    {
                        TokenLimit = 10,
                        ReplenishmentPeriod = TimeSpan.FromSeconds(10),
                        TokensPerPeriod = 2,
                        QueueLimit = 0
                    });
            });

            options.AddPolicy("api-read", context =>
                RateLimitPartition.GetSlidingWindowLimiter(ResolveUserOrIpPartitionKey(context), _ =>
                    new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = 120,
                        Window = TimeSpan.FromMinutes(1),
                        SegmentsPerWindow = 4
                    }));

            options.AddPolicy("api-write", context =>
                RateLimitPartition.GetFixedWindowLimiter(ResolveUserOrIpPartitionKey(context), _ =>
                    new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = 30,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 2
                    }));
        });

        var allowedOrigins = ResolveAllowedOrigins(configuration, environment);

        services.AddCors(options =>
        {
            options.AddDefaultPolicy(policy =>
                policy.WithOrigins(allowedOrigins)
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .WithExposedHeaders("X-Total-Count")
                    .AllowCredentials());
        });

        return services;
    }

    private static string ResolveUserOrIpPartitionKey(HttpContext context) =>
        context.User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? context.Connection.RemoteIpAddress?.ToString()
        ?? "anonymous";

    private static string[] ResolveAllowedOrigins(IConfiguration configuration, IWebHostEnvironment environment)
    {
        var rawAllowedOrigins = configuration["Cors:AllowedOrigins"]
                                ?? configuration["CORS_ALLOWED_ORIGINS"];

        if (string.IsNullOrWhiteSpace(rawAllowedOrigins))
        {
            if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
            {
                throw new InvalidOperationException(
                    "Cors:AllowedOrigins (ou CORS_ALLOWED_ORIGINS) é obrigatória em produção.");
            }

            rawAllowedOrigins = environment.IsDevelopment() ? DefaultDevOrigin : string.Empty;
        }

        return [.. rawAllowedOrigins
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(origin => origin.TrimEnd('/'))
            .Distinct(StringComparer.OrdinalIgnoreCase)];
    }
}