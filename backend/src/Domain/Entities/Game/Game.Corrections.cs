using Domain.Exceptions;

namespace Domain.Entities;

public sealed partial class Game
{
    public bool PlatformsLocked { get; private set; }

    public void CorrectPlatforms(IReadOnlyCollection<string> current, IEnumerable<string> add, IEnumerable<string> remove)
    {
        var next = NormalizePlatforms(current.Concat(add).Except(remove, StringComparer.OrdinalIgnoreCase));
        if (next.Count == 0)
        {
            throw new DomainException("O jogo precisa de pelo menos uma plataforma.");
        }

        OfficialPlatforms = next;
        PlatformsLocked = true;
    }

    public void CorrectCover(string coverUrl) => CoverUrl = coverUrl;

    public bool BannerLocked { get; private set; }

    public void CorrectBanner(string bannerUrl)
    {
        BannerUrl = bannerUrl;
        BannerLocked = true;
    }
}
