using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class EmailCodeConfiguration : IEntityTypeConfiguration<EmailCode>
{
    public void Configure(EntityTypeBuilder<EmailCode> builder)
    {
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();
        builder.Property(c => c.CodeHashSha256).IsRequired();
        builder.Property(c => c.NewEmail).HasMaxLength(254);

        builder.HasIndex(c => new { c.UserId, c.Purpose });

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(c => c.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Property(x => x.FailedAttempts).IsConcurrencyToken();
        builder.Property(x => x.ConsumedAt).IsConcurrencyToken();
    }
}
