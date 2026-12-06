using System.Text.Json;
using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Infrastructure.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Game> Games => Set<Game>();
    public DbSet<UserGameEntry> UserGameEntries => Set<UserGameEntry>();
    public DbSet<GameProgressLog> GameProgressLogs => Set<GameProgressLog>();
    public DbSet<Friendship> Friendships => Set<Friendship>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<EmailVerificationToken> EmailVerificationTokens => Set<EmailVerificationToken>();

    public async Task InitializeSqlitePragmasAsync(CancellationToken ct = default)
    {
        if (!Database.IsSqlite()) return;
        await Database.ExecuteSqlRawAsync("PRAGMA journal_mode = WAL;", ct);
        await Database.ExecuteSqlRawAsync("PRAGMA synchronous = NORMAL;", ct);
        await Database.ExecuteSqlRawAsync("PRAGMA busy_timeout = 5000;", ct);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var listComparer = new ValueComparer<List<string>>(
            (c1, c2) => c1 != null && c2 != null && c1.SequenceEqual(c2),
            c => c.Aggregate(0, (a, v) => HashCode.Combine(a, v.GetHashCode())),
            c => c.ToList());

        modelBuilder.Entity<User>(b =>
        {
            b.HasKey(u => u.Id);
            b.Property(u => u.Id).ValueGeneratedNever();
            b.HasIndex(u => u.Username).IsUnique();
            b.HasIndex(u => u.Email).IsUnique();
        });

        modelBuilder.Entity<Game>(b =>
        {
            b.HasKey(g => g.Id);
            b.Property(g => g.Id).ValueGeneratedNever();
            b.HasIndex(g => g.IgdbId).IsUnique();
            b.Property(g => g.Genres)
                .HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>())
                .Metadata.SetValueComparer(listComparer);
            b.Property(g => g.OfficialPlatforms)
                .HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>())
                .Metadata.SetValueComparer(listComparer);
        });

        modelBuilder.Entity<UserGameEntry>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedNever();
            b.HasIndex(e => new { e.UserId, e.GameId }).IsUnique();
            b.HasMany(e => e.Logs)
                .WithOne()
                .HasForeignKey(l => l.UserGameEntryId)
                .OnDelete(DeleteBehavior.Cascade);
            b.Navigation(e => e.Logs).UsePropertyAccessMode(PropertyAccessMode.Field);
        });

        modelBuilder.Entity<GameProgressLog>(b =>
        {
            b.HasKey(l => l.Id);
            b.Property(l => l.Id).ValueGeneratedNever();
            b.HasIndex(l => l.UserId);
        });

        modelBuilder.Entity<Friendship>(b =>
        {
            b.HasKey(f => f.Id);
            b.Property(f => f.Id).ValueGeneratedNever();
            b.HasIndex(f => new { f.PlayerId, f.FriendId }).IsUnique();
        });

        modelBuilder.Entity<RefreshToken>(b =>
        {
            b.HasKey(r => r.Id);
            b.Property(r => r.Id).ValueGeneratedNever();
            b.HasIndex(r => r.TokenHashSha256).IsUnique();
            b.HasIndex(r => r.UserId);
        });

        modelBuilder.Entity<EmailVerificationToken>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedNever();
            b.HasIndex(e => e.TokenHashSha256).IsUnique();
            b.HasIndex(e => e.UserId);
        });
    }
}
