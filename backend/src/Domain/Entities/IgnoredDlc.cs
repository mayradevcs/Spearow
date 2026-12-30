namespace Domain.Entities;

public sealed class IgnoredDlc
{
    private IgnoredDlc() { }

    public long IgdbId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static IgnoredDlc Create(long igdbId, DateTimeOffset now) => new() { IgdbId = igdbId, CreatedAtUtc = now };
}
