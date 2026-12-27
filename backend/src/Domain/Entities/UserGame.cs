using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;

namespace Domain.Entities;

public sealed class UserGame
{
    public const int MaxCheckpointLength = 140;
    public const int MaxPlayedPlatformLength = 32;

    private readonly List<CampaignRun> _runs = [];

    private UserGame() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid GameId { get; private set; }
    public GameStatus Status { get; private set; }
    public CompletionTier CompletionTier { get; private set; }
    public string Platform { get; private set; } = string.Empty;
    public string? PlayedPlatform { get; private set; }
    public int? CompletionYear { get; private set; }
    public string? LastCheckpointNote { get; private set; }
    /// <summary>Quando a nota atual foi escrita ao pausar; nulo se ela veio de outro lugar.</summary>
    public DateTimeOffset? PauseNoteAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public IReadOnlyList<CampaignRun> Runs => _runs;
    public int ReplayCount => _runs.Count(r => r.IsReplay);

    public CampaignRun? GetActiveRun() =>
        _runs.OrderByDescending(r => r.CreatedAtUtc)
            .ThenByDescending(r => r.Id)
            .FirstOrDefault();

    public static UserGame Create(
        Guid userId,
        Guid gameId,
        DateTimeOffset now,
        GameStatus initialStatus = GameStatus.WantToPlay,
        string? platform = null,
        int? completionYear = null,
        int? gameReleaseYear = null,
        string? checkpointNote = null,
        string? playedPlatform = null,
        CompletionTier? completionTier = null)
    {
        if (userId == Guid.Empty)
        {
            throw new DomainException("UserId é obrigatório.");
        }

        if (gameId == Guid.Empty)
        {
            throw new DomainException("GameId é obrigatório.");
        }

        if (!Enum.IsDefined(initialStatus))
        {
            throw new DomainException("Status de jogo inválido.");
        }

        var isQueued = initialStatus == GameStatus.WantToPlay;
        var cleanPlayedPlatform = isQueued ? null : NormalizePlayedPlatform(playedPlatform);
        var cleanPlatform = isQueued ? string.Empty : NormalizePlatform(platform ?? cleanPlayedPlatform);
        var validatedYear = ValidateCompletionYear(initialStatus, completionYear, gameReleaseYear, now.Year);
        var cleanNote = NormalizeCheckpointNote(checkpointNote);

        var userGame = new UserGame
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            GameId = gameId,
            PlayedPlatform = cleanPlayedPlatform,
            LastCheckpointNote = cleanNote,
            PauseNoteAt = initialStatus == GameStatus.Paused && cleanNote is not null ? now : null
        };

