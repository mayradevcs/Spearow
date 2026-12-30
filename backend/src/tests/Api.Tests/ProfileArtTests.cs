using System.Net;
using System.Net.Http.Json;
using Api.Features.Media;
using Application.Contracts;
using Domain.Enums;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;
using SkiaSharp;

namespace Api.Tests;

[TestFixture]
public sealed class ProfileArtTests
{
    private const string Hero = "https://cdn2.steamgriddb.com/hero/primeira.png";
    private const string OtherHero = "https://cdn2.steamgriddb.com/hero/segunda.png";

    private sealed class FakeCdn : HttpMessageHandler
    {
        public Func<HttpResponseMessage> Respond { get; set; } = () => Ok(Png(3840, 1240));

        public int Requests { get; private set; }

        public static HttpResponseMessage Ok(byte[] content) => new() { Content = new ByteArrayContent(content) };

        public static byte[] Png(int width, int height)
        {
            using var bitmap = new SKBitmap(width, height);
            bitmap.Erase(SKColors.Purple);
            using var data = bitmap.Encode(SKEncodedImageFormat.Png, 100);
            return data.ToArray();
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests++;
            return Task.FromResult(Respond());
        }
    }

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;
    private FakeCdn _cdn = null!;
    private string _folder = null!;
    private Guid _gameId;

    [SetUp]
    public async Task SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _cdn = new FakeCdn();
        _folder = Directory.CreateTempSubdirectory("spearow-destaque-").FullName;
        _factory = ApiTestHost.CreateFactory(_connection, configureServices: services =>
        {
            services.AddSingleton(new MediaStore(_folder));
            services.AddHttpClient(MediaStore.DownloadClient).ConfigurePrimaryHttpMessageHandler(() => _cdn);
        });
        _client = _factory.CreateAuthenticatedClient(DatabaseSeeder.DefaultPlayerId, "mayra");

        using var scope = _factory.Services.CreateScope();
        _gameId = await scope.ServiceProvider.GetRequiredService<AppDbContext>().UserGames
            .Where(ug => ug.UserId == DatabaseSeeder.DefaultPlayerId && ug.Runs.Any(r => r.Status == GameStatus.Completed))
            .Select(ug => ug.GameId)
            .FirstAsync();
    }

    [TearDown]
    public void TearDown()
    {
        _client.Dispose();
        _factory.Dispose();
        _cdn.Dispose();
        _connection.Dispose();
        Directory.Delete(_folder, recursive: true);
    }

    private Task<HttpResponseMessage> PublishAsync(string url) =>
        _client.PutAsJsonAsync("/api/profile/layout?publish=true",
            ProfileLayoutDto.Default with { HighlightGameId = _gameId, HighlightArtUrl = url });

    private async Task<string?> SavedArtAsync() =>
        (await _client.GetFromJsonAsync<ProfileLayoutDto>("/api/profile/layout"))!.HighlightArtUrl;

    private string[] ArtFiles()
    {
        var art = Path.Combine(_folder, "art");
        return Directory.Exists(art) ? [.. Directory.GetFiles(art).Select(f => Path.GetFileName(f)!)] : [];
    }

    [Test]
    public async Task Publish_SavesWebpNoWiderThan1920()
    {
        await PublishAsync(Hero);

        Assert.That(await SavedArtAsync(), Is.EqualTo("/api/media/art/primeira.webp"));
        using var codec = SKCodec.Create(Path.Combine(_folder, "art", "primeira.webp"));
        Assert.Multiple(() =>
        {
            Assert.That(codec.EncodedFormat, Is.EqualTo(SKEncodedImageFormat.Webp));
            Assert.That(codec.Info.Width, Is.EqualTo(1920));
            Assert.That(codec.Info.Height, Is.EqualTo(620));
        });
    }

    private static IEnumerable<TestCaseData> Failures()
    {
        yield return new TestCaseData((Func<HttpResponseMessage>)(() => throw new TaskCanceledException())).SetName("Publish_Timeout");
        yield return new TestCaseData((Func<HttpResponseMessage>)(() => new HttpResponseMessage(HttpStatusCode.Redirect))).SetName("Publish_Redirect");
        yield return new TestCaseData((Func<HttpResponseMessage>)(() => FakeCdn.Ok([1, 2, 3]))).SetName("Publish_NotAnImage");
        yield return new TestCaseData((Func<HttpResponseMessage>)(() => FakeCdn.Ok(FakeCdn.Png(5000, 10)))).SetName("Publish_TooLargeResolution");
        yield return new TestCaseData((Func<HttpResponseMessage>)(() => FakeCdn.Ok(new byte[MediaStore.MaxDownloadBytes + 1]))).SetName("Publish_TooManyBytes");
    }

    [TestCaseSource(nameof(Failures))]
    public async Task Publish_Failure_KeepsSourceAndWritesNothing(Func<HttpResponseMessage> respond)
    {
        _cdn.Respond = respond;

        var response = await PublishAsync(Hero);

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await SavedArtAsync(), Is.EqualTo(Hero));
        Assert.That(ArtFiles(), Is.Empty);
    }

    [TestCase("https://exemplo.com/hero/x.png")]
    [TestCase("http://cdn2.steamgriddb.com/hero/x.png")]
    [TestCase("/api/media/art/../x.webp")]
    public async Task Publish_ForeignUrl_IsRejectedWithoutDownloading(string url)
    {
        var response = await PublishAsync(url);

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(_cdn.Requests, Is.Zero);
    }

    [Test]
    public async Task SavedArtThatStoppedBeingValid_IsDroppedInsteadOfBlockingTheSave()
    {
        await PublishAsync(Hero);
        await PublishAsync("/api/media/art/primeira.webp");
        File.Delete(Path.Combine(_folder, "art", "primeira.webp"));

        var response = await _client.PutAsJsonAsync("/api/profile/layout",
            ProfileLayoutDto.Default with { HighlightGameId = _gameId, HighlightArtUrl = "/api/media/art/primeira.webp" });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await SavedArtAsync(), Is.Null);
    }

    [Test]
    public async Task ReplacedArt_IsDeletedAfterTheGracePeriod_EvenIfAnotherDownloadFails()
    {
        await PublishAsync(Hero);
        await PublishAsync(OtherHero);
        File.SetLastWriteTimeUtc(Path.Combine(_folder, "art", "primeira.webp"), DateTime.UnixEpoch);
        _cdn.Respond = () => new HttpResponseMessage(HttpStatusCode.InternalServerError);
        var mirror = new CatalogArtMirror(
            _factory.Services.GetRequiredService<IServiceScopeFactory>(),
            _factory.Services.GetRequiredService<IHttpClientFactory>(),
            _factory.Services.GetRequiredService<MediaStore>(),
            TimeProvider.System,
            NullLogger<CatalogArtMirror>.Instance);

        await mirror.SyncAsync(CancellationToken.None);

        Assert.That(ArtFiles(), Is.EqualTo(new[] { "segunda.webp" }));
    }
}
