using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class DurationCatalogEntryConfiguration : IEntityTypeConfiguration<DurationCatalogEntry>
{
    public void Configure(EntityTypeBuilder<DurationCatalogEntry> builder)
    {
        builder.ToTable("DurationCatalogEntries");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedOnAdd();

        builder.Property(x => x.OriginalTitle)
            .IsRequired()
            .HasMaxLength(256);

        builder.Property(x => x.NormalizedTitle)
            .IsRequired()
            .HasMaxLength(256);

        builder.HasIndex(x => x.NormalizedTitle)
            .HasDatabaseName("IX_DurationCatalogEntries_NormalizedTitle");

        builder.Property(x => x.Developer)
            .HasMaxLength(256);
    }
}
