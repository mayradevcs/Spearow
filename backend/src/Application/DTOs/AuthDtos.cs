using System.ComponentModel.DataAnnotations;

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

public sealed record AuthTokenResponse(
    string AccessToken,
    Guid PlayerId,
    string DisplayName,
    string Username,
    string? AvatarUrl = null);
