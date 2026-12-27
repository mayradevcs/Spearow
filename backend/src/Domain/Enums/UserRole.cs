namespace Domain.Enums;

/// <summary>Cargo no site, do menor para o maior. O número vai para o banco: não reordene.</summary>
public enum UserRole
{
    Player = 0,
    Contributor = 1,
    Moderator = 2,
    Admin = 3,
    Owner = 4
}
