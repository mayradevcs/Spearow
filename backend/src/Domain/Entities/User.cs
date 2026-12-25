using System.Text.RegularExpressions;
using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed partial class User
{
    public const int MaxDisplayNameLength = 60;
    public const int MaxUsernameLength = 30;
    public const int UsernameChangeCooldownMonths = 6;
    private const int MaxBioLength = 280;
    private const int MaxPlatformLength = 40;
    private const int MaxGamerTitleLength = 36;
    private const int MaxBannerStyleLength = 24;
    private const int MaxAvatarHttpUrlLength = 2048;
    private const int MaxAvatarDataUrlLength = 500_000;

    private static readonly HashSet<string> AllowedBannerStyles = new(StringComparer.OrdinalIgnoreCase)
    {
        "ambient",
        "cyber-grid",
        "nebula",
        "scanlines",
        "minimal"
    };

    private static readonly string[] AllowedDataImagePrefixes =
    [
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/jpg;base64,",
        "data:image/webp;base64,",
        "data:image/gif;base64,"
    ];

    private User() { }

    // Exige ao menos uma letra ou número para "." e ".." não virarem rota.
    [GeneratedRegex("^(?=.*[a-z0-9])[a-z0-9._-]{3,30}$")]
    private static partial Regex UsernamePattern();

    public Guid Id { get; private set; }
    public string DisplayName { get; private set; } = string.Empty;
    public string Username { get; private set; } = string.Empty;
    public string NormalizedUsername { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string NormalizedEmail { get; private set; } = string.Empty;
    public bool EmailConfirmed { get; private set; }
    public string PasswordHash { get; private set; } = string.Empty;
    public string? Bio { get; private set; }
    public string? FavoritePlatform { get; private set; }
    public string? AvatarUrl { get; private set; }
    public string? GamerTitle { get; private set; }
    public string BannerStyle { get; private set; } = "ambient";
    public Guid? FavoriteGameId { get; private set; }
    public string? FavoriteFranchiseSlug { get; private set; }
    public string? FavoriteFranchiseName { get; private set; }
    public Guid? GuiltyPleasureGameId { get; private set; }
    public List<string> OwnedPlatforms { get; private set; } = [];
    public bool IsProfilePublic { get; private set; } = true;
    public bool IsListedInDiscover { get; private set; } = true;
    public bool ShowActivityToFriends { get; private set; } = true;
    public bool AllowFriendRequests { get; private set; } = true;
    public FriendListVisibility FriendListVisibility { get; private set; }
    public DateTimeOffset? UsernameChangedAtUtc { get; private set; }
    public DateTimeOffset? UsernameChangeAvailableAtUtc =>
        UsernameChangedAtUtc?.AddMonths(UsernameChangeCooldownMonths);
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? UpdatedAtUtc { get; private set; }
    public DateTimeOffset? LastLoginAtUtc { get; private set; }
    public DateTimeOffset? OnboardingCompletedAtUtc { get; private set; }

    public static User Create(string displayName, string username, string email, DateTimeOffset? createdAtUtc = null)
    {
        var cleanDisplay = displayName?.Trim() ?? string.Empty;
        var cleanHandle = NormalizeUsername(username);
        var cleanEmail = email?.Trim().ToLowerInvariant() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(cleanDisplay))
        {
            throw new DomainException("Nome de exibição é obrigatório.");
        }

        if (cleanDisplay.Length > MaxDisplayNameLength)
        {
            throw new DomainException($"Nome de exibição deve ter no máximo {MaxDisplayNameLength} caracteres.");
        }

        if (string.IsNullOrWhiteSpace(cleanHandle))
        {
            throw new DomainException("Username é obrigatório.");
        }

        if (cleanHandle.Length > MaxUsernameLength)
        {
            throw new DomainException($"Username deve ter no máximo {MaxUsernameLength} caracteres.");
        }

        if (string.IsNullOrWhiteSpace(cleanEmail))
        {
            throw new DomainException("E-mail é obrigatório.");
        }

        var effectiveCreatedAtUtc = (createdAtUtc ?? DateTimeOffset.UtcNow).ToUniversalTime();

        return new User
        {
            Id = Guid.CreateVersion7(),
            DisplayName = cleanDisplay,
            Username = cleanHandle,
            NormalizedUsername = cleanHandle,
            Email = cleanEmail,
            NormalizedEmail = cleanEmail,
            EmailConfirmed = false,
            AvatarUrl = null,
            GamerTitle = null,
            BannerStyle = "ambient",
            IsProfilePublic = true,
            IsListedInDiscover = true,
            ShowActivityToFriends = true,
            AllowFriendRequests = true,
            CreatedAtUtc = effectiveCreatedAtUtc,
            UpdatedAtUtc = null,
            LastLoginAtUtc = null,
            OnboardingCompletedAtUtc = null
        };
    }

    /// <summary>
    /// Atualiza dados editáveis do perfil. O Username só muda por <see cref="ChangeUsername"/>.
    /// </summary>
    public void UpdateProfile(
        string displayName,
        string? bio,
        string? favoritePlatform,
        string? avatarUrl = null,
        bool? isProfilePublic = null,
        string? gamerTitle = null,
        string? bannerStyle = null,
        IEnumerable<string>? ownedPlatforms = null,
        DateTimeOffset? updatedAtUtc = null)
    {
        var cleanDisplay = displayName?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanDisplay))
        {
            throw new DomainException("Nome de exibição é obrigatório.");
        }

        if (cleanDisplay.Length > MaxDisplayNameLength)
        {
            throw new DomainException($"Nome de exibição deve ter no máximo {MaxDisplayNameLength} caracteres.");
        }

        var cleanBio = NormalizeBio(bio);
        var cleanPlatform = NormalizeFavoritePlatform(favoritePlatform);

        var cleanGamerTitle = string.IsNullOrWhiteSpace(gamerTitle) ? null : gamerTitle.Trim();
        if (cleanGamerTitle is not null && cleanGamerTitle.Length > MaxGamerTitleLength)
        {
            throw new DomainException($"Título de jogador deve ter no máximo {MaxGamerTitleLength} caracteres.");
        }

        var cleanBannerStyle = string.IsNullOrWhiteSpace(bannerStyle)
            ? BannerStyle
            : bannerStyle.Trim().ToLowerInvariant();
        if (cleanBannerStyle.Length > MaxBannerStyleLength || !AllowedBannerStyles.Contains(cleanBannerStyle))
        {
            cleanBannerStyle = "ambient";
        }

        var cleanAvatarUrl = NormalizeAndValidateAvatarUrl(avatarUrl);

        DisplayName = cleanDisplay;
        Bio = cleanBio;
        FavoritePlatform = cleanPlatform;
        AvatarUrl = cleanAvatarUrl;
        GamerTitle = cleanGamerTitle;
        BannerStyle = cleanBannerStyle;
        if (isProfilePublic.HasValue)
        {
            IsProfilePublic = isProfilePublic.Value;
        }

        if (ownedPlatforms is not null)
        {
            OwnedPlatforms = NormalizeOwnedPlatforms(ownedPlatforms);
        }

        if (updatedAtUtc.HasValue)
        {
            UpdatedAtUtc = updatedAtUtc.Value.ToUniversalTime();
        }
    }

    public void UpdateShowcase(
        Guid? favoriteGameId,
        string? favoriteFranchiseSlug,
        string? favoriteFranchiseName,
        Guid? guiltyPleasureGameId,
        DateTimeOffset? updatedAtUtc = null)
    {
        var (cleanSlug, cleanName) = NormalizeFranchiseShowcase(favoriteFranchiseSlug, favoriteFranchiseName);

        FavoriteGameId = favoriteGameId;
        FavoriteFranchiseSlug = cleanSlug;
        FavoriteFranchiseName = cleanName;
        GuiltyPleasureGameId = guiltyPleasureGameId;

        if (updatedAtUtc.HasValue)
        {
            UpdatedAtUtc = updatedAtUtc.Value.ToUniversalTime();
        }
    }

    public void CompleteOnboarding(
        DateTimeOffset completedAtUtc,
        string? displayName = null,
        string? bio = null,
        string? favoritePlatform = null,
        IEnumerable<string>? ownedPlatforms = null,
        Guid? favoriteGameId = null,
        string? favoriteFranchiseSlug = null,
        string? favoriteFranchiseName = null,
        Guid? guiltyPleasureGameId = null)
    {
        var utcNow = completedAtUtc.ToUniversalTime();

        if (displayName is not null)
        {
            var cleanDisplay = displayName.Trim();
            if (string.IsNullOrWhiteSpace(cleanDisplay))
            {
                throw new DomainException("Nome de exibição é obrigatório.");
            }

            if (cleanDisplay.Length > MaxDisplayNameLength)
            {
                throw new DomainException($"Nome de exibição deve ter no máximo {MaxDisplayNameLength} caracteres.");
            }

            DisplayName = cleanDisplay;
        }

        if (bio is not null)
        {
            Bio = NormalizeBio(bio);
        }

        if (favoritePlatform is not null)
        {
            FavoritePlatform = NormalizeFavoritePlatform(favoritePlatform);
        }

        if (ownedPlatforms is not null)
        {
            OwnedPlatforms = NormalizeOwnedPlatforms(ownedPlatforms);
        }

        var nextFavoriteGameId = favoriteGameId ?? FavoriteGameId;
        var nextGuiltyPleasureGameId = guiltyPleasureGameId ?? GuiltyPleasureGameId;
        var hasFranchise = !string.IsNullOrWhiteSpace(favoriteFranchiseSlug) &&
                           !string.IsNullOrWhiteSpace(favoriteFranchiseName);
        var nextFranchiseSlug = hasFranchise ? favoriteFranchiseSlug : FavoriteFranchiseSlug;
        var nextFranchiseName = hasFranchise ? favoriteFranchiseName : FavoriteFranchiseName;

        UpdateShowcase(
            nextFavoriteGameId,
            nextFranchiseSlug,
            nextFranchiseName,
            nextGuiltyPleasureGameId,
            utcNow);

        OnboardingCompletedAtUtc ??= utcNow;
        UpdatedAtUtc = utcNow;
    }

    private static string? NormalizeBio(string? bio)
    {
        var cleanBio = string.IsNullOrWhiteSpace(bio) ? null : bio.Trim();
        if (cleanBio is not null && cleanBio.Length > MaxBioLength)
        {
            throw new DomainException($"Descrição deve ter no máximo {MaxBioLength} caracteres.");
        }

        return cleanBio;
    }

    private static string? NormalizeFavoritePlatform(string? favoritePlatform)
    {
        var cleanPlatform = string.IsNullOrWhiteSpace(favoritePlatform) ? null : favoritePlatform.Trim();
        if (cleanPlatform is not null && cleanPlatform.Length > MaxPlatformLength)
        {
            throw new DomainException($"Plataforma deve ter no máximo {MaxPlatformLength} caracteres.");
        }

        return cleanPlatform;
    }

    private static List<string> NormalizeOwnedPlatforms(IEnumerable<string> ownedPlatforms) =>
        ownedPlatforms
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim())
            .Where(p => p.Length <= MaxPlatformLength)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(20)
            .ToList();

    private static (string? Slug, string? Name) NormalizeFranchiseShowcase(
        string? favoriteFranchiseSlug,
        string? favoriteFranchiseName)
    {
        var cleanSlug = string.IsNullOrWhiteSpace(favoriteFranchiseSlug)
            ? null
            : favoriteFranchiseSlug.Trim().ToLowerInvariant();
        var cleanName = string.IsNullOrWhiteSpace(favoriteFranchiseName)
            ? null
            : favoriteFranchiseName.Trim();

        if (cleanSlug is not null && cleanSlug.Length > 160)
        {
            cleanSlug = cleanSlug[..160];
        }

        if (cleanName is not null && cleanName.Length > 160)
        {
            cleanName = cleanName[..160];
        }

        if (cleanSlug is null || cleanName is null)
        {
            return (null, null);
        }

        return (cleanSlug, cleanName);
    }

    private static string? NormalizeAndValidateAvatarUrl(string? rawAvatarUrl)
    {
        if (string.IsNullOrWhiteSpace(rawAvatarUrl))
        {
            return null;
        }

        var trimmed = rawAvatarUrl.Trim();

        if (AllowedDataImagePrefixes.Any(prefix => trimmed.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)))
        {
            if (trimmed.Length > MaxAvatarDataUrlLength)
            {
                throw new DomainException("Imagem de perfil muito grande. Use um arquivo de até 350 KB.");
            }
            return trimmed;
        }

        if (trimmed.Length <= MaxAvatarHttpUrlLength &&
            Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp))
        {
            return trimmed;
        }

        throw new DomainException("Formato de foto de perfil inválido. Use PNG, JPG, WEBP, GIF ou URL http(s).");
    }

    public void SetPasswordHash(string passwordHash) => PasswordHash = passwordHash;
    public void ConfirmEmail() => EmailConfirmed = true;

    public void UpdatePrivacy(
        bool isProfilePublic,
        bool isListedInDiscover,
        bool showActivityToFriends,
        bool allowFriendRequests,
        FriendListVisibility friendListVisibility)
    {
        IsProfilePublic = isProfilePublic;
        IsListedInDiscover = isListedInDiscover;
        ShowActivityToFriends = showActivityToFriends;
        AllowFriendRequests = allowFriendRequests;
        FriendListVisibility = friendListVisibility;
    }

    /// <summary>Troca o username; o anterior fica livre para qualquer pessoa.</summary>
    public void ChangeUsername(string raw, DateTimeOffset now)
    {
        var handle = NormalizeUsername(raw);
        if (handle == NormalizedUsername)
        {
            throw new DomainException("Este já é o seu username.");
        }

        if (!UsernamePattern().IsMatch(handle))
        {
            throw new DomainException(
                $"Use de 3 a {MaxUsernameLength} caracteres: letras sem acento, números, ponto, hífen ou sublinhado.");
        }

        if (UsernameChangeAvailableAtUtc is { } availableAt && now < availableAt)
        {
            throw new DomainException($"Você poderá trocar o username novamente em {availableAt:dd/MM/yyyy}.");
        }

        Username = handle;
        NormalizedUsername = handle;
        UsernameChangedAtUtc = now.ToUniversalTime();
    }

    /// <summary>Aplica um e-mail cujo código de confirmação já foi validado.</summary>
    public void ChangeEmail(string confirmedEmail)
    {
        Email = confirmedEmail;
        NormalizedEmail = confirmedEmail;
        EmailConfirmed = true;
    }
    public void RecordLastLogin(DateTimeOffset accessedAtUtc) => LastLoginAtUtc = accessedAtUtc.ToUniversalTime();

    public static string NormalizeUsername(string raw) =>
        (raw ?? string.Empty).Trim().TrimStart('@').Replace(" ", string.Empty).ToLowerInvariant();
}
