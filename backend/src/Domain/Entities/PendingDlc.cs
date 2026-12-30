namespace Domain.Entities;

public sealed class PendingDlc
{
    private PendingDlc() { }

    public long IgdbId { get; private set; }
    public long ParentIgdbId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public DlcKind Kind { get; private set; }
    public string? CoverUrl { get; private set; }
    public int? ReleaseYear { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static PendingDlc Create(
        long igdbId, long parentIgdbId, string name, DlcKind kind, string? coverUrl, int? releaseYear, DateTimeOffset now) =>
        new()
        {
            IgdbId = igdbId,
            ParentIgdbId = parentIgdbId,
            Name = Dlc.FitName(name),
            Kind = kind,
            CoverUrl = coverUrl,
            ReleaseYear = releaseYear,
            CreatedAtUtc = now
        };

    public Dlc Approve() => Dlc.Create(IgdbId, ParentIgdbId, Name, Kind, CoverUrl, ReleaseYear);
}
