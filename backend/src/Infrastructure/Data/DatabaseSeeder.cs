using Domain.Entities;
using Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Data;

public static class DatabaseSeeder
{
    public static readonly Guid DefaultPlayerId = Guid.Parse("0193748a-0000-7000-8000-000000000001");
    public static readonly Guid SecondaryPlayerId = Guid.Parse("0193748a-0000-7000-8000-000000000002");

    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
        if (await db.Games.AnyAsync(ct))
        {
            return;
        }

        var games = new[]
        {
            Game.Create(
                250616,
                "Clair Obscur: Expedition 33",
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co8765.jpg",
                2025,
                ["RPG", "Turn-based"],
                ["PC", "PS5"],
                true,
                timeToBeatHastilyMinutes: 1680,
                timeToBeatNormallyMinutes: 2100,
                timeToBeatCompletelyMinutes: 3600,
                summary: "Lidere a Expedição 33 em uma jornada para destruir a Pintora antes que ela apague mais uma geração em um RPG reativo por turnos.",
                developer: "Sandfall Interactive",
                themes: ["Fantasia", "Drama"]),
            Game.Create(
                119133,
                "Elden Ring",
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
                2022,
                ["Action RPG", "Aventura"],
                ["PC", "PS5", "PS4"],
                true,
                timeToBeatHastilyMinutes: 3480,
                timeToBeatNormallyMinutes: 5940,
                timeToBeatCompletelyMinutes: 7980,
                summary: "Explore as Terras Intermédias em um mundo aberto sombrio criado por Hidetaka Miyazaki e George R. R. Martin.",
                developer: "FromSoftware",
                themes: ["Fantasia", "Mundo Aberto"]),
            Game.Create(
                14593,
                "Hollow Knight",
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co1rgi.jpg",
                2017,
                ["Metroidvania", "Plataforma", "Indie"],
                ["PC", "PS4", "Switch"],
                true,
                timeToBeatHastilyMinutes: 1620,
                timeToBeatNormallyMinutes: 2460,
                timeToBeatCompletelyMinutes: 3840,
                summary: "Desça às profundezas do reino esquecido de Hallownest em uma aventura 2D desenhada à mão repleta de chefes e segredos.",
                developer: "Team Cherry",
                themes: ["Ação", "Fantasia", "Mistério"]),
            Game.Create(
                26192,
                "The Last of Us Part II",
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co5ziw.jpg",
                2020,
                ["Ação e Aventura", "Shooter"],
                ["PS5", "PS4"],
                true,
                timeToBeatHastilyMinutes: 1440,
                timeToBeatNormallyMinutes: 1800,
                timeToBeatCompletelyMinutes: 2580,
                summary: "Cinco anos após a jornada pelos EUA pós-pandemia, Ellie embarca em uma intensa busca por justiça em Seattle.",
                developer: "Naughty Dog",
                themes: ["Ação", "Drama", "Sobrevivência"]),
            Game.Create(
                11169,
                "Chrono Trigger",
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co3p7d.jpg",
                1995,
                ["RPG", "Aventura"],
                ["PC", "DS"],
                true,
                timeToBeatHastilyMinutes: 1380,
                timeToBeatNormallyMinutes: 1680,
                timeToBeatCompletelyMinutes: 2460,
                summary: "Viaje através das eras com Crono e seus aliados para impedir a destruição do planeta neste clássico atemporal dos JRPGs.",
                developer: "Square",
                themes: ["Fantasia", "Ficção Científica"])
        };
        db.Games.AddRange(games);

        var mayra = CreateSeedUser(DefaultPlayerId, "Mayra Silva", "mayra", "mayra@spearow.app", "PC", AvatarColor.Violet, true);
        var lucas = CreateSeedUser(SecondaryPlayerId, "Lucas Andrade", "lucas", "lucas@spearow.app", "PS5", AvatarColor.Emerald, true);
        var bia = CreateSeedUser(Guid.CreateVersion7(), "Beatriz Costa", "bia", "bia@spearow.app", "Switch", AvatarColor.Fuchsia, true);
        var rafa = CreateSeedUser(Guid.CreateVersion7(), "Rafael Lima", "rafael", "rafael@spearow.app", "PC", AvatarColor.Indigo, true);
        var carol = CreateSeedUser(Guid.CreateVersion7(), "CarolinaDias", "carol", "carol@spearow.app", "PS4", AvatarColor.Violet, true);
        var diego = CreateSeedUser(Guid.CreateVersion7(), "Diego Souza", "diego", "diego@spearow.app", "PS5", AvatarColor.Emerald, true);

        db.Users.AddRange(mayra, lucas, bia, rafa, carol, diego);

        var e1 = UserGameEntry.Create(mayra.Id, games[0], "PC", ShelfStatus.JogandoAgora);
        e1.LogProgress(42, 90, "Ato II — combate por turnos incrível.", new DateOnly(2026, 11, 28));

        var e2 = UserGameEntry.Create(mayra.Id, games[1], "PC", ShelfStatus.QueroJogar);

        var e3 = UserGameEntry.Create(mayra.Id, games[2], "Switch", ShelfStatus.JogandoAgora);
        e3.LogProgress(100, 120, "Derrotei a Radiance!", new DateOnly(2026, 11, 27));
        e3.Complete(true, true, 2026, games[2].ReleaseYear, TimeProvider.System);

        var l1 = UserGameEntry.Create(lucas.Id, games[1], "PS5", ShelfStatus.JogandoAgora);
        l1.LogProgress(68, 60, "Explorando Leyndell", new DateOnly(2026, 11, 28));

        var b1 = UserGameEntry.Create(bia.Id, games[2], "Switch", ShelfStatus.JogandoAgora);
        b1.LogProgress(55, null, null, new DateOnly(2026, 11, 27));

        db.UserGameEntries.AddRange(e1, e2, e3, l1, b1);
        db.Friendships.Add(Friendship.Create(mayra.Id, lucas.Id));

        await db.SaveChangesAsync(ct);
    }

    public static async Task EnsureDevSeedPasswordAsync(
        AppDbContext db,
        Func<User, string> hashPassword,
        string? seedEmail = null,
        CancellationToken ct = default)
    {
        var normalizedEmail = string.IsNullOrWhiteSpace(seedEmail)
            ? null
            : seedEmail.Trim().ToLowerInvariant();

        var user = normalizedEmail is not null
            ? await db.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == normalizedEmail, ct)
            : await db.Users.FirstOrDefaultAsync(u => u.Id == DefaultPlayerId, ct);

        if (user is null && normalizedEmail is not null)
        {
            var usernameBase = normalizedEmail.Split('@')[0];
            user = User.Create(usernameBase, usernameBase, normalizedEmail);
            user.ConfirmEmail();
            db.Users.Add(user);
        }

        if (user is null || !string.IsNullOrEmpty(user.PasswordHash))
        {
            return;
        }

        user.SetPasswordHash(hashPassword(user));
        await db.SaveChangesAsync(ct);
    }

    private static User CreateSeedUser(
        Guid id,
        string displayName,
        string username,
        string email,
        string favoritePlatform,
        AvatarColor color,
        bool isPublic)
    {
        var user = User.Create(displayName, username, email);
        typeof(User).GetProperty(nameof(User.Id))!.SetValue(user, id);
        user.UpdateProfile(displayName, "Diário de campanhas.", favoritePlatform, color, isPublicProfile: isPublic);
        user.ConfirmEmail();
        return user;
    }
}
