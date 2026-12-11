namespace Infrastructure.ExternalApis.Igdb;

public sealed class IgdbOptions
{
    public const string SectionName = "Twitch";

    public string ClientId { get; set; } = string.Empty;
    public string ClientSecret { get; set; } = string.Empty;
    public string TwitchTokenUrl { get; set; } = "https://id.twitch.tv/oauth2/token";
    public string IgdbBaseUrl { get; set; } = "https://api.igdb.com/v4";
}
