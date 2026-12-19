using System.Security.Claims;

namespace Api.Endpoints;

internal static class EndpointHelpers
{
    internal static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