        userGame.AddRunInternal(cleanPlatform, initialStatus, completionTier, validatedYear, now, preservePlayedPlatform: true);
        return userGame;
    }

    public static UserGame CreateInWantToPlay(
        Guid userId,
        Guid gameId,
        DateTimeOffset now) =>
        Create(userId, gameId, now, GameStatus.WantToPlay);

    public CampaignRun AddRun(
        string platform,
        GameStatus status,
        CompletionTier? completionTier,
        int? completedYear,
        DateTimeOffset now,
        int? gameReleaseYear = null)
    {
        if (Status == GameStatus.WantToPlay || (_runs.Count > 0 && _runs.All(r => r.Status == GameStatus.WantToPlay)))
        {
            throw new DomainException("Não é possível registrar uma nova run enquanto o jogo estiver em Quero Jogar. Altere o estado atual para iniciar a primeira run.");
        }

        var validatedYear = ValidateCompletionYear(status, completedYear, gameReleaseYear, now.Year);
        return AddRunInternal(platform, status, completionTier, validatedYear, now, preservePlayedPlatform: false);
    }

    public CampaignRun? UpdateRun(
        Guid runId,
        GameStatus? status,
        CompletionTier? completionTier,
        int? completedYear,
        DateTimeOffset now,
        string? platform = null,
        bool clearCompletedYear = false,
        int? gameReleaseYear = null)
    {
        var run = _runs.FirstOrDefault(r => r.Id == runId);
        if (run is null)
        {
            return null;
        }

        if (completedYear.HasValue)
        {
            ValidateCompletionYear(status ?? run.Status, completedYear, gameReleaseYear, now.Year);
        }

        if (platform is not null)
        {
            run.UpdatePlatform(platform);
        }

        run.Update(status, completionTier, completedYear, now, clearCompletedYear);
        SyncFromActiveRun(now);
        return run;
    }

    public CampaignRun? RemoveRun(Guid runId, DateTimeOffset now)
    {
        var run = _runs.FirstOrDefault(r => r.Id == runId);
        if (run is null)
        {
            return null;
        }

        _runs.Remove(run);

        if (_runs.Count > 0)
        {
            var ordered = _runs
                .OrderBy(r => r.CreatedAtUtc)
                .ThenBy(r => r.Id)
                .ToList();

            for (var i = 0; i < ordered.Count; i++)
            {
                ordered[i].SetIsReplay(i > 0);
            }

            SyncFromActiveRun(now);
        }

        return run;
    }

    /// <summary>
    /// Concede XP às runs zeradas que ainda não têm: 100% na primeira conclusão do jogo,
    /// 50% em replay noutra plataforma e valor fixo em replay numa plataforma já zerada.
    /// Valores já gravados nunca são recalculados.
    /// </summary>
    /// <param name="completedInAnotherVersion">
    /// O jogador já zerou o original ou um remaster deste jogo: a primeira conclusão aqui vale 50%.
    /// </param>
    public void AwardRunXp(
        int? mainStoryMinutes,
        int? explorerMinutes,
        int? completionistMinutes,
        bool completedInAnotherVersion = false)
    {
        var pending = _runs
            .Where(r => r.Status == GameStatus.Completed && r.XpAwarded is null)
            .OrderBy(r => r.CreatedAtUtc)
            .ThenBy(r => r.Id);

        foreach (var run in pending)
        {
            var awarded = _runs.Where(r => r.XpAwarded is not null).ToList();
            if (awarded.Any(r => string.Equals(r.Platform, run.Platform, StringComparison.OrdinalIgnoreCase)))
            {
                run.AwardXp(PlayerProgressionCalculator.SamePlatformReplayXp);
                continue;
            }

            run.AwardXp(PlayerProgressionCalculator.CalculateRunXp(
                run.CompletionTier,
                mainStoryMinutes,
                explorerMinutes,
                completionistMinutes,
                replayMultiplier: awarded.Count == 0 && !completedInAnotherVersion ? 1.0m : 0.5m));
        }
    }

    /// <param name="isLatestSession">
    /// Falso em sessão retroativa: ela não substitui a última nota nem volta a data da estante.
    /// </param>
    /// <param name="platform">Só é usada quando o jogo ainda não tem plataforma (saindo de "Quero Jogar").</param>
    public void OnSessionRecorded(
        string? checkpointNote,
        DateTimeOffset playedAt,
        bool isLatestSession = true,
        string? platform = null)
    {
        var activeRun = GetActiveRun();
        if (activeRun is not null && activeRun.Platform.Length == 0 && !string.IsNullOrWhiteSpace(platform))
        {
            activeRun.UpdatePlatform(platform);
            Platform = activeRun.Platform;
            PlayedPlatform = NormalizePlayedPlatform(activeRun.Platform);
        }

        activeRun?.PromoteToPlaying();

        if (Status is GameStatus.WantToPlay or GameStatus.Paused)
        {
            Status = GameStatus.Playing;
        }

        if (!isLatestSession)
        {
            return;
        }

        var cleanNote = NormalizeCheckpointNote(checkpointNote);
        if (cleanNote is not null && !(PauseNoteAt > playedAt))
        {
            LastCheckpointNote = cleanNote;
            PauseNoteAt = null;
        }

        if (playedAt > UpdatedAt)
        {
            UpdatedAt = playedAt;
        }
    }

    public void SyncLastCheckpointNote(string? checkpointNote, DateTimeOffset updatedAt)
    {
        var cleanNote = NormalizeCheckpointNote(checkpointNote);
        if (cleanNote != LastCheckpointNote)
        {
            PauseNoteAt = null;
        }

        LastCheckpointNote = cleanNote;
        UpdatedAt = updatedAt;
    }

    public void ChangeStatus(
        GameStatus newStatus,
        DateTimeOffset now,
        int? completionYear = null,
        string? platform = null,
        int? gameReleaseYear = null,
        string? checkpointNote = null,
        string? playedPlatform = null,
        CompletionTier? completionTier = null)
    {
        if (!Enum.IsDefined(newStatus))
        {
            throw new DomainException("Status de jogo inválido.");
        }

        var cleanNote = NormalizeCheckpointNote(checkpointNote);
        var cleanPlayedPlatform = NormalizePlayedPlatform(playedPlatform);
        var nextPlatform = Platform;
        var nextPlayedPlatform = PlayedPlatform;
        var platformChanged = false;

        if (cleanPlayedPlatform is not null)
        {
            nextPlayedPlatform = cleanPlayedPlatform;
            nextPlatform = NormalizePlatform(cleanPlayedPlatform);
            platformChanged = !string.Equals(Platform, nextPlatform, StringComparison.OrdinalIgnoreCase);
        }
        else if (!string.IsNullOrWhiteSpace(platform))
        {
            nextPlatform = NormalizePlatform(platform);
            nextPlayedPlatform = NormalizePlayedPlatform(platform);
            platformChanged = !string.Equals(Platform, nextPlatform, StringComparison.OrdinalIgnoreCase);
        }

        if (newStatus == GameStatus.WantToPlay)
        {
            nextPlatform = string.Empty;
            nextPlayedPlatform = null;
            platformChanged = false;
        }

        var validatedYear = ValidateCompletionYear(newStatus, completionYear, gameReleaseYear, now.Year);
        var nextTier = newStatus == GameStatus.Completed
            ? (completionTier is null or CompletionTier.None
                ? (CompletionTier == CompletionTier.None ? CompletionTier.MainStory : CompletionTier)
                : completionTier.Value)
            : CompletionTier.None;

        var activeRun = GetActiveRun();
        if (activeRun is not null)
        {
            if (platformChanged)
            {
                activeRun.UpdatePlatform(nextPlatform);
            }

            activeRun.Update(newStatus, nextTier, validatedYear, now);
            if (newStatus == GameStatus.Completed && validatedYear is null)
            {
                activeRun.ClearCompletedYear();
            }
        }

        Platform = nextPlatform;
        PlayedPlatform = nextPlayedPlatform;

        if (cleanNote is not null)
        {
            // Salvar de novo o mesmo texto num jogo já pausado não muda a data da nota.
            if (newStatus != GameStatus.Paused)
            {
                PauseNoteAt = cleanNote == LastCheckpointNote ? PauseNoteAt : null;
            }
            else if (Status != GameStatus.Paused || cleanNote != LastCheckpointNote)
            {
                PauseNoteAt = now;
            }

            LastCheckpointNote = cleanNote;
        }

        CompletionTier = nextTier;
        CompletionYear = validatedYear;
        Status = newStatus;
        UpdatedAt = now;
    }

    private CampaignRun AddRunInternal(
        string platform,
        GameStatus status,
        CompletionTier? completionTier,
        int? completedYear,
        DateTimeOffset now,
        bool preservePlayedPlatform)
    {
        var isReplay = _runs.Count > 0;
        var run = CampaignRun.Create(Id, platform, status, completionTier, completedYear, isReplay, now);
        _runs.Add(run);

        Platform = run.Platform;
        if (!preservePlayedPlatform)
        {
            PlayedPlatform = ToPlayedPlatform(run.Platform);
        }

        Status = run.Status;
        CompletionTier = run.CompletionTier;
        CompletionYear = run.CompletedYear;
        UpdatedAt = now;
        return run;
    }

    private void SyncFromActiveRun(DateTimeOffset now)
    {
        var activeRun = GetActiveRun();
        if (activeRun is not null)
        {
            Platform = activeRun.Platform;
            if (PlayedPlatform is not null)
            {
                PlayedPlatform = ToPlayedPlatform(activeRun.Platform);
            }

            Status = activeRun.Status;
            CompletionTier = activeRun.CompletionTier;
            CompletionYear = activeRun.CompletedYear;
        }

        UpdatedAt = now;
    }

    private static string? NormalizeCheckpointNote(string? checkpointNote)
    {
        var cleanNote = string.IsNullOrWhiteSpace(checkpointNote) ? null : checkpointNote.Trim();
        if (cleanNote is { Length: > MaxCheckpointLength })
        {
            throw new DomainException($"O checkpoint deve ter no máximo {MaxCheckpointLength} caracteres.");
        }

        return cleanNote;
    }

    private static string NormalizePlatform(string? platform)
    {
        return CampaignRun.NormalizePlatform(platform);
    }

    private static string? ToPlayedPlatform(string platform) =>
        platform.Length == 0 ? null
        : platform.Length <= MaxPlayedPlatformLength ? platform
        : platform[..MaxPlayedPlatformLength];

    private static string? NormalizePlayedPlatform(string? playedPlatform)
    {
        var clean = string.IsNullOrWhiteSpace(playedPlatform) ? null : playedPlatform.Trim();
        if (clean is { Length: > MaxPlayedPlatformLength })
        {
            throw new DomainException($"A plataforma jogada deve ter no máximo {MaxPlayedPlatformLength} caracteres.");
        }

        return clean;
    }

    private static int? ValidateCompletionYear(
        GameStatus status,
        int? completionYear,
        int? gameReleaseYear,
        int currentYear)
    {
        if (status != GameStatus.Completed || completionYear is null)
        {
            return null;
        }

        var minYear = Math.Min(
            currentYear,
            Math.Max(1970, gameReleaseYear is > 0 ? gameReleaseYear.Value : 1970));

        if (completionYear.Value < minYear || completionYear.Value > currentYear)
        {
            throw new DomainException($"Ano de conclusão deve estar entre {minYear} e {currentYear}.");
        }

        return completionYear.Value;
    }
}
