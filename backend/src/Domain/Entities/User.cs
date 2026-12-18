using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed class User
{
    private const int MaxDisplayNameLength = 60;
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
    public AvatarColor AvatarColor { get; private set; } = AvatarColor.Violet;
    public string? AvatarUrl { get; private set; }
    public string? GamerTitle { get; private set; }
    public string BannerStyle { get; private set; } = "ambient";
    public Guid? FavoriteGameId { get; private set; }
    public string? FavoriteFranchiseSlug { get; private set; }
    public string? FavoriteFranchiseName { get; private set; }
    public Guid? GuiltyPleasureGameId { get; private set; }
    public List<string> OwnedPlatforms { get; private set; } = [];
    public bool IsPublicProfile { get; private set; }
    public bool IsProfilePublic { get; private set; } = true;
    public DateTimeOffset? CreatedAt { get; private set; }
    public DateTimeOffset? LastLoginAt { get; private set; }

    public static User Create(string displayName, string username, string email, DateTimeOffset? createdAt = null)
    {
        var cleanDisplay = displayName?.Trim() ?? string.Empty;
        var cleanHandle = NormalizeUsername(username);
        var cleanEmail = email?.Trim().ToLowerInvariant() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(cleanDisplay))
        {
            throw new DomainException("Nome de exibição é obrigatório.");
        }

        if (string.IsNullOrWhiteSpace(cleanHandle))
        {
            throw new DomainException("Username é obrigatório.");
        }

        if (string.IsNullOrWhiteSpace(cleanEmail))
        {
            throw new DomainException("E-mail é obrigatório.");
        }

        return new User
        {
            Id = Guid.CreateVersion7(),
            DisplayName = cleanDisplay,
            Username = cleanHandle,
            NormalizedUsername = cleanHandle,
            Email = cleanEmail,
            NormalizedEmail = cleanEmail,
            EmailConfirmed = false,
            AvatarColor = AvatarColor.Violet,
            AvatarUrl = null,
            GamerTitle = null,
            BannerStyle = "ambient",
            IsPublicProfile = false,
            IsProfilePublic = true,
            CreatedAt = createdAt ?? DateTimeOffset.UtcNow,
            LastLoginAt = null
        };
    }

    /// <summary>
    /// Atualiza dados editáveis do perfil mantendo o Username (nickname único) estritamente imutável.
    /// </summary>
    public void UpdateProfile(
        string displayName,
        string? bio,
        string? favoritePlatform,
        AvatarColor avatarColor,
        string? avatarUrl = null,
        bool? isPublicProfile = null,
        string? gamerTitle = null,
        string? bannerStyle = null,
        IEnumerable<string>? ownedPlatforms = null)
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

        var cleanBio = string.IsNullOrWhiteSpace(bio) ? null : bio.Trim();
        if (cleanBio is not null && cleanBio.Length > MaxBioLength)
        {
            throw new DomainException($"Descrição deve ter no máximo {MaxBioLength} caracteres.");
        }

        var cleanPlatform = string.IsNullOrWhiteSpace(favoritePlatform) ? null : favoritePlatform.Trim();
        if (cleanPlatform is not null && cleanPlatform.Length > MaxPlatformLength)
        {
            throw new DomainException($"Plataforma deve ter no máximo {MaxPlatformLength} caracteres.");
        }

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
        AvatarColor = avatarColor;
        AvatarUrl = cleanAvatarUrl;
        GamerTitle = cleanGamerTitle;
        BannerStyle = cleanBannerStyle;
        if (isPublicProfile.HasValue)
        {
            IsPublicProfile = isPublicProfile.Value;
        }

        if (ownedPlatforms is not null)
        {
            OwnedPlatforms = ownedPlatforms
                .Where(p => !string.IsNullOrWhiteSpace(p))
                .Select(p => p.Trim())
                .Where(p => p.Length <= MaxPlatformLength)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(20)
                .ToList();
        }
    }

    public void UpdateShowcase(
        Guid? favoriteGameId,
        string? favoriteFranchiseSlug,
        string? favoriteFranchiseName,
        Guid? guiltyPleasureGameId)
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
            cleanSlug = null;
            cleanName = null;
        }

        FavoriteGameId = favoriteGameId;
        FavoriteFranchiseSlug = cleanSlug;
        FavoriteFranchiseName = cleanName;
        GuiltyPleasureGameId = guiltyPleasureGameId;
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
    public void RecordLastLogin(DateTimeOffset accessedAt) => LastLoginAt = accessedAt;

    public string GetInitials()
    {
        var words = DisplayName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length == 0) return "SP";
        return string.Concat(words.Take(2).Select(w => char.ToUpperInvariant(w[0])));
    }

    public string GetFirstName()
    {
        var words = DisplayName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return words.Length > 0 ? words[0] : "Jogador";
    }

    public static string NormalizeUsername(string raw) =>
        (raw ?? string.Empty).Trim().TrimStart('@').Replace(" ", string.Empty).ToLowerInvariant();
}
