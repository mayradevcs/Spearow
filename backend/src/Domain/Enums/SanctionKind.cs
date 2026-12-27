namespace Domain.Enums;

/// <summary>Do mais leve ao mais pesado. O número vai para o banco: não reordene.</summary>
public enum SanctionKind
{
    Warning = 0,
    Silence = 1,
    Block = 2,
    Ban = 3
}
