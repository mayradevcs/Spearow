namespace Domain.Entities;

/// <summary>Navegador que já entrou na conta, identificado pelo hash de um cookie próprio.</summary>
public sealed class KnownDevice
{
    private KnownDevice() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string DeviceHashSha256 { get; private set; } = string.Empty;
    public DateTimeOffset FirstSeenAtUtc { get; private set; }

    public static KnownDevice Create(Guid userId, string deviceHashSha256, DateTimeOffset now) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            DeviceHashSha256 = deviceHashSha256,
            FirstSeenAtUtc = now.ToUniversalTime()
        };
}
