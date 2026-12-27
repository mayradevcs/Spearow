namespace Domain.Exceptions;

public class DomainException(string message, RefusedText? refused = null) : Exception(message)
{
    /// <summary>Preenchido quando a lista de palavras recusou o texto.</summary>
    public RefusedText? Refused { get; } = refused;
}

/// <summary>O que foi tentado, para a equipe avaliar.</summary>
public sealed record RefusedText(string Field, string Text, string Word);
