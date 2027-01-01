using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class FeedReactionConfiguration : IEntityTypeConfiguration<FeedReaction>
{
    public void Configure(EntityTypeBuilder<FeedReaction> builder)
    {
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();
        builder.Property(r => r.Action).IsRequired().HasMaxLength(FeedReaction.MaxKeyLength);
        builder.Property(r => r.Reaction).IsRequired().HasMaxLength(FeedReaction.MaxKeyLength);
        builder.HasIndex(r => new { r.UserId, r.ActivityId, r.Action }).IsUnique();
        builder.HasIndex(r => r.ActivityId);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
