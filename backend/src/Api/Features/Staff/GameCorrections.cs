using System.Globalization;
using Domain.Entities;
using Domain.Services;

namespace Api.Features.Staff;

internal static class GameCorrections
{
    public static string? CurrentValue(SuggestionField field, int? mainStory, int? explorer, int? completionist, string coverUrl, string? bannerUrl) =>
        field switch
        {
            SuggestionField.MainStory => mainStory?.ToString(CultureInfo.InvariantCulture),
            SuggestionField.Explorer => explorer?.ToString(CultureInfo.InvariantCulture),
            SuggestionField.Completionist => completionist?.ToString(CultureInfo.InvariantCulture),
            SuggestionField.Cover => coverUrl,
            SuggestionField.Banner => bannerUrl,
            _ => null
        };

    public static string? CurrentValue(SuggestionField field, Game game) =>
        CurrentValue(field, game.MainStoryMinutes, game.ExplorerMinutes, game.CompletionistMinutes, game.CoverUrl, game.BannerUrl);

    public static void Apply(Game game, IReadOnlyCollection<GameSuggestion> accepted, DateTimeOffset now)
    {
        int? Minutes(SuggestionField field, int? current) =>
            accepted.FirstOrDefault(s => s.Field == field) is { } s
                ? int.Parse(s.NewValue, CultureInfo.InvariantCulture)
                : current;

        IEnumerable<string> Platforms(SuggestionField field) =>
            accepted.Where(s => s.Field == field).Select(s => s.NewValue);

        if (accepted.Any(s => s.Field <= SuggestionField.Completionist))
        {
            game.SetManualDurations(
                Minutes(SuggestionField.MainStory, game.MainStoryMinutes),
                Minutes(SuggestionField.Explorer, game.ExplorerMinutes),
                Minutes(SuggestionField.Completionist, game.CompletionistMinutes),
                now);
        }

        if (accepted.Any(s => s.Field is SuggestionField.PlatformAdd or SuggestionField.PlatformRemove))
        {
            game.CorrectPlatforms(
                PlatformNormalizer.NormalizeLabels(game.OfficialPlatforms),
                Platforms(SuggestionField.PlatformAdd),
                Platforms(SuggestionField.PlatformRemove));
        }

        if (accepted.FirstOrDefault(s => s.Field == SuggestionField.Cover) is { } cover)
        {
            game.CorrectCover(cover.NewValue);
        }

        if (accepted.FirstOrDefault(s => s.Field == SuggestionField.Banner) is { } banner)
        {
            game.CorrectBanner(banner.NewValue);
        }
    }
}
