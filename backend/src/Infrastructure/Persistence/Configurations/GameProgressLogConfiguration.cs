using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class GameProgressLogConfiguration : IEntityTypeConfiguration<GameProgressLog>
{
    public void Configure(EntityTypeBuilder<GameProgressLog> builder)
    {
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();
        builder.Property(l => l.Note).HasMaxLength(GameProgressLog.MaxCheckpointLength);

        builder.HasIndex(l => l.UserId);
    }
}
