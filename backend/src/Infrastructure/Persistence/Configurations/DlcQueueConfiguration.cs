using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class IgnoredDlcConfiguration : IEntityTypeConfiguration<IgnoredDlc>
{
    public void Configure(EntityTypeBuilder<IgnoredDlc> builder)
    {
        builder.ToTable("IgnoredDlcs");
        builder.HasKey(x => x.IgdbId);
        builder.Property(x => x.IgdbId).ValueGeneratedNever();
    }
}

public sealed class PendingDlcConfiguration : IEntityTypeConfiguration<PendingDlc>
{
    public void Configure(EntityTypeBuilder<PendingDlc> builder)
    {
        builder.ToTable("PendingDlcs");
        builder.HasKey(x => x.IgdbId);
        builder.Property(x => x.IgdbId).ValueGeneratedNever();
        builder.Property(x => x.Name).IsRequired().HasMaxLength(Dlc.MaxNameLength);
        builder.Property(x => x.CoverUrl).HasMaxLength(Dlc.MaxCoverUrlLength);
    }
}
