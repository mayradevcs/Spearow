using System.Net;
using System.Text;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public sealed class IgdbUpcomingGamesTests
{
    [Test]
    public async Task GetUpcomingAsync_KeepsKnownSeriesStudiosOrHugeHype_WithExactDay_OrderedByDate_AndCaches()
    {
        using var handler = new Handler(
            [
                Game(1, "Muito Esperado", "2027-04-07", hypes: 160),
                Game(2, "Sem Dia Certo", "2027-03-01", hypes: 200, dateFormat: 3),
                Game(3, "Serie Grande", "2027-01-15", hypes: 20, franchiseId: 7),
                Game(4, "Estudio Grande", "2027-03-18", hypes: 60, studioId: 5),
                Game(5, "Estudio Grande Pouco Esperado", "2027-03-05", hypes: 30, studioId: 5),
                Game(6, "Novo E Desconhecido", "2027-02-05", hypes: 100, franchiseId: 8, studioId: 6)
            ],
            """
            [{"franchises":[7],"total_rating_count":350},
             {"total_rating_count":900,"involved_companies":[{"company":5,"developer":true},{"company":6,"developer":false}]}]
            """);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "id", ClientSecret = "segredo" });
        var service = new IgdbCatalogService(httpClient, cache, options);

        var first = await service.GetUpcomingAsync(CancellationToken.None);
        await service.GetUpcomingAsync(CancellationToken.None);

        Assert.That(first.Select(g => g.Title), Is.EqualTo(new[] { "Serie Grande", "Estudio Grande", "Muito Esperado" }));
        Assert.That(handler.GameQueries, Has.Count.EqualTo(2));
    }

    private static string Game(int id, string name, string day, int hypes, int dateFormat = 0, int franchiseId = 0, int studioId = 0)
    {
        var release = DateTimeOffset.Parse($"{day}T00:00:00Z").ToUnixTimeSeconds();
        var franchises = franchiseId > 0 ? $$""","franchises":[{"id":{{franchiseId}}}]""" : "";
        var studios = studioId > 0 ? $$$""","involved_companies":[{"developer":true,"company":{"id":{{{studioId}}}}}]""" : "";
        return $$$"""{"id":{{{id}}},"name":"{{{name}}}","slug":"jogo-{{{id}}}","first_release_date":{{{release}}},"hypes":{{{hypes}}},"release_dates":[{"date":{{{release}}},"date_format":{{{dateFormat}}}}],"cover":{"image_id":"co1"}{{{franchises}}}{{{studios}}}}""";
    }

    private sealed class Handler(string[] games, string bigSeries) : HttpMessageHandler
    {
        public List<string> GameQueries { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            string json;
            if (request.RequestUri!.AbsolutePath.EndsWith("/games", StringComparison.Ordinal))
            {
                GameQueries.Add(await request.Content!.ReadAsStringAsync(ct));
                json = GameQueries.Count == 1 ? $"[{string.Join(',', games)}]" : bigSeries;
            }
            else
            {
                json = """{"access_token":"token","expires_in":3600}""";
            }

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json")
            };
        }
    }
}
