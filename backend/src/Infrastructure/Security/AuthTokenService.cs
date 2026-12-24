using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Domain.Entities;
using Microsoft.Extensions.Configuration;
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

    public string IssueJwtAccessToken(User user)
    {
        var (secret, issuer, audience) = ResolveJwtSettings(configuration);

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var now = timeProvider.GetUtcNow().UtcDateTime;

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims:
            [
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Username),
                new Claim("scope", "spearow.api")
            ],
            notBefore: now,
            expires: now.AddMinutes(15),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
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
