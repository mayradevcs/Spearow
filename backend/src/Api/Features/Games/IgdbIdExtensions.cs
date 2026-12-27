namespace Api.Features.Games;

internal static class IgdbIdExtensions
{
    public static int ToIgdbInt(this long igdbId) => igdbId is > 0 and <= int.MaxValue ? (int)igdbId : 0;
}
