using System.Text.Json.Serialization;

namespace Domain.Enums;

[JsonConverter(typeof(JsonStringEnumConverter<FriendListVisibility>))]
public enum FriendListVisibility
{
    Friends = 0,
    Everyone = 1,
    Nobody = 2
}
