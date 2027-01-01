using System.Text.Json;
using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id).ValueGeneratedNever();

        builder.Property(u => u.DisplayName).IsRequired();
        builder.Property(u => u.Username).IsRequired();
        builder.Property(u => u.NormalizedUsername).IsRequired();
        builder.Property(u => u.Email).IsRequired();
        builder.Property(u => u.NormalizedEmail).IsRequired();
        builder.Property(u => u.PasswordHash).IsRequired();
        builder.Property(u => u.AvatarUrl).HasMaxLength(200);
        builder.Property(u => u.BannerStyle).HasMaxLength(24).HasDefaultValue("ambient");
        builder.Property(u => u.FavoriteFranchiseSlug).HasMaxLength(160);
        builder.Property(u => u.FavoriteFranchiseName).HasMaxLength(160);
        builder.Property(u => u.OwnedPlatforms)
            .HasConversion(
                v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                v => string.IsNullOrWhiteSpace(v)
                    ? new List<string>()
                    : (JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>()))
            .Metadata.SetValueComparer(StringListValueComparer.Instance);
        builder.Property(u => u.IsProfilePublic).HasDefaultValue(true);
        builder.Property(u => u.IsListedInDiscover).HasDefaultValue(true).HasSentinel(true);
        builder.Property(u => u.ShowActivityToFriends).HasDefaultValue(true).HasSentinel(true);
        builder.Property(u => u.NotifyReactions).HasDefaultValue(true).HasSentinel(true);
        builder.Property(u => u.AllowFriendRequests).HasDefaultValue(true).HasSentinel(true);
        builder.Property(u => u.CreatedAtUtc).IsRequired();

        builder.HasIndex(u => u.NormalizedUsername).IsUnique();
        builder.HasIndex(u => u.NormalizedEmail).IsUnique();
    }
}
