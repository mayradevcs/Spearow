using System.Data.Common;
using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Infrastructure.Data;

public sealed class SqlitePragmaConnectionInterceptor : DbConnectionInterceptor
{
    private const string PerConnectionPragmasSql =
        "PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;";

    public static SqlitePragmaConnectionInterceptor Instance { get; } = new();

    private SqlitePragmaConnectionInterceptor() { }

    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
    {
        using var command = connection.CreateCommand();
        command.CommandText = PerConnectionPragmasSql;
        command.ExecuteNonQuery();
    }

    public override async Task ConnectionOpenedAsync(
        DbConnection connection,
        ConnectionEndEventData eventData,
        CancellationToken cancellationToken = default)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = PerConnectionPragmasSql;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Game> Games => Set<Game>();
    public DbSet<DurationCatalogEntry> DurationCatalogEntries => Set<DurationCatalogEntry>();
    public DbSet<UserGame> UserGames => Set<UserGame>();
    public DbSet<CampaignRun> CampaignRuns => Set<CampaignRun>();
    public DbSet<GameSession> GameSessions => Set<GameSession>();
    public DbSet<Friendship> Friendships => Set<Friendship>();
    public DbSet<FeedReaction> FeedReactions => Set<FeedReaction>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<EmailVerificationToken> EmailVerificationTokens => Set<EmailVerificationToken>();
    public DbSet<EmailCode> EmailCodes => Set<EmailCode>();
    public DbSet<KnownDevice> KnownDevices => Set<KnownDevice>();
    public DbSet<UserTwoFactor> UserTwoFactors => Set<UserTwoFactor>();
    public DbSet<Sanction> Sanctions => Set<Sanction>();
    public DbSet<StaffNote> StaffNotes => Set<StaffNote>();
    public DbSet<SignupBlock> SignupBlocks => Set<SignupBlock>();
    public DbSet<ModerationLogEntry> ModerationLog => Set<ModerationLogEntry>();
    public DbSet<BlockedTerm> BlockedTerms => Set<BlockedTerm>();
    public DbSet<GameSuggestion> GameSuggestions => Set<GameSuggestion>();
    public DbSet<HomeHighlight> HomeHighlights => Set<HomeHighlight>();
    public DbSet<UserSignal> UserSignals => Set<UserSignal>();
    public DbSet<Dlc> Dlcs => Set<Dlc>();

    public DbSet<IgnoredDlc> IgnoredDlcs => Set<IgnoredDlc>();

    public DbSet<PendingDlc> PendingDlcs => Set<PendingDlc>();
    public DbSet<GameRuling> GameRulings => Set<GameRuling>();
    public DbSet<RunDlc> RunDlcs => Set<RunDlc>();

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
