using System.Text.Json;
using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        var listComparer = new ValueComparer<List<string>>(
            (c1, c2) => c1 != null && c2 != null && c1.SequenceEqual(c2),
            c => c.Aggregate(0, (a, v) => HashCode.Combine(a, v.GetHashCode())),
            c => c.ToList());

        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id).ValueGeneratedNever();

        builder.Property(u => u.DisplayName).IsRequired();
        builder.Property(u => u.Username).IsRequired();
        builder.Property(u => u.NormalizedUsername).IsRequired();
        builder.Property(u => u.Email).IsRequired();
        builder.Property(u => u.NormalizedEmail).IsRequired();
        builder.Property(u => u.PasswordHash).IsRequired();
        builder.Property(u => u.AvatarUrl).HasMaxLength(512000);
        builder.Property(u => u.GamerTitle).HasMaxLength(36);
        builder.Property(u => u.BannerStyle).HasMaxLength(24).HasDefaultValue("ambient");
        builder.Property(u => u.FavoriteFranchiseSlug).HasMaxLength(160);
        builder.Property(u => u.FavoriteFranchiseName).HasMaxLength(160);
        builder.Property(u => u.OwnedPlatforms)
            .HasConversion(
                v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                v => string.IsNullOrWhiteSpace(v)
                    ? new List<string>()
                    : (JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>()))
            .Metadata.SetValueComparer(listComparer);
        builder.Property(u => u.IsProfilePublic).HasDefaultValue(true);
        builder.Property(u => u.CreatedAtUtc).IsRequired();

        builder.HasIndex(u => u.NormalizedUsername).IsUnique();
        builder.HasIndex(u => u.NormalizedEmail).IsUnique();
    }
}
