using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class RunDlcConfiguration : IEntityTypeConfiguration<RunDlc>
{
    public void Configure(EntityTypeBuilder<RunDlc> builder)
    {
        builder.ToTable("RunDlcs");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Status).IsRequired();

        builder.HasIndex(x => new { x.CampaignRunId, x.DlcId }).IsUnique();

        builder.HasOne<CampaignRun>()
            .WithMany()
            .HasForeignKey(x => x.CampaignRunId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Dlc>()
            .WithMany()
            .HasForeignKey(x => x.DlcId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
