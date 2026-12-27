using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Infrastructure.Security;

public sealed class AuthTokenService(IConfiguration configuration, TimeProvider timeProvider)
{
    public static (string Secret, string Issuer, string Audience) ResolveJwtSettings(IConfiguration configuration)
    {
        var secret = configuration["Jwt:Secret"]
                     ?? configuration["SPEAROW_JWT_SECRET"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            throw new InvalidOperationException(
                "Jwt:Secret (ou variável de ambiente SPEAROW_JWT_SECRET) não configurado.");
        }

        if (Encoding.UTF8.GetByteCount(secret) < 32)
        {
            throw new InvalidOperationException("O segredo JWT precisa ter pelo menos 32 bytes (HS256).");
        }

        var issuer = configuration["Jwt:Issuer"]
                     ?? configuration["SPEAROW_JWT_ISSUER"]
                     ?? "spearow-api";
        var audience = configuration["Jwt:Audience"]
                       ?? configuration["SPEAROW_JWT_AUDIENCE"]
                       ?? "spearow-client";

        return (secret, issuer, audience);
    }

    public const string SessionIdClaim = "session_id";

    /// <summary>HMAC do IP: um dump do banco não permite descobrir o endereço.</summary>
    public string ComputeIpHash(string ip)
    {
        var (secret, _, _) = ResolveJwtSettings(configuration);
        var key = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), "spearow:ip"u8);
        return Convert.ToHexStringLower(HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(ip)));
    }

    /// <summary>HMAC com chave derivada do segredo do servidor: um dump do banco não revela o código.</summary>
    public string ComputeEmailCodeHash(Guid userId, string code)
    {
        var (secret, _, _) = ResolveJwtSettings(configuration);
        var key = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), "spearow:email-code"u8);
        return Convert.ToHexStringLower(HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{userId}:{code}")));
    }

    public string IssueJwtAccessToken(User user, Guid sessionId)
    {
        var (secret, issuer, audience) = ResolveJwtSettings(configuration);

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var now = timeProvider.GetUtcNow().UtcDateTime;

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            Subject = new ClaimsIdentity(
            [
                // Nomes curtos do JWT; o JwtBearer os devolve como NameIdentifier e Name.
                new Claim("nameid", user.Id.ToString()),
                new Claim("unique_name", user.Username),
                new Claim("scope", "spearow.api"),
                new Claim(SessionIdClaim, sessionId.ToString())
            ]),
            IssuedAt = now,
            NotBefore = now,
            Expires = now.AddMinutes(15),
            SigningCredentials = creds
        });
    }

    public static string GenerateRandomTokenBase64Url(int byteLength)
    {
        var bytes = RandomNumberGenerator.GetBytes(byteLength);
        return Convert.ToBase64String(bytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }

    public static string ComputeSha256Hex(string rawToken)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexStringLower(hash);
    }
}
