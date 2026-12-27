using Domain.Exceptions;

namespace Domain.Entities;

public enum DlcKind
{
    /// <summary>Aparece dentro do jogo base, nunca como jogo solto.</summary>
    Campaign = 0,

    /// <summary>Expansão que se joga sem o original: card próprio no catálogo.</summary>
    Standalone = 1
}

/// <summary>Curadoria das DLCs da IGDB. A carga inicial só insere; o estado daí em diante é do banco.</summary>
public sealed class Dlc
{
    public const string NotAGameMessage =
        "Este item é uma DLC ou expansão e não entra como jogo separado.";
    public const int MaxNameLength = 200;
    public const int MaxCoverUrlLength = 300;

    private Dlc() { }

    public Guid Id { get; private set; }
    public long IgdbId { get; private set; }
    public long ParentIgdbId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public DlcKind Kind { get; private set; }
    public bool IsHidden { get; private set; }
    public string? CoverUrl { get; private set; }
    public int? ReleaseYear { get; private set; }
    /// <summary>Outras versões do jogo (remaster, remake) que também trazem esta DLC.</summary>
    public List<long> AlsoInIgdbIds { get; private set; } = [];

    public static Dlc Create(
        long igdbId,
        long parentIgdbId,
        string name,
        DlcKind kind,
        string? coverUrl = null,
        int? releaseYear = null,
        IEnumerable<long>? alsoIn = null)
    {
        if (igdbId <= 0 || parentIgdbId <= 0)
        {
            throw new DomainException("DLC precisa do id da IGDB e do jogo base.");
        }

        var cleanName = name?.Trim();
        if (string.IsNullOrEmpty(cleanName) || cleanName.Length > MaxNameLength)
        {
            throw new DomainException($"O nome da DLC deve ter de 1 a {MaxNameLength} caracteres.");
        }

        if (!Enum.IsDefined(kind))
        {
            throw new DomainException("Tipo de DLC inválido.");
        }

        var dlc = new Dlc
        {
            Id = Guid.CreateVersion7(),
            IgdbId = igdbId,
            ParentIgdbId = parentIgdbId,
            Name = cleanName,
            Kind = kind,
            CoverUrl = coverUrl,
            ReleaseYear = releaseYear
        };
        dlc.LinkVersions(alsoIn ?? []);
        return dlc;
    }

    public void LinkVersions(IEnumerable<long> igdbIds) =>
        AlsoInIgdbIds = igdbIds.Where(id => id > 0 && id != ParentIgdbId).Distinct().Order().ToList();

    public void Hide() => IsHidden = true;

    public void Show() => IsHidden = false;

    /// <summary>
    /// Se o item da IGDB aparece como jogo. Expansão (2 e 4) fora da curadoria fica oculta até alguém aprovar.
    /// </summary>
    public static bool ShowsAsGame(Dlc? entry, int? igdbGameType) =>
        entry is null
            ? igdbGameType is not (2 or 4)
            : entry is { Kind: DlcKind.Standalone, IsHidden: false };
}
