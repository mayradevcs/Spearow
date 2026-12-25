using System.ComponentModel.DataAnnotations;
using Domain.Enums;

namespace Application.DTOs;

public sealed record RegisterRequest(
    [Required] string DisplayName,
    [Required] string Username,
    [Required, EmailAddress] string Email,
    [Required, MinLength(8)] string Password);

public sealed record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password);

public sealed record ConfirmEmailRequest([Required] string Token);

public sealed record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required, MinLength(8)] string NewPassword);

public sealed record ChangeEmailRequest(
    [Required, EmailAddress, MaxLength(254)] string NewEmail,
    [Required] string CurrentPassword);

public sealed record ConfirmEmailChangeRequest([Required] string Code);

public sealed record ForgotPasswordRequest([Required, EmailAddress] string Email);

public sealed record ResetPasswordRequest(
    [Required, EmailAddress] string Email,
    [Required] string Code,
    [Required, MinLength(8)] string NewPassword);

public sealed record UpdatePrivacyRequest(
    bool IsProfilePublic,
    bool IsListedInDiscover,
    bool ShowActivityToFriends,
    bool AllowFriendRequests,
    FriendListVisibility FriendListVisibility);

public sealed record ChangeUsernameRequest(
    [Required, MaxLength(31)] string NewUsername,
    [Required] string CurrentPassword);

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
