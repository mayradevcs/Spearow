using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class DlcConfiguration : IEntityTypeConfiguration<Dlc>
{
    public void Configure(EntityTypeBuilder<Dlc> builder)
    {
        builder.ToTable("Dlcs");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Name).IsRequired().HasMaxLength(Dlc.MaxNameLength);
        builder.Property(x => x.CoverUrl).HasMaxLength(Dlc.MaxCoverUrlLength);

        builder.HasIndex(x => x.IgdbId).IsUnique();
        builder.HasIndex(x => x.ParentIgdbId);
    }
}
