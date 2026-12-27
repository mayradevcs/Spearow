using System.Net;
using System.Text;
using Infrastructure.ExternalApis.Igdb;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public sealed class IgdbTrendingGamesTests
{
    [Test]
    public async Task GetTrendingAsync_KeepsThePopularityOrder_AndCaches()
    {
        using var handler = new Handler();
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new IgdbOptions { ClientId = "id", ClientSecret = "segredo" });
        var service = new IgdbCatalogService(httpClient, cache, options);

        var first = await service.GetTrendingAsync(CancellationToken.None);
        await service.GetTrendingAsync(CancellationToken.None);

        Assert.That(first.Select(g => g.Title), Is.EqualTo(new[] { "Segundo Id", "Primeiro Id" }));
        Assert.That(handler.Requests, Is.EqualTo(new[] { "popularity_primitives", "games" }));
    }

    private sealed class Handler : HttpMessageHandler
    {
        public List<string> Requests { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var resource = request.RequestUri!.AbsolutePath.Split('/').Last();
            var json = resource switch
            {
                "popularity_primitives" => """[{"game_id":2},{"game_id":1},{"game_id":3}]""",
                "games" => """
                    [{"id":1,"name":"Primeiro Id","slug":"um","cover":{"image_id":"co1"}},
                     {"id":2,"name":"Segundo Id","slug":"dois","cover":{"image_id":"co2"}}]
                    """,
                _ => """{"access_token":"token","expires_in":3600}"""
            };
            if (resource is "popularity_primitives" or "games")
            {
                Requests.Add(resource);
            }

            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json")
            });
        }
    }
}
