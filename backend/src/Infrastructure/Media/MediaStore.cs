using Domain.Entities;
using Domain.Exceptions;
using SkiaSharp;

namespace Infrastructure.Media;

public sealed class MediaStore
{
    public const string RequestPath = "/api/media";

    private const int AvatarSize = 256;
    private const int CoverWidth = 528;
    private const int CoverHeight = 704;
    private const int BannerWidth = 1600;
    private const int BannerHeight = 900;
    private const int MaxBannerDataUrlLength = 900_000;
    private const int MaxImageDataUrlLength = 500_000;
    private const int MaxSourceSide = 4096;
    private const int ArtWidth = 1920;
    private const int ArtQuality = 82;
    public const string ArtPathPrefix = "/api/media/art/";
    public const string DownloadClient = "artes";
    public const int MaxDownloadBytes = 15 * 1024 * 1024;
    public const string CoverPathPrefix = "/api/media/covers/";

    public MediaStore(string rootPath)
    {
        RootPath = Path.GetFullPath(rootPath);
        Directory.CreateDirectory(RootPath);
    }

    public string RootPath { get; }

    public static byte[] EncodeAvatar(string dataUrl) => Encode(dataUrl, AvatarSize, AvatarSize);

    public static byte[] EncodeCover(string dataUrl) => Encode(dataUrl, CoverWidth, CoverHeight);

    public static byte[] EncodeBanner(string dataUrl) => Encode(dataUrl, BannerWidth, BannerHeight, MaxBannerDataUrlLength);

    public static string BannerUrl(Guid artId) => $"{RequestPath}/banners/{artId:N}.webp";

    public Task WriteBannerAsync(Guid artId, byte[] image, CancellationToken ct) =>
        WriteAsync(Path.Combine(RootPath, "banners", $"{artId:N}.webp"), image, ct);

    public static byte[] EncodeArt(byte[] source)
    {
        using var data = SKData.CreateCopy(source);
        using var codec = SKCodec.Create(data);
        if (codec is null || codec.Info.Width > MaxSourceSide || codec.Info.Height > MaxSourceSide)
        {
            throw InvalidImage();
        }

        using var bitmap = SKBitmap.Decode(codec) ?? throw InvalidImage();
        var scale = Math.Min(1f, (float)ArtWidth / bitmap.Width);
        var info = new SKImageInfo(
            Math.Max(1, (int)Math.Round(bitmap.Width * scale)), Math.Max(1, (int)Math.Round(bitmap.Height * scale)));
        using var surface = SKSurface.Create(info);
        using var image = SKImage.FromBitmap(bitmap);
        surface.Canvas.DrawImage(image, SKRect.Create(info.Width, info.Height), new SKSamplingOptions(SKCubicResampler.Mitchell));
        using var snapshot = surface.Snapshot();
        using var encoded = snapshot.Encode(SKEncodedImageFormat.Webp, ArtQuality);
        return encoded.ToArray();
    }

    public string ArtFile(string url) => Path.Combine(RootPath, "art", Path.GetFileName(url));

    private static byte[] Encode(string dataUrl, int width, int height, int maxLength = MaxImageDataUrlLength)
    {
        var comma = dataUrl.IndexOf(',');
        if (dataUrl.Length > maxLength || comma < 0 || !dataUrl[..comma].EndsWith(";base64", StringComparison.OrdinalIgnoreCase))
        {
            throw InvalidImage();
        }

        var buffer = new byte[dataUrl.Length];
        if (!Convert.TryFromBase64String(dataUrl[(comma + 1)..], buffer, out var length))
        {
            throw InvalidImage();
        }

        using var data = SKData.CreateCopy(buffer.AsSpan(0, length));
        using var codec = SKCodec.Create(data);
        if (codec is null || codec.Info.Width > MaxSourceSide || codec.Info.Height > MaxSourceSide)
        {
            throw InvalidImage();
        }

        using var source = SKBitmap.Decode(codec) ?? throw InvalidImage();
        var scale = Math.Min((float)source.Width / width, (float)source.Height / height);
        var (cropWidth, cropHeight) = (width * scale, height * scale);
        var shrink = Math.Min(1f, scale);
        var info = new SKImageInfo(
            Math.Max(1, (int)Math.Round(width * shrink)), Math.Max(1, (int)Math.Round(height * shrink)));
        using var surface = SKSurface.Create(info);
        using var image = SKImage.FromBitmap(source);
        var crop = SKRect.Create((source.Width - cropWidth) / 2, (source.Height - cropHeight) / 2, cropWidth, cropHeight);
        surface.Canvas.DrawImage(image, crop, SKRect.Create(info.Width, info.Height), new SKSamplingOptions(SKCubicResampler.Mitchell));
        using var snapshot = surface.Snapshot();
        using var encoded = snapshot.Encode(SKEncodedImageFormat.Webp, 85);
        return encoded.ToArray();
    }

    public static string CoverUrl(Guid suggestionId) => $"{CoverPathPrefix}{suggestionId:N}.webp";

    public Task WriteCoverAsync(Guid suggestionId, byte[] image, CancellationToken ct) =>
        WriteAsync(Path.Combine(RootPath, "covers", $"{suggestionId:N}.webp"), image, ct);

    public static string AvatarUrl(Guid userId, long version) =>
        $"{User.AvatarPathPrefix}{userId:N}.webp?v={version}";

    public Task WriteAvatarAsync(Guid userId, byte[] image, CancellationToken ct) =>
        WriteAsync(AvatarFile(userId), image, ct);

    public void DeleteAvatar(Guid userId) => File.Delete(AvatarFile(userId));

    public async Task WriteAsync(string path, byte[] content, CancellationToken ct)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = $"{path}.{Guid.NewGuid():N}.tmp";
        await File.WriteAllBytesAsync(temporary, content, ct);
        File.Move(temporary, path, overwrite: true);
    }

    private string AvatarFile(Guid userId)
    {
        var folder = Path.Combine(RootPath, "avatars");
        Directory.CreateDirectory(folder);
        return Path.Combine(folder, $"{userId:N}.webp");
    }

    private static DomainException InvalidImage() =>
        new("Não foi possível ler a imagem. Envie um arquivo PNG, JPG, WEBP ou GIF.");
}
