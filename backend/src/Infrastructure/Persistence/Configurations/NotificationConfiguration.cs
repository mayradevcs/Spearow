using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.HasKey(n => n.Id);
        builder.Property(n => n.Id).ValueGeneratedNever();

        builder.Property(n => n.RecipientUserId).IsRequired();
        builder.Property(n => n.ActorUserId).IsRequired();
        builder.Property(n => n.Type).IsRequired();
        builder.Property(n => n.ReferenceId).IsRequired();
        builder.Property(n => n.ReferenceKind).HasMaxLength(FeedReaction.MaxKeyLength);
        builder.Property(n => n.Message).HasMaxLength(Notification.MaxMessageLength);
        builder.Property(n => n.IsRead).IsRequired();
        builder.Property(n => n.CreatedAtUtc).IsRequired();

        builder.HasIndex(n => new { n.RecipientUserId, n.IsRead, n.CreatedAtUtc });
        builder.HasIndex(n => new { n.ReferenceId, n.Type });

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(n => n.RecipientUserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(n => n.ActorUserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
