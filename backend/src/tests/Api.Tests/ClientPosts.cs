using Domain.Enums;

namespace Api.Tests;

// O que um cliente pode enviar, inclusive metadados que a API ignora: o SimulatedCatalog aprende
// o jogo a partir deles e os testes de integridade confirmam que não são gravados.
internal sealed record ShelfPost(
    int IgdbId,
    string Title,
    string Slug,
    string? CoverUrl,
    int? ReleaseYear,
    IReadOnlyList<string>? Genres = null,
    IReadOnlyList<string>? OfficialPlatforms = null,
    int? TimeToBeatHastilyMinutes = null,
    int? TimeToBeatNormallyMinutes = null,
    int? TimeToBeatCompletelyMinutes = null,
    string? Summary = null,
    string? Developer = null,
    string? Platform = null,
    GameStatus Status = GameStatus.WantToPlay,
    int? CompletionYear = null,
    string? CheckpointNote = null,
    IReadOnlyList<string>? Themes = null,
    string? PlayedPlatform = null,
    IReadOnlyList<string>? Platforms = null,
    int? CompletedYear = null,
    CompletionTier? CompletionTier = null,
    int? VersionParent = null,
    string? FranchiseSlug = null,
    string? FranchiseName = null,
    DateTimeOffset? FirstReleaseDate = null);

internal sealed record SessionPost(
    int? IgdbId = null,
    string? Title = null,
    string? Slug = null,
    string? CoverUrl = null,
    int? ReleaseYear = null,
    int DurationMinutes = 0,
    DateTimeOffset? PlayedAt = null,
    string? CheckpointNote = null,
    Guid? ShelfEntryId = null,
    Guid? GameId = null,
    IReadOnlyList<string>? Genres = null,
    IReadOnlyList<string>? Platforms = null,
    IReadOnlyList<string>? Themes = null,
    string? Developer = null,
    int? TimeToBeatHastilyMinutes = null,
    int? TimeToBeatNormallyMinutes = null,
    int? TimeToBeatCompletelyMinutes = null,
    string? Summary = null,
    Guid? CampaignRunId = null,
    int? VersionParent = null,
    DateTimeOffset? FirstReleaseDate = null,
    // Quem tira um jogo de "Quero Jogar" sempre informa onde joga.
    string? Platform = "PC");
