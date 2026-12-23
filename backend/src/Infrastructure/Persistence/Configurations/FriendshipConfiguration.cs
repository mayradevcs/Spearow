using Domain.Entities;
using Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class FriendshipConfiguration : IEntityTypeConfiguration<Friendship>
{
    public void Configure(EntityTypeBuilder<Friendship> builder)
    {
        builder.ToTable(t => t.HasCheckConstraint(
            "CK_Friendships_NoSelfFriendship",
            "\"RequesterId\" <> \"AddresseeId\""));

        builder.HasKey(f => f.Id);
        builder.Property(f => f.Id).ValueGeneratedNever();

        builder.Property(f => f.Status)
            .IsRequired()
            .HasDefaultValue(FriendshipStatus.Pending);

        builder.Property(f => f.CreatedAtUtc)
            .IsRequired()
            .HasDefaultValue(default(DateTimeOffset));

        builder.Property(f => f.RespondedAtUtc);

        builder.HasIndex(f => new { f.RequesterId, f.AddresseeId }).IsUnique();
        builder.HasIndex(f => new { f.AddresseeId, f.Status });

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(f => f.RequesterId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(f => f.AddresseeId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
