using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Domain.Services;

public static class GameEditionFilter
{
    public const string SpecialEditionRejectionMessage = "Edições especiais devem ser registradas no jogo base.";
    public const string DisallowedGameTypeRejectionMessage =
        "Apenas jogos principais, remakes, remasters, expansões e versões expandidas são permitidos no catálogo (add-ons, ports, bundles e mods não são permitidos).";


    private const string CommercialSuffixCore =
        "(?:limited|collector'?s|deluxe|special|ultimate|gold|goty|game\\s+of\\s+the\\s+year|day\\s+one|steelbook)\\s+edition";

    private static readonly Regex CommercialEditionSuffixRegex = new(
        $"(?:(?:^|[\\s:\\-\\u2013\\u2014/]){CommercialSuffixCore}|\\({CommercialSuffixCore}\\)|\\[{CommercialSuffixCore}\\])$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled | RegexOptions.CultureInvariant);

    public const string MultiplayerOnlyRejectionMessage =
        "O Spearow é de campanhas: jogos só multiplayer não entram.";

    public const int IgdbSinglePlayerMode = 1;
    public const int IgdbCooperativeMode = 3;

    public static bool IsAllowedIgdbGameType(int gameType) =>
        gameType is 0 or 2 or 4 or 8 or 9 or 10;

    /// <summary>Status da IGDB que ficam fora do catálogo: cancelado (6) e rumor (7).</summary>
    public static bool IsShelvedIgdbStatus(int? gameStatus) => gameStatus is 6 or 7;

    /// <summary>Campanha é jogada sozinho ou em cooperativo; só competitivo/online fica de fora.</summary>
    public static bool HasCampaignMode(IReadOnlyList<int> igdbGameModes) =>
        igdbGameModes.Contains(IgdbSinglePlayerMode) || igdbGameModes.Contains(IgdbCooperativeMode);

    public static bool IsCommercialEditionTitle(string? title)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            return false;
        }

        var normalized = title
            .Trim()
            .Replace('\u2018', '\'')
            .Replace('\u2019', '\'')
            .Replace('`', '\'')
            .Replace('\u00B4', '\'');

        return CommercialEditionSuffixRegex.IsMatch(normalized);
    }

    public static string NormalizeTitleKey(string? title)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            return string.Empty;
        }

        var decomposed = title.Trim().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        var pendingSpace = false;

        foreach (var ch in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
            {
                continue;
            }

            if (char.IsLetterOrDigit(ch))
            {
                if (pendingSpace && sb.Length > 0)
                {
                    sb.Append(' ');
                }
                sb.Append(char.ToLowerInvariant(ch));
                pendingSpace = false;
            }
            else if (sb.Length > 0)
            {
                pendingSpace = true;
            }
        }

        return sb.ToString();
    }
}
