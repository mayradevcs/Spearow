using Domain.Entities;
using Domain.Exceptions;
using SkiaSharp;

namespace Infrastructure.Media;

/// <summary>
/// Imagens guardadas no disco do servidor e servidas em <see cref="RequestPath"/>. O banco guarda só o caminho.
/// </summary>
public sealed class MediaStore
{
    public const string RequestPath = "/api/media";

    private const int AvatarSize = 256;
    private const int MaxAvatarDataUrlLength = 500_000;
    private const int MaxSourceSide = 4096;

    public MediaStore(string rootPath)
    {
        RootPath = Path.GetFullPath(rootPath);
        Directory.CreateDirectory(RootPath);
    }

    public string RootPath { get; }

    /// <summary>Recria a foto enviada: o que vai para o disco é sempre um WebP gerado aqui.</summary>
    public static byte[] EncodeAvatar(string dataUrl)
    {
        var comma = dataUrl.IndexOf(',');
        if (dataUrl.Length > MaxAvatarDataUrlLength || comma < 0 || !dataUrl[..comma].EndsWith(";base64", StringComparison.OrdinalIgnoreCase))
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
        // Dimensões conferidas antes de decodificar: arquivo pequeno pode pedir memória enorme.
        if (codec is null || codec.Info.Width > MaxSourceSide || codec.Info.Height > MaxSourceSide)
        {
            throw InvalidImage();
        }

        using var source = SKBitmap.Decode(codec) ?? throw InvalidImage();
        var side = Math.Min(source.Width, source.Height);
        var target = Math.Min(AvatarSize, side);
        using var surface = SKSurface.Create(new SKImageInfo(target, target));
        using var image = SKImage.FromBitmap(source);
        var crop = SKRect.Create((source.Width - side) / 2f, (source.Height - side) / 2f, side, side);
        surface.Canvas.DrawImage(image, crop, SKRect.Create(target, target), new SKSamplingOptions(SKCubicResampler.Mitchell));
        using var snapshot = surface.Snapshot();
        using var encoded = snapshot.Encode(SKEncodedImageFormat.Webp, 85);
        return encoded.ToArray();
    }

    /// <summary>Um arquivo por jogador: a troca sobrescreve. A versão no endereço fura o cache do navegador.</summary>
    public static string AvatarUrl(Guid userId, long version) =>
        $"{User.AvatarPathPrefix}{userId:N}.webp?v={version}";

    public Task WriteAvatarAsync(Guid userId, byte[] image, CancellationToken ct) =>
        WriteAsync(AvatarFile(userId), image, ct);

    public void DeleteAvatar(Guid userId) => File.Delete(AvatarFile(userId));

    /// <summary>Grava num temporário e renomeia, para ninguém ler um arquivo pela metade.</summary>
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
