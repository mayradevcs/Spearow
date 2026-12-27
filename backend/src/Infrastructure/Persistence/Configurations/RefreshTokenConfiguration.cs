using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();
        builder.Property(r => r.TokenHashSha256).IsRequired();
        builder.Property(r => r.UserAgent).HasMaxLength(300);

        builder.HasIndex(r => r.TokenHashSha256).IsUnique();
        builder.HasIndex(r => r.UserId);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Property(x => x.IsRotated).IsConcurrencyToken();
        builder.Property(x => x.RevokedAt).IsConcurrencyToken();
    }
}
