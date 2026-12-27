namespace Domain.Exceptions;

public class DomainException(string message, RefusedText? refused = null) : Exception(message)
{
    public RefusedText? Refused { get; } = refused;
}

public sealed record RefusedText(string Field, string Text, string Word);
