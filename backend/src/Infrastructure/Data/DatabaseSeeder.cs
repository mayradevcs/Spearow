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

        var mayra = CreateSeedUser(DefaultPlayerId, "Mayra Silva", "mayra", "mayra@spearow.app", "PC", true);
        var lucas = CreateSeedUser(SecondaryPlayerId, "Lucas Andrade", "lucas", "lucas@spearow.app", "PS5", true);
        var bia = CreateSeedUser(Guid.CreateVersion7(), "Beatriz Costa", "bia", "bia@spearow.app", "Switch", true);
        var rafa = CreateSeedUser(Guid.CreateVersion7(), "Rafael Lima", "rafael", "rafael@spearow.app", "PC", true);
        var carol = CreateSeedUser(Guid.CreateVersion7(), "CarolinaDias", "carol", "carol@spearow.app", "PS4", true);
        var diego = CreateSeedUser(Guid.CreateVersion7(), "Diego Souza", "diego", "diego@spearow.app", "PS5", true);

        db.Users.AddRange(mayra, lucas, bia, rafa, carol, diego);

        var e1 = UserGame.Create(
            mayra.Id,
            games[0].Id,
            new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero),
            GameStatus.Playing,
            "PC");
        var e1Note = "Ato II — combate por turnos incrível.";
        var e1PlayedAt = new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero);
        e1.OnSessionRecorded(e1Note, e1PlayedAt);

        var e2 = UserGame.Create(
            mayra.Id,
            games[1].Id,
            new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero),
            GameStatus.WantToPlay,
            "PC");

        var e3Note = "Derrotei a Radiance!";
        var e3PlayedAt = new DateTimeOffset(2026, 11, 27, 12, 0, 0, TimeSpan.Zero);
        var e3 = UserGame.Create(
            mayra.Id,
            games[2].Id,
            e3PlayedAt,
            GameStatus.Completed,
            "Switch",
            completionYear: 2026,
            gameReleaseYear: games[2].ReleaseYear,
            checkpointNote: e3Note,
            completionTier: CompletionTier.Platinum);
        e3.AwardRunXp(games[2].MainStoryMinutes, games[2].ExplorerMinutes, games[2].CompletionistMinutes);

        var l1Note = "Explorando Leyndell";
        var l1PlayedAt = new DateTimeOffset(2026, 11, 28, 12, 0, 0, TimeSpan.Zero);
        var l1 = UserGame.Create(lucas.Id, games[1].Id, l1PlayedAt, GameStatus.Playing, "PS5");
        l1.OnSessionRecorded(l1Note, l1PlayedAt);

        var b1 = UserGame.Create(
            bia.Id,
            games[2].Id,
            new DateTimeOffset(2026, 11, 27, 12, 0, 0, TimeSpan.Zero),
            GameStatus.Playing,
            "Switch");

        db.UserGames.AddRange(e1, e2, e3, l1, b1);
        db.GameSessions.AddRange(
            GameSession.Create(mayra.Id, games[0].Id, 90, e1PlayedAt, e1Note, e1.GetActiveRun()?.Id),
            GameSession.Create(mayra.Id, games[2].Id, 120, e3PlayedAt, e3Note, e3.GetActiveRun()?.Id),
            GameSession.Create(lucas.Id, games[1].Id, 60, l1PlayedAt, l1Note, l1.GetActiveRun()?.Id));
        var seedFriendshipAt = new DateTimeOffset(2026, 11, 20, 12, 0, 0, TimeSpan.Zero);
        var seedFriendship = Friendship.CreatePending(mayra.Id, lucas.Id, seedFriendshipAt);
        seedFriendship.Accept(lucas.Id, seedFriendshipAt);
        db.Friendships.Add(seedFriendship);

        await db.SaveChangesAsync(ct);
    }

    public static async Task EnsureDevSeedPasswordAsync(
        AppDbContext db,
        Func<User, string> hashPassword,
        TimeProvider timeProvider,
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
            // O começo do e-mail nem sempre vale como username ("may+dev", "nome_sobrenome").
            var allowed = new string(normalizedEmail.Split('@')[0]
                .Where(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '-')
                .Take(User.MaxUsernameLength)
                .ToArray());
            var usernameBase = allowed.Length >= 3 ? allowed : "dev.seed";
            var now = timeProvider.GetUtcNow();
            user = User.Create(usernameBase, usernameBase, normalizedEmail, now);
            user.ConfirmEmail();
            user.CompleteOnboarding(now);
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
        bool isPublic)
    {
        var seedCreatedAt = new DateTimeOffset(2026, 11, 20, 12, 0, 0, TimeSpan.Zero);
        var user = User.Create(displayName, username, email, seedCreatedAt);
        typeof(User).GetProperty(nameof(User.Id))!.SetValue(user, id);
        user.UpdateProfile(
            displayName,
            "Diário de campanhas.",
            favoritePlatform,
            isProfilePublic: isPublic,
            updatedAtUtc: seedCreatedAt);
        user.ConfirmEmail();
        user.CompleteOnboarding(seedCreatedAt);
        return user;
    }
}
