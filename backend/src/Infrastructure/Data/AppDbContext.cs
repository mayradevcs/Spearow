using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Infrastructure.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Game> Games => Set<Game>();
    public DbSet<DurationCatalogEntry> DurationCatalogEntries => Set<DurationCatalogEntry>();
    public DbSet<UserGame> UserGames => Set<UserGame>();
    public DbSet<CampaignRun> CampaignRuns => Set<CampaignRun>();
    public DbSet<GameSession> GameSessions => Set<GameSession>();
    public DbSet<UserGameEntry> UserGameEntries => Set<UserGameEntry>();
    public DbSet<GameProgressLog> GameProgressLogs => Set<GameProgressLog>();
    public DbSet<Friendship> Friendships => Set<Friendship>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<EmailVerificationToken> EmailVerificationTokens => Set<EmailVerificationToken>();

    public async Task InitializeSqlitePragmasAsync(CancellationToken ct = default)
    {
        if (!Database.IsSqlite()) return;
        await Database.ExecuteSqlRawAsync("PRAGMA journal_mode = WAL;", ct);
        await Database.ExecuteSqlRawAsync("PRAGMA foreign_keys = ON;", ct);
        await Database.ExecuteSqlRawAsync("PRAGMA synchronous = NORMAL;", ct);
        await Database.ExecuteSqlRawAsync("PRAGMA busy_timeout = 5000;", ct);
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTimeOffset>()
            .HaveConversion<DateTimeOffsetToBinaryConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
