using System.Text.RegularExpressions;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;

namespace Domain.Entities;

public sealed partial class User
{
    public const int MaxDisplayNameLength = 60;
    public const int MaxUsernameLength = 20;
    public const int UsernameChangeCooldownMonths = 6;
    public const int MaxBioLength = 280;
    private const int MaxBannerStyleLength = 24;

    private static readonly string InvalidUsernameMessage =
        $"Use de 3 a {MaxUsernameLength} caracteres: letras sem acento, números, ponto ou hífen.";

    private const string BlockedWordMessage = "tem uma palavra que não é aceita no Spearow.";

    // Nomes que se passariam pelo site ou pela equipe.
    private static readonly HashSet<string> ReservedUsernames =
        ["admin", "suporte", "spearow", "moderador", "contribuidor", "colaborador"];

    private static readonly HashSet<string> AllowedBannerStyles = new(StringComparer.OrdinalIgnoreCase)
    {
        "ambient",
        "cyber-grid",
        "nebula",
        "scanlines",
        "minimal"
    };

    /// <summary>Caminho das fotos enviadas; quem grava o arquivo é o servidor.</summary>
    public const string AvatarPathPrefix = "/api/media/avatars/";

    private User() { }

    // Exige ao menos uma letra ou número para "." e ".." não virarem rota.
    [GeneratedRegex("^(?=.*[a-z0-9])[a-z0-9.-]{3,20}$")]
    private static partial Regex UsernamePattern();

    public Guid Id { get; private set; }
    public UserRole Role { get; private set; }
    /// <summary>HMAC do último IP que entrou; usado só se a conta for banida.</summary>
    public string? LastIpHash { get; private set; }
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

    public static User Create(string displayName, string username, string email, DateTimeOffset createdAtUtc)
    {
        var cleanHandle = NormalizeUsername(username);
        var cleanEmail = email?.Trim().ToLowerInvariant() ?? string.Empty;
        var cleanDisplay = NormalizeDisplayName(displayName);

        if (string.IsNullOrWhiteSpace(cleanHandle))
        {
            throw new DomainException("Username é obrigatório.");
        }

        if (cleanHandle.Length > MaxUsernameLength)
        {
            throw new DomainException($"Username deve ter no máximo {MaxUsernameLength} caracteres.");
        }

        EnsureUsernameAllowed(cleanHandle);

        if (string.IsNullOrWhiteSpace(cleanEmail))
        {
            throw new DomainException("E-mail é obrigatório.");
        }

        return Build(cleanDisplay, cleanHandle, cleanEmail, createdAtUtc);
    }

    /// <summary>A conta do Dono, criada pelo próprio site: é a única que pode usar o nome reservado.</summary>
    public static User CreateOwner(string email, DateTimeOffset createdAtUtc)
    {
        var owner = Build("Spearow", "spearow", email.Trim().ToLowerInvariant(), createdAtUtc);
        owner.Role = UserRole.Owner;
        owner.EmailConfirmed = true;
        owner.OnboardingCompletedAtUtc = owner.CreatedAtUtc;
        return owner;
    }

