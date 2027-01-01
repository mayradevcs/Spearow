namespace Application.Contracts;

public sealed record ProfileLayoutDto(
    IReadOnlyList<Guid> PinnedPlatinums,
    Guid? HighlightGameId,
    string? HighlightArtUrl,
    int HighlightArtPosition)
{
    public Guid? HeaderGameId { get; init; }

    public string? HeaderArtUrl { get; init; }

    public static ProfileLayoutDto Default { get; } = new([], null, null, 50);
}

public sealed record GameArtDto(string Url, string ThumbUrl);
