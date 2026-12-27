using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class GameSessionConfiguration : IEntityTypeConfiguration<GameSession>
{
    public void Configure(EntityTypeBuilder<GameSession> builder)
    {
        builder.ToTable(t => t.HasCheckConstraint(
            "CK_GameSessions_DurationMinutes",
            $"\"DurationMinutes\" >= {GameSession.MinDurationMinutes} AND \"DurationMinutes\" <= {GameSession.MaxDurationMinutes}"));

        builder.HasKey(gs => gs.Id);
        builder.Property(gs => gs.Id).ValueGeneratedNever();
        builder.Property(gs => gs.CampaignRunId);
        builder.Property(gs => gs.CheckpointNote).HasMaxLength(GameSession.MaxCheckpointLength);

        builder.HasIndex(gs => gs.PlayedAt).IsDescending();
        builder.HasIndex(gs => new { gs.UserId, gs.PlayedAt }).IsDescending(false, true);
        builder.HasIndex(gs => new { gs.UserId, gs.GameId, gs.PlayedAt });
        builder.HasIndex(gs => gs.CampaignRunId);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(gs => gs.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Game>()
            .WithMany()
            .HasForeignKey(gs => gs.GameId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Dlc>()
            .WithMany()
            .HasForeignKey(gs => gs.DlcId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne<CampaignRun>()
            .WithMany()
            .HasForeignKey(gs => gs.CampaignRunId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