    private static User Build(string displayName, string username, string email, DateTimeOffset createdAtUtc) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            DisplayName = displayName,
            Username = username,
            NormalizedUsername = username,
            Email = email,
            NormalizedEmail = email,
            EmailConfirmed = false,
            AvatarUrl = null,
            BannerStyle = "ambient",
            IsProfilePublic = true,
            IsListedInDiscover = true,
            ShowActivityToFriends = true,
            AllowFriendRequests = true,
            CreatedAtUtc = createdAtUtc.ToUniversalTime(),
            UpdatedAtUtc = null,
            LastLoginAtUtc = null,
            OnboardingCompletedAtUtc = null
        };

    /// <summary>
    /// Atualiza dados editáveis do perfil. O Username só muda por <see cref="ChangeUsername"/>.
    /// </summary>
    public void UpdateProfile(
        string displayName,
        string? bio,
        string? favoritePlatform,
        string? avatarUrl = null,
        bool? isProfilePublic = null,
        string? bannerStyle = null,
        IEnumerable<string>? ownedPlatforms = null,
        DateTimeOffset? updatedAtUtc = null)
    {
        var cleanDisplay = NormalizeDisplayName(displayName);
        var cleanBio = NormalizeBio(bio);
        var cleanPlatform = NormalizeFavoritePlatform(favoritePlatform);

        var cleanOwnedPlatforms = ownedPlatforms is null ? null : NormalizeOwnedPlatforms(ownedPlatforms);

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
        BannerStyle = cleanBannerStyle;
        if (isProfilePublic.HasValue)
        {
            IsProfilePublic = isProfilePublic.Value;
        }

        if (cleanOwnedPlatforms is not null)
        {
            OwnedPlatforms = cleanOwnedPlatforms;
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
            DisplayName = NormalizeDisplayName(displayName);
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

    private static string NormalizeDisplayName(string? displayName)
    {
        var clean = ProfileTextRules.CleanDisplayName(displayName);
        if (clean.Length == 0)
        {
            throw new DomainException("Nome de exibição é obrigatório.");
        }

        if (clean.Length > MaxDisplayNameLength)
        {
            throw new DomainException($"Nome de exibição deve ter no máximo {MaxDisplayNameLength} caracteres.");
        }

        if (!ProfileTextRules.IsAllowedDisplayName(clean))
        {
            throw new DomainException(
                "Nome de exibição aceita letras, números, espaço, ponto e hífen, sem emoji e sem símbolos.");
        }

        EnsureNoBlockedWord(clean, "Nome", "O nome de exibição");

        return clean;
    }

    private static string? NormalizeBio(string? bio)
    {
        var clean = ProfileTextRules.CleanBio(bio);
        if (clean.Length == 0)
        {
            return null;
        }

        if (clean.Length > MaxBioLength)
        {
            throw new DomainException($"Descrição deve ter no máximo {MaxBioLength} caracteres.");
        }

        if (!ProfileTextRules.IsAllowedBio(clean))
        {
            throw new DomainException("A descrição tem letras de um alfabeto ou caracteres que o Spearow não aceita.");
        }

        EnsureNoBlockedWord(clean, "Bio", "A descrição");

        return clean;
    }

    private static string? NormalizeFavoritePlatform(string? favoritePlatform) =>
        string.IsNullOrWhiteSpace(favoritePlatform)
            ? null
            : PlatformNormalizer.NormalizeOptionalUserPlatform(favoritePlatform)
              ?? throw new DomainException("Escolha uma plataforma da lista.");

    private static List<string> NormalizeOwnedPlatforms(IEnumerable<string> ownedPlatforms) =>
        ownedPlatforms
            .Where(p => !string.IsNullOrWhiteSpace(p))
            // Só a lista do site: o que vier de fora é ignorado.
            .Select(PlatformNormalizer.NormalizeOptionalUserPlatform)
            .OfType<string>()
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(20)
            .ToList();

    private static void EnsureNoBlockedWord(string text, string field, string subject)
    {
        if (BlockedWords.Find(text) is { } word)
        {
            throw new DomainException($"{subject} {BlockedWordMessage}", new RefusedText(field, text, word));
        }
    }

    /// <summary>Por que um campo ("Username", "Nome" ou "Bio") não aceitaria o texto; nulo se aceitaria.</summary>
    public static string? ProblemWith(string field, string text)
    {
        try
        {
            if (field == "Username") EnsureUsernameAllowed(NormalizeUsername(text));
            else if (field == "Bio") NormalizeBio(text);
            else NormalizeDisplayName(text);
            return null;
        }
        catch (DomainException ex) when (ex.Refused is not null)
        {
            return $"tem “{ex.Refused.Word}”.";
        }
        catch (DomainException ex)
        {
            return ex.Message;
        }
    }

    private static void EnsureUsernameAllowed(string handle)
    {
        if (!UsernamePattern().IsMatch(handle))
        {
            throw new DomainException(InvalidUsernameMessage);
        }

        if (ReservedUsernames.Contains(handle))
        {
            throw new DomainException("Este username é reservado.");
        }

        EnsureNoBlockedWord(handle, "Username", "O username");
    }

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

    private string? NormalizeAndValidateAvatarUrl(string? rawAvatarUrl)
    {
        if (string.IsNullOrWhiteSpace(rawAvatarUrl))
        {
            return null;
        }

        // Só a própria foto: nem link externo, nem o arquivo de outro jogador.
        var trimmed = rawAvatarUrl.Trim();
        if (trimmed.StartsWith($"{AvatarPathPrefix}{Id:N}.webp", StringComparison.Ordinal))
        {
            return trimmed;
        }

        throw new DomainException("Formato de foto de perfil inválido. Envie um arquivo PNG, JPG, WEBP ou GIF.");
    }

    public void SetPasswordHash(string passwordHash) => PasswordHash = passwordHash;
    public void RecordIp(string ipHash) => LastIpHash = ipHash;

    /// <summary>A equipe muda o cargo; o de Dono só nasce na criação da conta.</summary>
    public void ChangeRole(UserRole role)
    {
        if (Role == UserRole.Owner || role == UserRole.Owner)
        {
            throw new DomainException("O cargo de Dono não muda pelo site.");
        }

        Role = role;
    }

    /// <summary>A equipe tira um conteúdo ofensivo sem precisar punir.</summary>
    public void ClearByStaff(bool bio, bool avatar, bool displayName)
    {
        if (bio) Bio = null;
        if (avatar) AvatarUrl = null;
        if (displayName) DisplayName = Username;
    }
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

        EnsureUsernameAllowed(handle);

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
