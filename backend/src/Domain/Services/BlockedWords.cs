using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Domain.Services;

/// <summary>
/// Palavras que não podem estar em username, nome de exibição ou bio, mesmo disfarçadas.
/// A lista em vigor fica no banco (o Dono edita); a embutida é o ponto de partida.
/// </summary>
public static partial class BlockedWords
{
    // Têm sentido comum numa frase ("o online rola bem"): só barram quando o texto é só a palavra.
    private static readonly string[] OnlyWhenAlone = ["rola", "piranha", "se mata", "cacete"];

    private const string SmallCaps = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ";
    private const string SmallCapsPlain = "abcdefghijklmnoprstuvwyz";

    public const int MaxTermLength = 40;

    private sealed record Pattern(string Term, Regex Whole, Regex? Anywhere);

    private static readonly Lazy<Pattern[]> Initial = new(() => Compile(InitialTerms()));
    private static volatile Pattern[]? _current;

    /// <summary>Passa a valer a lista dada.</summary>
    public static void Use(IEnumerable<string> terms) => _current = Compile(terms);

    /// <summary>Um termo que o filtro consegue ler: ao menos duas letras do alfabeto latino.</summary>
    public static bool IsValidTerm(string term) =>
        term.Length is >= 2 and <= MaxTermLength
        && !term.Contains('/')
        && Readings(term)[0].Count(char.IsAsciiLetter) >= 2;

    public static bool Contains(string text) => Find(text) is not null;

    /// <summary>O primeiro termo da lista que aparece no texto.</summary>
    public static string? Find(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        // Texto sem espaço é tratado como username: enfeite "xX...Xx" não conta e palavra longa vale grudada.
        var joined = !text.Trim().Any(char.IsWhiteSpace);
        var readings = Readings(text);
        if (joined)
        {
            readings = [.. readings, .. readings.Select(r => EdgeXs().Replace(r, string.Empty))];
        }

        return (_current ?? Initial.Value).FirstOrDefault(pattern => readings.Any(reading =>
            pattern.Whole.IsMatch(reading) || (joined && pattern.Anywhere?.IsMatch(reading) == true)))?.Term;
    }

    /// <summary>As formas de ler um texto disfarçado.</summary>
    private static List<string> Readings(string text)
    {
        var plain = new StringBuilder(text.Length);
        // NFKD antes de minúscula: letras enfeitadas maiúsculas só viram letra comum assim.
        foreach (var rune in text.Normalize(NormalizationForm.FormKD).EnumerateRunes())
        {
            var category = Rune.GetUnicodeCategory(rune);
            if (category is UnicodeCategory.NonSpacingMark or UnicodeCategory.SpacingCombiningMark
                or UnicodeCategory.EnclosingMark or UnicodeCategory.Format)
            {
                continue;
            }

            var smallCap = rune.IsBmp ? SmallCaps.IndexOf((char)rune.Value, StringComparison.Ordinal) : -1;
            if (smallCap >= 0) plain.Append(SmallCapsPlain[smallCap]);
            // Letras em quadrado ou círculo preto, que o NFKD não converte.
            else if (rune.Value is >= 0x1F150 and <= 0x1F169) plain.Append((char)('a' + rune.Value - 0x1F150));
            else if (rune.Value is >= 0x1F170 and <= 0x1F189) plain.Append((char)('a' + rune.Value - 0x1F170));
            else plain.Append(Rune.ToLowerInvariant(rune).ToString());
        }

        var start = BangBetweenLetters().Replace(plain.ToString(), "i");
        // "p*rra": o asterisco vale por qualquer vogal.
        string[] bases = StarBetweenLetters().IsMatch(start)
            ? [.. "aeiou".Select(vowel => StarBetweenLetters().Replace(start, vowel.ToString()))]
            : [start];

        return bases
            .SelectMany(b => new[]
            {
                DigitsAsLetters(b),
                // "p0rra123": os do fim são enfeite, o do meio é letra.
                DigitsAsLetters(TrailingDigits().Replace(b, string.Empty)),
                Digit().Replace(b, string.Empty),
                b.Replace('v', 'u')
            })
            .Select(OnlyWords)
            .Distinct()
            .ToList();
    }

    private static string DigitsAsLetters(string text) => string.Create(text.Length, text, static (span, source) =>
    {
        for (var i = 0; i < source.Length; i++)
        {
            span[i] = source[i] switch
            {
                '0' => 'o',
                '1' => 'i',
                '3' => 'e',
                '4' or '@' => 'a',
                '5' or '$' => 's',
                '6' or '9' => 'g',
                '7' => 't',
                '8' => 'b',
                var other => other
            };
        }
    });

    // "p u t a" e "p.u.t.a" voltam a ser uma palavra só.
    private static string OnlyWords(string text) =>
        SpacedLetter().Replace(NotLetter().Replace(text, " ").Trim(), "$1");

    public static IReadOnlyList<string> InitialTerms()
    {
        using var stream = typeof(BlockedWords).Assembly.GetManifestResourceStream("Domain.blocked-words.txt")
            ?? throw new InvalidOperationException("Lista de palavras não embutida no assembly.");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd()
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    }

    private static Pattern[] Compile(IEnumerable<string> terms) =>
        terms
            .Select(word =>
            {
                var letters = Readings(word)[0];
                var body = Expression(letters);
                var whole = OnlyWhenAlone.Contains(word) ? $"^{body}$" : $"(?:^| ){body}(?: |$)";
                var anywhere = letters.Replace(" ", string.Empty).Length >= 6 ? new Regex(body, RegexOptions.CultureInvariant) : null;
                return new Pattern(word, new Regex(whole, RegexOptions.CultureInvariant), anywhere);
            })
            .ToArray();

    /// <summary>Letras repetidas, plural e, em palavra de 5 letras ou mais, diminutivo.</summary>
    private static string Expression(string word)
    {
        static string Repeated(string text) => string.Concat(text.Select(c => c == ' ' ? " *" : $"{c}+"));

        var whole = $"{Repeated(word)}(?:s+)?";
        var last = word[^1];
        return word.Length >= 5 && last is 'a' or 'o'
            ? $"(?:{whole}|{Repeated(word[..^1])}z?i+n+h+{last}+s*)"
            : whole;
    }

    [GeneratedRegex("(?<=[a-z])[!|](?=[a-z])")]
    private static partial Regex BangBetweenLetters();

    [GeneratedRegex(@"(?<=[a-z])\*+(?=[a-z])")]
    private static partial Regex StarBetweenLetters();

    [GeneratedRegex(@"\d")]
    private static partial Regex Digit();

    [GeneratedRegex(@"\d+(?![\d\p{L}])")]
    private static partial Regex TrailingDigits();

    [GeneratedRegex("[^a-z]+")]
    private static partial Regex NotLetter();

    [GeneratedRegex(@"\b([a-z]) (?=[a-z]\b)")]
    private static partial Regex SpacedLetter();

    [GeneratedRegex("^x{2,}|x{2,}$")]
    private static partial Regex EdgeXs();
}
