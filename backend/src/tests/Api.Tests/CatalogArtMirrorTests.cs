using Api.Features.Media;
using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.Media;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;

namespace Api.Tests;

public sealed class CatalogArtMirrorTests
{
    private sealed class FakeIgdb : HttpMessageHandler, IHttpClientFactory
    {
        private static readonly byte[] Png = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==");

        public List<string> Requests { get; } = [];
        public HttpClient CreateClient(string name) => new(this, disposeHandler: false);

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests.Add(request.RequestUri!.ToString());
            return Task.FromResult(new HttpResponseMessage { Content = new ByteArrayContent(Png) });
        }
    }

    [Test]
    public async Task SyncAsync_CopiesIgdbArtOnce_AndDropsReplacedBanner()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var services = new ServiceCollection()
            .AddDbContext<AppDbContext>(o => o.UseSqlite(connection))
            .BuildServiceProvider();
        var folder = Directory.CreateTempSubdirectory("spearow-artes-").FullName;
        var igdb = new FakeIgdb();
        var mirror = new CatalogArtMirror(
            services.GetRequiredService<IServiceScopeFactory>(), igdb, new MediaStore(folder), TimeProvider.System, NullLogger<CatalogArtMirror>.Instance);

        using (var scope = services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.EnsureCreatedAsync();
            db.Games.Add(Game.Create(
                1, "Jogo", "jogo",
                "https://images.igdb.com/igdb/image/upload/t_cover_big/capa1.jpg", 2020,
                bannerUrl: "https://images.igdb.com/igdb/image/upload/t_screenshot_big/arte1.jpg"));
            db.Games.Add(Game.Create(2, "Outro", "outro", "https://exemplo.com/t_cover_big/x.jpg", 2020));
            await db.SaveChangesAsync();
        }

        await mirror.SyncAsync(CancellationToken.None);
        await mirror.SyncAsync(CancellationToken.None);

        Assert.That(igdb.Requests, Has.Count.EqualTo(3));
        Assert.That(File.Exists(Path.Combine(folder, "igdb", "cover_big", "capa1.webp")), Is.True);
        Assert.That(File.Exists(Path.Combine(folder, "igdb", "cover_big_2x", "capa1.webp")), Is.True);
        Assert.That(File.Exists(Path.Combine(folder, "igdb", "1080p", "arte1.webp")), Is.True);

        using (var scope = services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var game = await db.Games.SingleAsync(g => g.IgdbId == 1);
            game.UpdateMetadata(null, null, null, null, null, null, null, null, null,
                bannerUrl: "https://images.igdb.com/igdb/image/upload/t_screenshot_big/arte2.jpg");
            await db.SaveChangesAsync();
        }

        await mirror.SyncAsync(CancellationToken.None);

        Assert.That(File.Exists(Path.Combine(folder, "igdb", "1080p", "arte2.webp")), Is.True);
        Assert.That(File.Exists(Path.Combine(folder, "igdb", "1080p", "arte1.webp")), Is.False);
        Directory.Delete(folder, recursive: true);
    }

    [Test]
    public async Task SyncAsync_KeepsPublishedArt_AndDeletesItWhenNoLongerUsed()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var services = new ServiceCollection()
            .AddDbContext<AppDbContext>(o => o.UseSqlite(connection))
            .BuildServiceProvider();
        var folder = Directory.CreateTempSubdirectory("spearow-artes-").FullName;
        var mirror = new CatalogArtMirror(
            services.GetRequiredService<IServiceScopeFactory>(), new FakeIgdb(), new MediaStore(folder), TimeProvider.System, NullLogger<CatalogArtMirror>.Instance);
        var file = Path.Combine(folder, "art", "abc.webp");

        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureCreatedAsync();
        var player = User.Create("Jogador", "jogador", "jogador@exemplo.com", DateTimeOffset.UtcNow);
        player.SetProfileLayout("""{"highlightArtUrl":"/api/media/art/abc.webp"}""", DateTimeOffset.UtcNow);
        db.Users.Add(player);
        await db.SaveChangesAsync();

        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        await File.WriteAllBytesAsync(file, [1]);
        File.SetLastWriteTimeUtc(file, DateTime.UnixEpoch);
        await mirror.SyncAsync(CancellationToken.None);
        Assert.That(File.Exists(file), Is.True);

        player.SetProfileLayout("{}", DateTimeOffset.UtcNow);
        await db.SaveChangesAsync();
        await mirror.SyncAsync(CancellationToken.None);
        Assert.That(File.Exists(file), Is.False);
    }
}
