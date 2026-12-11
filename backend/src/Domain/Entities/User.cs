using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed class User
{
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
    public bool IsPublicProfile { get; private set; }
    public bool IsProfilePublic { get; private set; } = true;

    public static User Create(string displayName, string username, string email)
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
            IsPublicProfile = false,
            IsProfilePublic = true
        };
    }

    public void UpdateProfile(
        string displayName,
        string username,
        string? bio,
        string? favoritePlatform,
        AvatarColor avatarColor,
        bool? isPublicProfile = null)
    {
        var cleanDisplay = displayName?.Trim() ?? string.Empty;
        var cleanHandle = NormalizeUsername(username);

        if (string.IsNullOrWhiteSpace(cleanDisplay) || string.IsNullOrWhiteSpace(cleanHandle))
        {
            throw new DomainException("Nome de exibição e username não podem ficar vazios.");
        }

        DisplayName = cleanDisplay;
        Username = cleanHandle;
        NormalizedUsername = cleanHandle;
        Bio = string.IsNullOrWhiteSpace(bio) ? null : bio.Trim();
        FavoritePlatform = string.IsNullOrWhiteSpace(favoritePlatform) ? null : favoritePlatform.Trim();
        AvatarColor = avatarColor;
        if (isPublicProfile.HasValue)
        {
            IsPublicProfile = isPublicProfile.Value;
        }
    }

    public void SetPasswordHash(string passwordHash) => PasswordHash = passwordHash;
    public void ConfirmEmail() => EmailConfirmed = true;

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
