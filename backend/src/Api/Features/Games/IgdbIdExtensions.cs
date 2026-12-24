namespace Api.Features.Games;

internal static class IgdbIdExtensions
{
    /// <summary>IgdbId vem do banco como long: fora da faixa de int vira 0 (sem vínculo com a IGDB).</summary>
    public static int ToIgdbInt(this long igdbId) => igdbId is > 0 and <= int.MaxValue ? (int)igdbId : 0;
}
