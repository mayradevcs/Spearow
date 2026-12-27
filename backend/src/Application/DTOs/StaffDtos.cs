using System.ComponentModel.DataAnnotations;

namespace Application.DTOs;

public sealed record SanctionDto(
    Guid Id,
    string Kind,
    string Reason,
    string ActorUsername,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? EndsAtUtc,
    DateTimeOffset? LiftedAtUtc,
    string? LiftedByUsername);

public sealed record StaffNoteDto(Guid Id, string Username, string Text, string AuthorUsername, DateTimeOffset CreatedAtUtc);

public sealed record StaffPersonDto(
    string Username,
    string DisplayName,
    string? AvatarUrl,
    string Role,
    int GamesCount,
    SanctionDto? Sanction,
    bool HasNotes,
    bool AccountDeleted = false);

public sealed record StaffPeopleDto(IReadOnlyList<StaffPersonDto> Items, IReadOnlyDictionary<string, int> Counts);

/// <summary>Uma pessoa vista pela equipe. As listas "Can*" dizem o que quem pediu pode fazer.</summary>
public sealed record StaffPersonDetailDto(
    StaffPersonDto Person,
    string? Bio,
    int CompletedCount,
    int FriendsCount,
    DateTimeOffset CreatedAtUtc,
    IReadOnlyList<SanctionDto> History,
    IReadOnlyList<StaffNoteDto> Notes,
    IReadOnlyList<string> CanApply,
    bool CanLift,
    bool CanModerate,
    bool CanChangeRole);

/// <summary>Banir usa a rota própria; lá o <c>Kind</c> é ignorado.</summary>
public sealed record ApplySanctionRequest(
    [Required] string Kind,
    [Required, MaxLength(300)] string Reason,
    int? Days = null,
    string? Password = null,
    string? ConfirmUsername = null);

public sealed record AddStaffNoteRequest([Required, MaxLength(300)] string Text);

public sealed record ClearProfileContentRequest(bool Bio = false, bool Avatar = false, bool DisplayName = false);

public sealed record ChangeRoleRequest([Required] string Role, [Required] string Password);

public sealed record StaffOverviewDto(
    int Accounts,
    int ActiveThisWeek,
    int ActiveSanctions,
    int StaffCount,
    IReadOnlyList<StaffNoteDto> Notes,
    IReadOnlyList<string> Actions);

public sealed record WarningDto(Guid Id, string Reason, DateTimeOffset CreatedAtUtc);

public sealed record AddBlockedTermRequest([Required, MaxLength(40)] string Term);

public sealed record TextCheckDto(string? Problem);

/// <summary>Só o que mudou. Tempos em horas.</summary>
public sealed record GameCorrectionRequest(
    [Range(1, int.MaxValue)] int IgdbId,
    [Range(1, 2000)] int? MainStoryHours = null,
    [Range(1, 2000)] int? ExplorerHours = null,
    [Range(1, 2000)] int? CompletionistHours = null,
    [MaxLength(20)] IReadOnlyList<string>? AddPlatforms = null,
    [MaxLength(20)] IReadOnlyList<string>? RemovePlatforms = null,
    [MaxLength(500_000)] string? CoverDataUrl = null,
    [MaxLength(300)] string? Note = null);

public sealed record CorrectionResultDto(bool Applied);

public sealed record SuggestionDto(
    Guid Id,
    Guid GameId,
    string GameTitle,
    string GameCoverUrl,
    string Field,
    string? OldValue,
    string NewValue,
    string? CurrentValue,
    string AuthorUsername,
    bool IsMine,
    string? Note,
    DateTimeOffset CreatedAtUtc,
    string Status,
    string? DecidedByUsername,
    DateTimeOffset? DecidedAtUtc);

public sealed record ApprovedSuggestion(Guid Id, string? CurrentValue = null);

public sealed record DecideSuggestionsRequest(
    [Required, MaxLength(100)] IReadOnlyList<ApprovedSuggestion> Approve,
    [Required, MaxLength(100)] IReadOnlyList<Guid> Reject);

public sealed record PublishHighlightRequest(int IgdbId, string? ArtDataUrl);

public sealed record ReportRequest(string Topic, string? Details = null);
