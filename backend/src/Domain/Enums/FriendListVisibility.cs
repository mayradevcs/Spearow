using System.Text.Json.Serialization;

namespace Domain.Enums;

/// <summary>Quem pode abrir a lista de amigos, dentro do que o perfil já permite ver.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<FriendListVisibility>))]
public enum FriendListVisibility
{
    Friends = 0,
    Everyone = 1,
    Nobody = 2
}
