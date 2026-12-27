using System.Security.Cryptography;
using System.Text;
using Domain.Entities;
using Microsoft.Extensions.Configuration;
using OtpNet;
using QRCoder;

namespace Infrastructure.Security;

public sealed record TwoFactorSetup(string ProtectedSecret, string Secret, string QrCodeDataUrl);

/// <summary>Códigos TOTP (RFC 6238) e códigos de recuperação.</summary>
public sealed class TwoFactorService(IConfiguration configuration, TimeProvider timeProvider)
{
    private const string Issuer = "Spearow";
    private const int SecretBytes = 20;
    private const int NonceBytes = 12;
    private const int TagBytes = 16;
    private const int RecoveryCodeCount = 10;
    // Sem 0/O e 1/I/L, para quem copia do papel.
    private const string RecoveryAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

    public TwoFactorSetup CreateSetup(string accountName)
    {
        var secret = RandomNumberGenerator.GetBytes(SecretBytes);
        var base32 = Base32Encoding.ToString(secret);
        var uri = new OtpUri(OtpType.Totp, base32, accountName, Issuer).ToString();

        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(uri, QRCodeGenerator.ECCLevel.M);
        using var png = new PngByteQRCode(data);
        var image = "data:image/png;base64," + Convert.ToBase64String(png.GetGraphic(6));

        return new TwoFactorSetup(Protect(secret), base32, image);
    }

    /// <summary>Aceita o código do aplicativo ou um de recuperação e o gasta; quem chama salva.</summary>
    public bool TryRedeem(UserTwoFactor twoFactor, string code)
    {
        var clean = new string(code.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
        return clean.Length == 6 && clean.All(char.IsAsciiDigit)
            ? TryRedeemTotp(twoFactor, clean)
            : twoFactor.TryUseRecoveryCode(HashRecoveryCode(twoFactor.UserId, clean));
    }

    /// <summary>Gera os códigos de recuperação: os textos saem uma vez só, o banco guarda os hashes.</summary>
    public (string[] Codes, string[] Hashes) CreateRecoveryCodes(Guid userId)
    {
        var raw = Enumerable.Range(0, RecoveryCodeCount)
            .Select(_ => RandomNumberGenerator.GetString(RecoveryAlphabet, 10))
            .ToArray();
        return (
            [.. raw.Select(c => $"{c[..5]}-{c[5..]}")],
            [.. raw.Select(c => HashRecoveryCode(userId, c))]);
    }

    private bool TryRedeemTotp(UserTwoFactor twoFactor, string code)
    {
        var totp = new Totp(Unprotect(twoFactor.ProtectedSecret));
        // Uma janela para cada lado cobre o relógio do celular um pouco fora.
        return totp.VerifyTotp(
                   timeProvider.GetUtcNow().UtcDateTime,
                   code,
                   out var step,
                   VerificationWindow.RfcSpecifiedNetworkDelay)
               && twoFactor.TryUseStep(step);
    }

    private string HashRecoveryCode(Guid userId, string code) =>
        Convert.ToHexStringLower(HMACSHA256.HashData(
            DeriveKey("spearow:recovery-code"),
            Encoding.UTF8.GetBytes($"{userId}:{code}")));

    private string Protect(byte[] secret)
    {
        var output = new byte[NonceBytes + TagBytes + secret.Length];
        var nonce = output.AsSpan(0, NonceBytes);
        RandomNumberGenerator.Fill(nonce);
        using var aes = new AesGcm(DeriveKey("spearow:totp-secret"), TagBytes);
        aes.Encrypt(nonce, secret, output.AsSpan(NonceBytes + TagBytes), output.AsSpan(NonceBytes, TagBytes));
        return Convert.ToBase64String(output);
    }

    private byte[] Unprotect(string protectedSecret)
    {
        var input = Convert.FromBase64String(protectedSecret);
        var secret = new byte[input.Length - NonceBytes - TagBytes];
        using var aes = new AesGcm(DeriveKey("spearow:totp-secret"), TagBytes);
        aes.Decrypt(
            input.AsSpan(0, NonceBytes),
            input.AsSpan(NonceBytes + TagBytes),
            input.AsSpan(NonceBytes, TagBytes),
            secret);
        return secret;
    }

    // Chaves derivadas do segredo do servidor, que fica fora do banco.
    private byte[] DeriveKey(string purpose)
    {
        var (secret, _, _) = AuthTokenService.ResolveJwtSettings(configuration);
        return HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(purpose));
    }
}
