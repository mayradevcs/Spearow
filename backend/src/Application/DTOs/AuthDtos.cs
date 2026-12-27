using System.ComponentModel.DataAnnotations;
using Domain.Entities;
using Domain.Enums;

namespace Application.DTOs;

public static class PasswordLimits
{
    public const int MaxLength = 128;
}

public static class TwoFactorLimits
{
    public const int MaxCodeLength = 32;
}

public sealed record RegisterRequest(
    [Required, MaxLength(User.MaxDisplayNameLength)] string DisplayName,
    // +1 pelo "@" que a normalização tira.
    [Required, MaxLength(User.MaxUsernameLength + 1)] string Username,
    [Required, EmailAddress] string Email,
    [Required, MinLength(8), MaxLength(PasswordLimits.MaxLength)] string Password);

public sealed record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required, MaxLength(PasswordLimits.MaxLength)] string Password,
    [MaxLength(TwoFactorLimits.MaxCodeLength)] string? TwoFactorCode = null);

public sealed record ConfirmEmailRequest([Required] string Token);

public sealed record ChangePasswordRequest(
    [Required, MaxLength(PasswordLimits.MaxLength)] string CurrentPassword,
    [Required, MinLength(8), MaxLength(PasswordLimits.MaxLength)] string NewPassword);

public sealed record ChangeEmailRequest(
    [Required, EmailAddress, MaxLength(254)] string NewEmail,
    [Required, MaxLength(PasswordLimits.MaxLength)] string CurrentPassword);

public sealed record ConfirmEmailChangeRequest([Required] string Code);

public sealed record ForgotPasswordRequest([Required, EmailAddress] string Email);

public sealed record ResetPasswordRequest(
    [Required, EmailAddress] string Email,
    [Required] string Code,
    [Required, MinLength(8), MaxLength(PasswordLimits.MaxLength)] string NewPassword);

public sealed record UpdatePrivacyRequest(
    bool IsProfilePublic,
    bool IsListedInDiscover,
    bool ShowActivityToFriends,
    bool AllowFriendRequests,
    FriendListVisibility FriendListVisibility);

public sealed record ChangeUsernameRequest(
    [Required, MaxLength(User.MaxUsernameLength + 1)] string NewUsername,
    [Required, MaxLength(PasswordLimits.MaxLength)] string CurrentPassword);

public sealed record DeviceSessionDto(
    Guid Id,
    string? UserAgent,
    DateTimeOffset? LastActiveAtUtc,
    bool IsCurrent);

public sealed record AuthTokenResponse(
    string AccessToken,
    Guid PlayerId,
    string DisplayName,
    string Username,
    string? AvatarUrl = null);

public sealed record DeleteAccountRequest(
    [Required, MaxLength(PasswordLimits.MaxLength)] string CurrentPassword);

public sealed record TwoFactorPasswordRequest(
    [Required, MaxLength(PasswordLimits.MaxLength)] string CurrentPassword);

public sealed record EnableTwoFactorRequest(
    [Required, MaxLength(TwoFactorLimits.MaxCodeLength)] string Code);

public sealed record TwoFactorConfirmationRequest(
    [Required, MaxLength(PasswordLimits.MaxLength)] string CurrentPassword,
    [Required, MaxLength(TwoFactorLimits.MaxCodeLength)] string Code);

public sealed record TwoFactorStatusDto(bool Enabled, int RecoveryCodesLeft);

public sealed record TwoFactorSetupDto(string Secret, string QrCodeDataUrl);

public sealed record RecoveryCodesDto(IReadOnlyList<string> Codes);
