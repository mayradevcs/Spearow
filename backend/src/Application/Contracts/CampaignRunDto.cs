using Domain.Enums;

namespace Application.Contracts;

public sealed record CampaignRunDto(
    Guid Id,
    string Platform,
    GameStatus Status,
    CompletionTier CompletionTier,
    int? CompletedYear,
    bool IsReplay,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? CompletedAtUtc = null,
    int TotalMinutes = 0);
