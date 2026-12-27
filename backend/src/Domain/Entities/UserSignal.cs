namespace Domain.Entities;

public enum SignalKind
{
    FriendRequestSent = 0,
    FriendRequestRefused = 1,
    Signup = 2,
    Report = 3,
    /// <summary>Denúncia de assunto grave: precisa de menos gente para silenciar.</summary>
    SeriousReport = 4
}

/// <summary>Marca de algo que só importa quando se repete. Vive poucos dias.</summary>
public sealed class UserSignal
{
    private UserSignal() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public SignalKind Kind { get; private set; }
    /// <summary>O que agrupa a contagem: hash do IP no cadastro, a pessoa denunciada na denúncia.</summary>
    public string? Key { get; private set; }
    public DateTimeOffset AtUtc { get; private set; }

    public static UserSignal Create(Guid userId, SignalKind kind, DateTimeOffset now, string? key = null) =>
        new() { Id = Guid.CreateVersion7(), UserId = userId, Kind = kind, Key = key, AtUtc = now.ToUniversalTime() };
}
