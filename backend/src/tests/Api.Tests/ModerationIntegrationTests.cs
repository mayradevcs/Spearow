using System.Net;
using System.Net.Http.Json;
using Application.DTOs;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace Api.Tests;

[TestFixture]
public class ModerationIntegrationTests
{
    private const string Password = "SenhaForte!2026";
    private const string OwnerPassword = "senha-longa-do-dono-2026";

    private SqliteConnection _connection = null!;
    private WebApplicationFactory<Program> _base = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private CapturingEmailSender _emails = null!;

    [SetUp]
    public void SetUp()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _emails = new CapturingEmailSender();
        _base = ApiTestHost.CreateFactory(_connection, _emails);
        _factory = _base.WithWebHostBuilder(b =>
        {
            b.UseSetting("Owner:Email", "dono@spearow.app");
            b.UseSetting("Owner:Password", OwnerPassword);
        });
    }

    [TearDown]
    public void TearDown()
    {
        _factory.Dispose();
        _base.Dispose();
        _connection.Dispose();
    }

    // Direto no banco: cadastrar e entrar por HTTP várias vezes esbarra no limite de login.
    private async Task<HttpClient> PlayerAsync(string username, UserRole role = UserRole.Player)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = User.Create("Jogador Teste", username, $"{username}@spearow.app", DateTimeOffset.UtcNow);
        user.ConfirmEmail();
        user.SetPasswordHash(scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>().HashPassword(user, Password));
        if (role != UserRole.Player) user.ChangeRole(role);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        if (role >= UserRole.Moderator) await db.EnableTwoFactorAsync(user.Id);
        return _factory.CreateAuthenticatedClient(user.Id, username);
    }

    private async Task<HttpClient> OwnerAsync()
    {
        var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var owner = await db.Users.SingleAsync(u => u.Role == UserRole.Owner);
        await db.EnableTwoFactorAsync(owner.Id);
        return _factory.CreateAuthenticatedClient(owner.Id, owner.Username);
    }

    private static Task<HttpResponseMessage> Punish(HttpClient actor, string target, string kind, int? days = null) =>
        actor.PostAsJsonAsync($"/api/staff/people/{target}/sanctions", new ApplySanctionRequest(kind, "motivo de teste", days));

    [Test]
    public async Task Hierarchy_IsEnforcedByTheServer()
    {
        var player = await PlayerAsync("jogadora");
        var mod = await PlayerAsync("moderacao1", UserRole.Moderator);
        var admin = await PlayerAsync("admin1", UserRole.Admin);

        Assert.Multiple(async () =>
        {
            Assert.That((await player.GetAsync("/api/staff/people")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            Assert.That((await mod.GetAsync("/api/staff/people")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
            Assert.That((await mod.GetAsync("/api/staff/overview")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            Assert.That((await Punish(mod, "jogadora", "Block")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            Assert.That((await Punish(mod, "admin1", "Warning")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            var banByAdmin = await admin.PostAsJsonAsync("/api/staff/people/jogadora/ban", new ApplySanctionRequest("Ban", "motivo"));
            Assert.That(banByAdmin.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            Assert.That((await Punish(admin, "spearow", "Warning")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            var roleByAdmin = await admin.PutAsJsonAsync("/api/staff/people/jogadora/role", new ChangeRoleRequest("Moderator", Password));
            Assert.That(roleByAdmin.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        });
    }

    [Test]
    public async Task Block_TakesEffectImmediately_AndAModeratorCannotReplaceIt()
    {
        var (player, _) = await _factory.RegisterConfirmAndLoginAsync(_emails, "jogadora@spearow.app", "jogadora");
        var mod = await PlayerAsync("moderacao1", UserRole.Moderator);
        var admin = await PlayerAsync("admin1", UserRole.Admin);

        Assert.That((await Punish(admin, "jogadora", "Block")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        // O token antigo ainda não expirou, mas já não vale.
        Assert.That((await player.GetAsync("/api/profile")).StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
        var login = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest("jogadora@spearow.app", Password));
        Assert.That(login.StatusCode, Is.EqualTo(HttpStatusCode.Locked));
        Assert.That((await Punish(mod, "jogadora", "Silence", 7)).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That((await mod.DeleteAsync("/api/staff/people/jogadora/sanction")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        Assert.That((await admin.DeleteAsync("/api/staff/people/jogadora/sanction")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        var back = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest("jogadora@spearow.app", Password));
        Assert.That(back.StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task Silence_StopsProfileChangesFriendRequestsAndStaffPowers_AndHistoryStays()
    {
        var player = await PlayerAsync("moderacao1", UserRole.Moderator);
        await PlayerAsync("outra");
        var admin = await PlayerAsync("admin1", UserRole.Admin);

        Assert.That((await Punish(admin, "moderacao1", "Silence", 5)).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That((await Punish(admin, "moderacao1", "Silence", 7)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var other = (await admin.GetFromJsonAsync<PublicProfileDto>("/api/profiles/outra"))!;
        var rename = await player.PutAsJsonAsync("/api/profile", new UpdateProfileRequest("Outro Nome", null, null));
        var platforms = await player.PutAsJsonAsync("/api/profile", new UpdateProfileRequest("Jogador Teste", null, "PC"));
        var handle = await player.PutAsJsonAsync("/api/account/username", new ChangeUsernameRequest("novo.nome", Password));
        var friend = await player.PostAsync($"/api/friends/requests/{other.Id}", null);
        var staff = await player.GetAsync("/api/staff/people");
        var mine = (await player.GetFromJsonAsync<PlayerProfileDto>("/api/profile"))!;
        var publicView = (await admin.GetFromJsonAsync<PublicProfileDto>("/api/profiles/moderacao1"))!;

        Assert.Multiple(() =>
        {
            Assert.That(rename.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That(platforms.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            Assert.That(handle.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That(friend.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That(staff.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            Assert.That(mine.Role, Is.EqualTo("Player"));
            Assert.That(mine.SilencedUntilUtc, Is.Not.Null);
            Assert.That(publicView.SilencedUntilUtc, Is.Not.Null);
        });

        await admin.DeleteAsync("/api/staff/people/moderacao1/sanction");
        var detail = (await admin.GetFromJsonAsync<StaffPersonDetailDto>("/api/staff/people/moderacao1"))!;
        Assert.That(detail.History.Single().LiftedByUsername, Is.EqualTo("admin1"));
        Assert.That((await player.GetAsync("/api/staff/people")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task Warning_IsShownUntilRead_AndSurvivesDeletingTheAccount()
    {
        var player = await PlayerAsync("jogadora");
        var mod = await PlayerAsync("moderacao1", UserRole.Moderator);
        await Punish(mod, "jogadora", "Silence", 30);
        await Punish(mod, "jogadora", "Warning");

        var warning = (await player.GetFromJsonAsync<PlayerProfileDto>("/api/profile"))!.Warnings!.Single();
        Assert.That((await player.PostAsync($"/api/me/warnings/{warning.Id}/seen", null)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await player.GetFromJsonAsync<PlayerProfileDto>("/api/profile"))!.Warnings, Is.Empty);

        using var delete = new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new DeleteAccountRequest(Password))
        };
        Assert.That((await player.SendAsync(delete)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var (again, _) = await _factory.RegisterConfirmAndLoginAsync(_emails, "jogadora@spearow.app", "jogadora");
        var profile = (await again.GetFromJsonAsync<PlayerProfileDto>("/api/profile"))!;
        Assert.That(profile.SilencedUntilUtc, Is.Not.Null);
        var detail = (await mod.GetFromJsonAsync<StaffPersonDetailDto>("/api/staff/people/jogadora"))!;
        Assert.That(detail.History, Has.Count.EqualTo(2));
    }

    [Test]
    public async Task Ban_NeedsPasswordAndUsername_ErasesTheAccount_AndRefusesSignupAgain()
    {
        // HTTPS para o cookie de navegador (Secure) voltar no cadastro.
        var browser = _factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        await PlayerAsync("jogadora");
        await browser.PostAsJsonAsync("/api/auth/login", new LoginRequest("jogadora@spearow.app", Password));
        var owner = await OwnerAsync();

        var noPassword = await owner.PostAsJsonAsync("/api/staff/people/jogadora/ban", new ApplySanctionRequest("Ban", "motivo"));
        var wrongName = await owner.PostAsJsonAsync("/api/staff/people/jogadora/ban",
            new ApplySanctionRequest("Ban", "motivo", Password: OwnerPassword, ConfirmUsername: "outra"));
        var banned = await owner.PostAsJsonAsync("/api/staff/people/jogadora/ban",
            new ApplySanctionRequest("Ban", "motivo", Password: OwnerPassword, ConfirmUsername: "jogadora"));

        Assert.That(noPassword.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(wrongName.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(banned.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await owner.GetAsync("/api/profiles/jogadora")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));

        var sameEmail = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Outra", "outro.nome", "jogadora@spearow.app", Password));
        var sameBrowser = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Outra", "outro.nome", "novo@spearow.app", Password));
        Assert.That(sameEmail.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(sameBrowser.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var list = (await owner.GetFromJsonAsync<StaffPeopleDto>("/api/staff/people?filter=banned"))!;
        var ban = list.Items.Single().Sanction!;
        Assert.That((await owner.DeleteAsync($"/api/staff/bans/{ban.Id}")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        var released = await browser.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Outra", "outro.nome", "novo@spearow.app", Password));
        Assert.That(released.StatusCode, Is.EqualTo(HttpStatusCode.Created));
    }

    [Test]
    public async Task Owner_GivesRoles_WithPassword_ButNeverTheOwnerRole()
    {
        var player = await PlayerAsync("jogadora");
        var owner = await OwnerAsync();
        Task<HttpResponseMessage> Role(string role, string password) =>
            owner.PutAsJsonAsync("/api/staff/people/jogadora/role", new ChangeRoleRequest(role, password));

        Assert.That((await Role("Moderator", "errada-errada")).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That((await Role("Owner", OwnerPassword)).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That((await Role("Moderator", OwnerPassword)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.EnableTwoFactorAsync(await db.Users.Where(u => u.Username == "jogadora").Select(u => u.Id).SingleAsync());
        }
        Assert.That((await player.GetAsync("/api/staff/people")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task OwnerEditsWords_RefusedTextBecomesSystemNote()
    {
        var player = await PlayerAsync("jogador.um");
        var owner = await OwnerAsync();

        Assert.That((await player.GetAsync("/api/staff/words")).StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        var initial = await owner.GetFromJsonAsync<List<string>>("/api/staff/words");
        Assert.That(initial, Is.Not.Empty);

        var added = await owner.PostAsJsonAsync("/api/staff/words", new AddBlockedTermRequest(" Xablau "));
        Assert.That(added.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        var repeated = await owner.PostAsJsonAsync("/api/staff/words", new AddBlockedTermRequest("xablau"));
        Assert.That(repeated.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var unreadable = await owner.PostAsJsonAsync("/api/staff/words", new AddBlockedTermRequest("!!"));
        Assert.That(unreadable.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var check = await owner.GetFromJsonAsync<TextCheckDto>("/api/staff/words/check?field=Bio&text=puro+xablau");
        Assert.That(check!.Problem, Does.Contain("xablau"));

        // Duas tentativas iguais viram uma observação só, e nada é salvo.
        for (var i = 0; i < 2; i++)
        {
            var refused = await player.PutAsJsonAsync("/api/profile", new UpdateProfileRequest("Outro Nome", "puro xablau", null));
            Assert.That(refused.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        }

        var detail = await owner.GetFromJsonAsync<StaffPersonDetailDto>("/api/staff/people/jogador.um");
        Assert.Multiple(() =>
        {
            Assert.That(detail!.Person.DisplayName, Is.EqualTo("Jogador Teste"));
            Assert.That(detail.Bio, Is.Null);
            Assert.That(detail.Person.Sanction, Is.Null);
            Assert.That(detail.Notes, Has.Count.EqualTo(1));
            Assert.That(detail.Notes[0].AuthorUsername, Is.EqualTo(StaffNote.SystemAuthor));
            Assert.That(detail.Notes[0].Text, Does.Contain("puro xablau"));
        });

        Assert.That((await owner.DeleteAsync("/api/staff/words/xablau")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        var accepted = await player.PutAsJsonAsync("/api/profile", new UpdateProfileRequest("Jogador Teste", "puro xablau", null));
        Assert.That(accepted.StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }
}
