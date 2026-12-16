using Domain.Entities;
using Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class UserGameConfiguration : IEntityTypeConfiguration<UserGame>
{
    public void Configure(EntityTypeBuilder<UserGame> builder)
    {
        builder.HasKey(ug => ug.Id);
        builder.Property(ug => ug.Id).ValueGeneratedNever();
        builder.Property(ug => ug.CompletionTier)
            .IsRequired()
            .HasDefaultValue(CompletionTier.None);
        builder.Property(ug => ug.Platform)
            .IsRequired()
            .HasMaxLength(60)
            .HasDefaultValue("PC");
        builder.Property(ug => ug.PlayedPlatform)
            .HasMaxLength(UserGame.MaxPlayedPlatformLength);
        builder.Property(ug => ug.CompletionYear);
        builder.Property(ug => ug.LastCheckpointNote).HasMaxLength(UserGame.MaxCheckpointLength);

        builder.HasIndex(ug => new { ug.UserId, ug.GameId }).IsUnique();
        builder.HasIndex(ug => new { ug.UserId, ug.Status, ug.UpdatedAt })
            .IsDescending(false, false, true);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(ug => ug.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Game>()
            .WithMany()
            .HasForeignKey(ug => ug.GameId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(ug => ug.Runs)
            .WithOne()
            .HasForeignKey(r => r.UserGameId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(ug => ug.Runs).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
