using Domain.Enums;
using Domain.Exceptions;

namespace Domain.Entities;

public sealed partial class Game
{
    public bool IsUnreleased(DateTimeOffset nowUtc) =>
        IsReleaseDateInFuture(FirstReleaseDate, nowUtc);

    public static bool IsReleaseDateInFuture(DateTimeOffset? firstReleaseDate, DateTimeOffset nowUtc) =>
        firstReleaseDate.HasValue && firstReleaseDate.Value > nowUtc;

    public static void EnsureStatusAllowed(DateTimeOffset? firstReleaseDate, GameStatus status, DateTimeOffset nowUtc)
    {
        if (IsReleaseDateInFuture(firstReleaseDate, nowUtc) && status != GameStatus.WantToPlay)
        {
            throw new DomainException(UnreleasedGameStatusRejectionMessage);
        }
    }

    public void EnsureStatusAllowed(GameStatus status, DateTimeOffset nowUtc) =>
        EnsureStatusAllowed(FirstReleaseDate, status, nowUtc);
}
