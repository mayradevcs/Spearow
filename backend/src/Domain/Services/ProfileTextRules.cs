using System.Text;
using System.Text.RegularExpressions;

namespace Domain.Services;

/// <summary>
/// Quais caracteres o nome de exibição e a bio aceitam. É uma lista do que entra:
/// o resto (outros alfabetos, invisíveis, marcas soltas) fica de fora sem precisar ser listado.
/// </summary>
public static partial class ProfileTextRules
{
    private const string Portuguese = "áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ";
    private const string SmallCaps = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ";
    // Letras "matemáticas" que o Unicode guarda fora do bloco principal.
    private const string LetterlikeSymbols = "ℂℊℋℌℍℎℐℑℒℓℕℙℚℛℜℝℤℨℬℭℯℰℱℳℴ";

    /// <summary>Nome em NFC, sem espaços sobrando.</summary>
    public static string CleanDisplayName(string? raw) => RepeatedSpaces().Replace(Compose(raw), " ");

    public static string CleanBio(string? raw) => Compose(raw);

    public static bool IsAllowedDisplayName(string name) =>
        name.EnumerateRunes().All(r => IsLetterOrDigit(r) || r.Value is ' ' or '.' or '-')
        && name.EnumerateRunes().Any(IsLetterOrDigit);

    public static bool IsAllowedBio(string bio)
    {
        var runes = bio.EnumerateRunes().ToArray();
        for (var i = 0; i < runes.Length; i++)
        {
            var rune = runes[i];
            // O "juntador" só vale dentro de um emoji composto; solto, seria um caractere invisível.
            if (rune.Value == 0x200D)
            {
                if (i == 0 || i == runes.Length - 1 || !IsEmojiPart(runes[i - 1]) || !IsEmoji(runes[i + 1])) return false;
                continue;
            }

            if (!IsLetterOrDigit(rune) && !IsSymbol(rune) && !IsEmojiPart(rune)) return false;
        }

        return true;
    }

    // Texto quebrado (metade de um par) faria o Normalize lançar exceção; vira um caractere recusado.
    private static string Compose(string? raw)
    {
        var text = new StringBuilder();
        foreach (var rune in (raw ?? string.Empty).EnumerateRunes()) text.Append(rune.ToString());
        return text.ToString().Normalize(NormalizationForm.FormC).Trim();
    }

    private static bool IsLetterOrDigit(Rune rune)
    {
        var c = rune.Value;
        if (c is >= 'a' and <= 'z' or >= 'A' and <= 'Z' or >= '0' and <= '9') return true;
        if (rune.IsBmp && (Portuguese + SmallCaps + LetterlikeSymbols).Contains((char)c)) return true;

        return c is
            // Japonês: hiragana, katakana e ideogramas.
            >= 0x3041 and <= 0x309F or >= 0x30A1 and <= 0x30FA or >= 0x30FC and <= 0x30FF
            or >= 0x31F0 and <= 0x31FF or >= 0xFF66 and <= 0xFF9F or 0x3005
            or >= 0x3400 and <= 0x4DBF or >= 0x4E00 and <= 0x9FFF or >= 0xF900 and <= 0xFAFF or >= 0x20000 and <= 0x2EBEF
            // Coreano, sem os "preenchimentos" invisíveis (U+115F, U+1160, U+3164, U+FFA0).
            or >= 0x1100 and <= 0x115E or >= 0x1161 and <= 0x11FF or >= 0x3131 and <= 0x3163
            or >= 0x3165 and <= 0x318E or >= 0xAC00 and <= 0xD7A3 or >= 0xFFA1 and <= 0xFFDC
            // Letras enfeitadas copiadas de sites.
            or >= 0x1D400 and <= 0x1D7FF or >= 0x24B6 and <= 0x24E9 or >= 0x1F130 and <= 0x1F189
            or >= 0xFF10 and <= 0xFF19 or >= 0xFF21 and <= 0xFF3A or >= 0xFF41 and <= 0xFF5A;
    }

    /// <summary>Caracteres especiais, permitidos só na bio.</summary>
    private static bool IsSymbol(Rune rune) => rune.Value is
        '\n' or '\r' or '\t' or >= 0x20 and <= 0x7E or >= 0xA0 and <= 0xBF or 0xD7 or 0xF7 or 0x20AC
        or >= 0x2010 and <= 0x2027 or >= 0x2030 and <= 0x203A
        or >= 0x3000 and <= 0x301F or 0x30FB or >= 0xFF01 and <= 0xFF0F or >= 0xFF1A and <= 0xFF20;

    private static bool IsEmoji(Rune rune) => rune.Value is
        0xA9 or 0xAE or 0x203C or 0x2049 or 0x2122
        or >= 0x2190 and <= 0x27FF or >= 0x2900 and <= 0x2BFF
        or 0x3030 or 0x303D or 0x3297 or 0x3299 or >= 0x1F000 and <= 0x1FAFF;

    // Emoji, variação de estilo, tom de pele (já no bloco), tecla numérica e bandeiras regionais.
    private static bool IsEmojiPart(Rune rune) =>
        IsEmoji(rune) || rune.Value is 0xFE0E or 0xFE0F or 0x20E3 or >= 0xE0020 and <= 0xE007F;

    [GeneratedRegex(" {2,}")]
    private static partial Regex RepeatedSpaces();
}
