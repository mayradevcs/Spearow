using Domain.Entities;
using Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class CampaignRunConfiguration : IEntityTypeConfiguration<CampaignRun>
{
    public void Configure(EntityTypeBuilder<CampaignRun> builder)
    {
        builder.ToTable("CampaignRuns");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();

        builder.Property(r => r.Platform)
            .IsRequired()
            .HasMaxLength(CampaignRun.MaxPlatformLength)
            .UseCollation("NOCASE");

        builder.Property(r => r.Status)
            .IsRequired();

        builder.Property(r => r.CompletionTier)
            .IsRequired()
            .HasDefaultValue(CompletionTier.None);

        builder.Property(r => r.CompletedYear);

        builder.Property(r => r.IsReplay)
            .IsRequired()
            .HasDefaultValue(false);

        builder.Property(r => r.CreatedAtUtc)
            .IsRequired();

        builder.Property(r => r.CompletedAtUtc);

        builder.Property(r => r.XpAwarded);

        builder.HasIndex(r => new { r.UserGameId, r.Platform });
        builder.HasIndex(r => new { r.UserGameId, r.CreatedAtUtc });
    }
}
