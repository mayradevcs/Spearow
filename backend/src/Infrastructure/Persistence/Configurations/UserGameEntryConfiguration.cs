using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class UserGameEntryConfiguration : IEntityTypeConfiguration<UserGameEntry>
{
    public void Configure(EntityTypeBuilder<UserGameEntry> builder)
    {
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();
        builder.Property(e => e.LastCheckpointNote).HasMaxLength(GameProgressLog.MaxCheckpointLength);

        builder.HasIndex(e => new { e.UserId, e.GameId }).IsUnique();

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(e => e.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.Game)
            .WithMany()
            .HasForeignKey(e => e.GameId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(e => e.Logs)
            .WithOne()
            .HasForeignKey(l => l.UserGameEntryId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(e => e.Logs).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
