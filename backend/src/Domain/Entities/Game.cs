namespace Domain.Entities;

public sealed partial class Game
{
    public const string GenericEmulatorPlatform = "Emulador";
    public const string GenericPortablePlatform = "Portátil";
    public static readonly IReadOnlyList<string> UniversalExecutionPlatforms =
    [
        "PC",
        GenericPortablePlatform,
        GenericEmulatorPlatform
    ];
    public const string UnreleasedGameStatusRejectionMessage =
        "Este jogo ainda não foi lançado. Jogos futuros só podem ser registrados como Quero Jogar.";

    private Game() { }

    public Guid Id { get; private set; }
    public long IgdbId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string CoverUrl { get; private set; } = string.Empty;
    public string? BannerUrl { get; private set; }
    public int ReleaseYear { get; private set; }
    public DateTimeOffset? FirstReleaseDate { get; private set; }
    public List<string> Genres { get; private set; } = [];
    public List<string> OfficialPlatforms { get; private set; } = [];
    public List<string> Themes { get; private set; } = [];
    public List<string> GameModes { get; private set; } = [];
    public bool HasSinglePlayerCampaign { get; private set; }
    public int? TimeToBeatHastilyMinutes { get; private set; }
    public int? TimeToBeatNormallyMinutes { get; private set; }
    public int? TimeToBeatCompletelyMinutes { get; private set; }
    public string? Summary { get; private set; }
    public string? Developer { get; private set; }
    public string? FranchiseSlug { get; private set; }
    public string? FranchiseName { get; private set; }
    public int? MainStoryMinutes { get; private set; }
    public int? ExplorerMinutes { get; private set; }
    public int? CompletionistMinutes { get; private set; }
    public string? DurationSource { get; private set; }
    public DateTimeOffset? DurationSyncedAtUtc { get; private set; }
}
