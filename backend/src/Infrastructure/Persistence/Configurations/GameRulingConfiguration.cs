using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class GameRulingConfiguration : IEntityTypeConfiguration<GameRuling>
{
    public void Configure(EntityTypeBuilder<GameRuling> builder)
    {
        builder.ToTable("GameRulings");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Title).IsRequired().HasMaxLength(GameRuling.MaxTitleLength);
        builder.Property(x => x.UpdatedBy).IsRequired().HasMaxLength(User.MaxUsernameLength);

        builder.HasIndex(x => x.IgdbId).IsUnique();
    }
}
