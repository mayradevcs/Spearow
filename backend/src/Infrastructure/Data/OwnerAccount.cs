using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Infrastructure.Data;

/// <summary>Cria a conta "spearow" (Dono) na primeira subida com Owner:Email e Owner:Password.</summary>
public static class OwnerAccount
{
    private const int MinPasswordLength = 12;

    public static async Task EnsureAsync(
        AppDbContext db,
        string? email,
        string? password,
        Func<User, string, string> hashPassword,
        TimeProvider timeProvider,
        ILogger logger,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return;
        }

        // Nunca recria nem troca a senha de uma conta que já existe.
        if (await db.Users.AnyAsync(u => u.NormalizedUsername == "spearow", ct))
        {
            return;
        }

        var normalizedEmail = email.Trim().ToLowerInvariant();
        if (!normalizedEmail.Contains('@') || password.Length is < MinPasswordLength or > 128)
        {
            logger.LogWarning("Conta do Dono não criada: informe um e-mail válido e uma senha de 12 a 128 caracteres.");
            return;
        }

        if (await db.Users.AnyAsync(u => u.NormalizedEmail == normalizedEmail, ct))
        {
            logger.LogWarning("Conta do Dono não criada: o e-mail de Owner:Email já pertence a outra conta.");
            return;
        }

        var owner = User.CreateOwner(normalizedEmail, timeProvider.GetUtcNow());
        owner.SetPasswordHash(hashPassword(owner, password));
        db.Users.Add(owner);
        await db.SaveChangesAsync(ct);
    }
}
