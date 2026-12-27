using System.Text.Json.Serialization;

namespace Infrastructure.ExternalApis.Igdb;

public sealed partial class IgdbCatalogService
{
    private sealed record TwitchTokenPayload(
        [property: JsonPropertyName("access_token")] string AccessToken,
        [property: JsonPropertyName("expires_in")] int ExpiresIn);

    private sealed record IgdbGamePayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("slug")] string Slug,
        [property: JsonPropertyName("summary")] string? Summary,
        [property: JsonPropertyName("first_release_date")] long? FirstReleaseDate,
        [property: JsonPropertyName("cover")] IgdbCoverPayload? Cover,
        [property: JsonPropertyName("genres")] List<IgdbNamedPayload>? Genres,
        [property: JsonPropertyName("platforms")] List<IgdbPlatformPayload>? Platforms,
        [property: JsonPropertyName("themes")] List<IgdbNamedPayload>? Themes,
        [property: JsonPropertyName("involved_companies")] List<IgdbInvolvedCompanyPayload>? InvolvedCompanies,
        [property: JsonPropertyName("franchises")] List<IgdbFranchisePayload>? Franchises = null,
        [property: JsonPropertyName("franchise")] IgdbFranchisePayload? Franchise = null,
        [property: JsonPropertyName("collections")] List<IgdbFranchisePayload>? Collections = null,
        [property: JsonPropertyName("collection")] IgdbFranchisePayload? Collection = null,
        [property: JsonPropertyName("version_parent")] int? VersionParent = null,
        [property: JsonPropertyName("parent_game")] int? ParentGame = null,
        [property: JsonPropertyName("game_type")] int? GameType = null,
        [property: JsonPropertyName("game_modes")] List<int>? GameModes = null,
        [property: JsonPropertyName("game_status")] int? GameStatus = null,
        [property: JsonPropertyName("artworks")] List<IgdbArtworkPayload>? Artworks = null,
        [property: JsonPropertyName("screenshots")] List<IgdbCoverPayload>? Screenshots = null,
        [property: JsonPropertyName("hypes")] int Hypes = 0,
        [property: JsonPropertyName("release_dates")] List<IgdbReleaseDatePayload>? ReleaseDates = null,
        [property: JsonPropertyName("total_rating_count")] int TotalRatingCount = 0);

    private sealed record IgdbReleaseDatePayload(
        [property: JsonPropertyName("date")] long? Date,
        [property: JsonPropertyName("date_format")] int? DateFormat);

    private sealed record IgdbKnownGamePayload(
        [property: JsonPropertyName("franchises")] List<int>? Franchises,
        [property: JsonPropertyName("franchise")] int? Franchise,
        [property: JsonPropertyName("collections")] List<int>? Collections,
        [property: JsonPropertyName("involved_companies")] List<IgdbCompanyRefPayload>? InvolvedCompanies,
        [property: JsonPropertyName("total_rating_count")] int TotalRatingCount);

    private sealed record IgdbCompanyRefPayload(
        [property: JsonPropertyName("developer")] bool Developer,
        [property: JsonPropertyName("company")] int Company);

    private sealed record IgdbFranchisePayload(
        [property: JsonPropertyName("slug")] string? Slug,
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("id")] int? Id = null);

    private sealed record IgdbPlatformPayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string? Name = null,
        [property: JsonPropertyName("abbreviation")] string? Abbreviation = null);

    private sealed record IgdbCoverPayload(
        [property: JsonPropertyName("image_id")] string? ImageId);

    private sealed record IgdbArtworkPayload(
        [property: JsonPropertyName("image_id")] string? ImageId,
        [property: JsonPropertyName("width")] int? Width = null,
        [property: JsonPropertyName("height")] int? Height = null,
        [property: JsonPropertyName("artwork_type")] int? ArtworkType = null);

    private sealed record IgdbNamedPayload(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("id")] int? Id = null);

    private sealed record IgdbInvolvedCompanyPayload(
        [property: JsonPropertyName("developer")] bool? Developer,
        [property: JsonPropertyName("company")] IgdbNamedPayload? Company);

    private sealed record IgdbChildPlatformPayload(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("platforms")] List<IgdbPlatformPayload>? Platforms,
        [property: JsonPropertyName("game_type")] int? GameType = null,
        [property: JsonPropertyName("version_parent")] int? VersionParent = null,
        [property: JsonPropertyName("parent_game")] int? ParentGame = null);

    private sealed record IgdbMultiQueryResult(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("result")] List<IgdbGamePayload>? Result);
}
