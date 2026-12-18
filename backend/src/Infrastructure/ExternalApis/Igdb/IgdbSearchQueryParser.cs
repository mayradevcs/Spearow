using System.Text.RegularExpressions;

namespace Infrastructure.ExternalApis.Igdb;

public readonly record struct ParsedIgdbSearchQuery(
    string RawTerm,
    string CleanedTerm,
    bool HasRemakeIntent,
    bool HasRemasterIntent);

public static partial class IgdbSearchQueryParser
{
    private static readonly Regex RemakeWordRegex = new(
        @"\bremake\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex RemasterWordRegex = new(
        @"\bremaster(?:ed)?\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex ModifierWordRegex = new(
        @"\b(?:remake|remaster(?:ed)?)\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex EmptyBracketsRegex = new(
        @"\(\s*\)|\[\s*\]",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex MultiWhitespaceRegex = new(
        @"\s+",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly char[] ResidualEdgeChars = [' ', ':', '-', '\u2013', '\u2014', '/'];

    public static ParsedIgdbSearchQuery Parse(string? rawQuery)
    {
        var trimmed = (rawQuery ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return new ParsedIgdbSearchQuery(string.Empty, string.Empty, false, false);
        }

        var hasRemake = RemakeWordRegex.IsMatch(trimmed);
        var hasRemaster = RemasterWordRegex.IsMatch(trimmed);

        if (!hasRemake && !hasRemaster)
        {
            return new ParsedIgdbSearchQuery(trimmed, trimmed, false, false);
        }

        var cleaned = ModifierWordRegex.Replace(trimmed, " ");
        cleaned = EmptyBracketsRegex.Replace(cleaned, " ");
        cleaned = MultiWhitespaceRegex.Replace(cleaned, " ").Trim(ResidualEdgeChars);

        if (string.IsNullOrWhiteSpace(cleaned))
        {
            cleaned = trimmed;
        }

        return new ParsedIgdbSearchQuery(trimmed, cleaned, hasRemake, hasRemaster);
    }
}
