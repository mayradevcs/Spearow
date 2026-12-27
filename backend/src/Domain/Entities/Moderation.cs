using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

/// <summary>
/// Advertência, silêncio, bloqueio ou banimento. Nada é apagado: retirar só marca a data.
/// Sobrevive à exclusão da conta pelo hash do e-mail.
/// </summary>
public sealed class Sanction
{
    public const int MaxReasonLength = 300;

    private Sanction() { }

    public Guid Id { get; private set; }
    public Guid? UserId { get; private set; }
    public string EmailHash { get; private set; } = string.Empty;
    public string Username { get; private set; } = string.Empty;
    public SanctionKind Kind { get; private set; }
    public string Reason { get; private set; } = string.Empty;
    public string ActorUsername { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? EndsAtUtc { get; private set; }
    public DateTimeOffset? LiftedAtUtc { get; private set; }
    public string? LiftedByUsername { get; private set; }
    public DateTimeOffset? SeenAtUtc { get; private set; }

    public static Sanction Create(
        Guid userId,
        string emailHash,
        string username,
        SanctionKind kind,
        string reason,
        string actorUsername,
        DateTimeOffset now,
        int? silenceDays = null)
    {
        var clean = reason?.Trim() ?? string.Empty;
        if (clean.Length is 0 or > MaxReasonLength)
        {
            throw new DomainException($"Escreva o motivo, com até {MaxReasonLength} caracteres.");
        }

        return new Sanction
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            EmailHash = emailHash,
            Username = username,
            Kind = kind,
            Reason = clean,
            ActorUsername = actorUsername,
            CreatedAtUtc = now.ToUniversalTime(),
            EndsAtUtc = kind == SanctionKind.Silence ? now.ToUniversalTime().AddDays(silenceDays ?? 7) : null
        };
    }

    /// <summary>Silêncio curto que o site aplica sozinho, até a equipe olhar.</summary>
    public static Sanction AutomaticSilence(
        Guid userId, string emailHash, string username, string reason, DateTimeOffset now, TimeSpan duration)
    {
        var sanction = Create(userId, emailHash, username, SanctionKind.Silence, reason, StaffNote.SystemAuthor, now);
        sanction.EndsAtUtc = sanction.CreatedAtUtc + duration;
        return sanction;
    }

    public bool IsAutomatic => ActorUsername == StaffNote.SystemAuthor;

    public void Lift(string actorUsername, DateTimeOffset now)
    {
        LiftedAtUtc = now.ToUniversalTime();
        LiftedByUsername = actorUsername;
    }

    public void MarkSeen(DateTimeOffset now) => SeenAtUtc ??= now.ToUniversalTime();

    /// <summary>A conta foi apagada: a punição fica presa só ao e-mail.</summary>
    public void Detach(string currentEmailHash)
    {
        UserId = null;
        EmailHash = currentEmailHash;
    }

    /// <summary>O mesmo e-mail voltou a ter conta.</summary>
    public void Attach(Guid userId) => UserId = userId;
}

/// <summary>Recado interno da equipe sobre alguém. A própria pessoa nunca vê.</summary>
public sealed class StaffNote
{
    public const int MaxLength = 300;
    public const string SystemAuthor = "Sistema";
    /// <summary>A observação automática carrega o texto recusado inteiro.</summary>
    public const int MaxSystemLength = 400;

    private StaffNote() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string AuthorUsername { get; private set; } = string.Empty;
    public string Text { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static StaffNote FromSystem(Guid userId, string text, DateTimeOffset now) => new()
    {
        Id = Guid.CreateVersion7(),
        UserId = userId,
        AuthorUsername = SystemAuthor,
        Text = text.Length <= MaxSystemLength ? text : text[..MaxSystemLength],
        CreatedAtUtc = now.ToUniversalTime()
    };

    public static StaffNote Create(Guid userId, string authorUsername, string text, DateTimeOffset now)
    {
        var clean = text?.Trim() ?? string.Empty;
        if (clean.Length is 0 or > MaxLength)
        {
            throw new DomainException($"A observação precisa ter até {MaxLength} caracteres.");
        }

        return new StaffNote
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            AuthorUsername = authorUsername,
            Text = clean,
            CreatedAtUtc = now.ToUniversalTime()
        };
    }
}

public enum SignupBlockKind
{
    Device = 0,
    Ip = 1
}

/// <summary>Navegador ou IP de quem foi banido: não cria conta nova. Guarda só o hash.</summary>
public sealed class SignupBlock
{
    private SignupBlock() { }

    public Guid Id { get; private set; }
    public Guid SanctionId { get; private set; }
    public SignupBlockKind Kind { get; private set; }
    public string Hash { get; private set; } = string.Empty;
    public DateTimeOffset? UntilUtc { get; private set; }

    public static SignupBlock Create(Guid sanctionId, SignupBlockKind kind, string hash, DateTimeOffset? until = null) =>
        new() { Id = Guid.CreateVersion7(), SanctionId = sanctionId, Kind = kind, Hash = hash, UntilUtc = until?.ToUniversalTime() };
}

/// <summary>O que a equipe fez, e quem fez.</summary>
public sealed class ModerationLogEntry
{
    private ModerationLogEntry() { }

    public Guid Id { get; private set; }
    public string ActorUsername { get; private set; } = string.Empty;
    public string Action { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static ModerationLogEntry Create(string actorUsername, string action, DateTimeOffset now) =>
        new() { Id = Guid.CreateVersion7(), ActorUsername = actorUsername, Action = action, CreatedAtUtc = now.ToUniversalTime() };
}

/// <summary>Um termo da lista de palavras que o site não aceita.</summary>
public sealed class BlockedTerm
{
    private BlockedTerm() { }

    public string Term { get; private set; } = string.Empty;

    public static BlockedTerm Create(string term) => new() { Term = term };
}
