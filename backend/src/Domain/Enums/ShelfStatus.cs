namespace Domain.Enums;

public enum ShelfStatus
{
    JogandoAgora = 0,
    QueroJogar = 1,
    Finalizados = 2,
    Abandonados = 3,
    Pausados = 4
}

public static class ShelfStatusExtensions
{
    public static string ToSlug(this ShelfStatus status) => status switch
    {
        ShelfStatus.JogandoAgora => "jogando-agora",
        ShelfStatus.QueroJogar => "quero-jogar",
        ShelfStatus.Finalizados => "finalizados",
        ShelfStatus.Abandonados => "abandonados",
        ShelfStatus.Pausados => "pausados",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    public static bool TryFromSlug(string slug, out ShelfStatus status)
    {
        switch (slug.Trim().ToLowerInvariant())
        {
            case "jogando-agora":
                status = ShelfStatus.JogandoAgora;
                return true;
            case "quero-jogar":
                status = ShelfStatus.QueroJogar;
                return true;
            case "finalizados":
            case "zerados":
                status = ShelfStatus.Finalizados;
                return true;
            case "abandonados":
                status = ShelfStatus.Abandonados;
                return true;
            case "pausados":
            case "pausado":
                status = ShelfStatus.Pausados;
                return true;
            default:
                status = default;
                return false;
        }
    }
}
