using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class SanctionConfiguration : IEntityTypeConfiguration<Sanction>
{
    public void Configure(EntityTypeBuilder<Sanction> builder)
    {
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();
        builder.Property(s => s.Reason).HasMaxLength(Sanction.MaxReasonLength);
        builder.Ignore(s => s.IsAutomatic);
        builder.HasIndex(s => s.UserId);
        builder.HasIndex(s => s.EmailHash);
    }
}

public sealed class StaffNoteConfiguration : IEntityTypeConfiguration<StaffNote>
{
    public void Configure(EntityTypeBuilder<StaffNote> builder)
    {
        builder.HasKey(n => n.Id);
        builder.Property(n => n.Id).ValueGeneratedNever();
        builder.Property(n => n.Text).HasMaxLength(StaffNote.MaxSystemLength);
        builder.HasIndex(n => n.UserId);
    }
}

public sealed class SignupBlockConfiguration : IEntityTypeConfiguration<SignupBlock>
{
    public void Configure(EntityTypeBuilder<SignupBlock> builder)
    {
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Id).ValueGeneratedNever();
        builder.HasIndex(b => b.Hash);
    }
}

public sealed class ModerationLogConfiguration : IEntityTypeConfiguration<ModerationLogEntry>
{
    public void Configure(EntityTypeBuilder<ModerationLogEntry> builder)
    {
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();
        builder.HasIndex(l => l.CreatedAtUtc);
    }
}

public sealed class BlockedTermConfiguration : IEntityTypeConfiguration<BlockedTerm>
{
    public void Configure(EntityTypeBuilder<BlockedTerm> builder)
    {
        builder.HasKey(t => t.Term);
        builder.Property(t => t.Term).HasMaxLength(Domain.Services.BlockedWords.MaxTermLength);
    }
}

public sealed class GameSuggestionConfiguration : IEntityTypeConfiguration<GameSuggestion>
{
    public void Configure(EntityTypeBuilder<GameSuggestion> builder)
    {
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();
        builder.Property(s => s.Note).HasMaxLength(GameSuggestion.MaxNoteLength);
        builder.HasIndex(s => new { s.Status, s.GameId });
    }
}

public sealed class HomeHighlightConfiguration : IEntityTypeConfiguration<HomeHighlight>
{
    public void Configure(EntityTypeBuilder<HomeHighlight> builder)
    {
        builder.HasKey(h => h.Id);
        builder.Property(h => h.Id).ValueGeneratedNever();
    }
}

public sealed class UserSignalConfiguration : IEntityTypeConfiguration<UserSignal>
{
    public void Configure(EntityTypeBuilder<UserSignal> builder)
    {
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();
        builder.HasIndex(s => new { s.Kind, s.UserId });
        builder.HasIndex(s => new { s.Kind, s.Key });
    }
}
