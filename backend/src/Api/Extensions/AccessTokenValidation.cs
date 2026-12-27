using System.Security.Claims;
using Infrastructure.Data;
using Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;

namespace Api.Extensions;

/// <summary>
/// Recusa um access token ainda dentro dos 15 minutos quando a conta foi excluída
/// ou a sessão que o emitiu foi revogada.
/// </summary>
internal static class AccessTokenValidation
{
    public static async Task RejectRevokedAsync(TokenValidatedContext context)
    {
        var principal = context.Principal;
        if (!Guid.TryParse(principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            context.Fail("Token sem usuário.");
            return;
        }

        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
        var ct = context.HttpContext.RequestAborted;

        var stillValid = Guid.TryParse(principal.FindFirstValue(AuthTokenService.SessionIdClaim), out var sessionId)
            ? await db.RefreshTokens.AnyAsync(
                t => t.FamilyId == sessionId && t.UserId == userId && t.RevokedAt == null,
                ct)
            : await db.Users.AnyAsync(u => u.Id == userId, ct);

        if (!stillValid)
        {
            context.Fail("Sessão encerrada.");
        }
    }
}
