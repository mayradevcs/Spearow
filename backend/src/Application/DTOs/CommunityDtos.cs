namespace Application.DTOs;

public sealed record FriendActivityDto(
    Guid Id,
    string DisplayName,
    string Username,
    bool IsFriend,
    string CurrentGameTitle,
    string? CurrentGameGenre,
    int? CurrentGameProgressPct,
    int TodayMinutes,
    string LastActivityText);
