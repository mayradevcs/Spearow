using System.Text.Json.Serialization;
using Api.Features.Shelf;
using Domain.Enums;
using Domain.Services;

namespace Api.Features.Profile;

/// <summary>Jogo em andamento ou pausado aparece enxuto; os demais, como item de estante.</summary>
[JsonDerivedType(typeof(PublicShelfActiveGameDto))]
[JsonDerivedType(typeof(GetMyShelf.ShelfItemResponse))]
public interface IPublicShelfItem;

public sealed record PublicShelfActiveGameDto(
    Guid GameId,
    Guid? UserGameId,
    string Title,
    string? CoverUrl,
    GameStatus Status,
    string? LastCheckpointNote,
    DateTimeOffset? LastSessionDate,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? TotalMinutes,
    string Platform,
    int RunNumber,
    bool IsReplay) : IPublicShelfItem;

public sealed record PublicShelfResponseDto(
    IReadOnlyList<IPublicShelfItem> Items,
    PlayerProgressionSummary Progression);
