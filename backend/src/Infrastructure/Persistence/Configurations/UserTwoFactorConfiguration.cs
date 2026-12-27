using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class UserTwoFactorConfiguration : IEntityTypeConfiguration<UserTwoFactor>
{
    public void Configure(EntityTypeBuilder<UserTwoFactor> builder)
    {
        builder.ToTable("UserTwoFactors");

        builder.HasKey(x => x.UserId);
        builder.Property(x => x.UserId).ValueGeneratedNever();
        builder.Property(x => x.ProtectedSecret).IsRequired().HasMaxLength(200);
        builder.Property(x => x.Version).IsConcurrencyToken();
        builder.Ignore(x => x.IsEnabled);

        builder.HasOne<User>()
            .WithOne()
            .HasForeignKey<UserTwoFactor>(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
