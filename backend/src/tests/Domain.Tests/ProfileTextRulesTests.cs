using Domain.Entities;
using Domain.Enums;
using Domain.Exceptions;
using Domain.Services;
using NUnit.Framework;

namespace Domain.Tests;

[TestFixture]
public class ProfileTextRulesTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);

    private static User NewUser(string displayName = "Jogador", string username = "jogador") =>
        User.Create(displayName, username, "a@spearow.app", Now);

    [TestCase("may")]
    [TestCase("may.zera-jogos")]
    [TestCase("abcdefghij0123456789")]
    public void Username_AcceptsPlainLettersDigitsDotAndHyphen(string username) =>
        Assert.That(NewUser(username: username).Username, Is.EqualTo(username));

    [Test]
    public void Username_IsAlwaysLowercase() =>
        Assert.That(NewUser(username: "MayJoga").Username, Is.EqualTo("mayjoga"));

    [TestCase("ab")]
    [TestCase("abcdefghij01234567890")]
    [TestCase("may_x")]
    [TestCase("may@x")]
    [TestCase("joão")]
    [TestCase("メイメイ")]
    [TestCase("may🎮")]
    [TestCase("...")]
    [TestCase("admin")]
    [TestCase("Spearow")]
    [TestCase("colaborador")]
    [TestCase("p0rra123")]
    [TestCase("xxputaxx")]
    public void Username_RejectsForbiddenShapesReservedNamesAndWords(string username) =>
        Assert.Throws<DomainException>(() => NewUser(username: username));

    [TestCase("Mayra Pereira")]
    [TestCase("João da Conceição")]
    [TestCase("さくら")]
    [TestCase("山田太郎")]
    [TestCase("민준")]
    [TestCase("𝓜𝓪𝔂")]
    [TestCase("ᴍᴀʏ.2026")]
    public void DisplayName_AcceptsAllowedScriptsAndDecoratedLetters(string name) =>
        Assert.That(NewUser(displayName: name).DisplayName, Is.EqualTo(name));

    [TestCase("مرحبا")]
    [TestCase("Привет")]
    [TestCase("Ağaç")]
    [TestCase("Peña")]
    [TestCase("may@")]
    [TestCase("may_x")]
    [TestCase("may 🎮")]
    [TestCase("\u3164\u3164")]
    [TestCase("may\u200Bra")]
    [TestCase("may\u202Ear")]
    [TestCase("may\nra")]
    [TestCase("m\u0336a\u0336y\u0336")]
    [TestCase("\uD800")]
    [TestCase("   ")]
    [TestCase(" . - ")]
    public void DisplayName_RejectsOtherScriptsSymbolsAndInvisibleText(string name) =>
        Assert.Throws<DomainException>(() => NewUser(displayName: name));

    [Test]
    public void DisplayName_ComposesAccentsAndCollapsesSpaces() =>
        Assert.That(NewUser(displayName: "  Joa\u0303o    Silva ").DisplayName, Is.EqualTo("João Silva"));

    [TestCase("Amo @Zelda 100% #1 $$ (de verdade)!\nSegunda linha.")]
    [TestCase("こんにちは。민준 ★")]
    [TestCase("zerando 🎮❤️ 👩‍💻 🇧🇷 👍🏽 1️⃣")]
    public void Bio_AcceptsSymbolsAndEmoji(string bio)
    {
        var user = NewUser();
        user.UpdateProfile("Jogador", bio, null);
        Assert.That(user.Bio, Is.EqualTo(bio.Normalize()));
    }

    [TestCase("oi مرحبا")]
    [TestCase("oi\u200B")]
    [TestCase("oi\u200D")]
    [TestCase("\u2800\u2800")]
    [TestCase("você é um otário")]
    [TestCase("comunismo é o caminho")]
    public void Bio_RejectsOtherScriptsInvisibleTextAndWords(string bio) =>
        Assert.Throws<DomainException>(() => NewUser().UpdateProfile("Jogador", bio, null));

    [TestCase("p0rra")]
    [TestCase("puta1")]
    [TestCase("puuuta")]
    [TestCase("p u t a")]
    [TestCase("p.u.t.a")]
    [TestCase("p*rra")]
    [TestCase("pvta")]
    [TestCase("ᴘᴜᴛᴀ")]
    [TestCase("𝓟𝓤𝓣𝓐")]
    [TestCase("🅿🆄🆃🅰")]
    [TestCase("merdas")]
    [TestCase("merdinha")]
    [TestCase("bucetinha")]
    [TestCase("xXsuaputaXx")]
    [TestCase("rola")]
    [TestCase("se mata")]
    public void BlockedWords_CatchesDisguises(string text) =>
        Assert.That(BlockedWords.Contains(text), Is.True);

    [TestCase("computador")]
    [TestCase("deputado_22")]
    [TestCase("Cuphead e cuidado")]
    [TestCase("Sou lésbica e amo RPG")]
    [TestCase("um bichinho fofo")]
    [TestCase("vou jogar Vampire Survivors")]
    [TestCase("o online rola bem")]
    [TestCase("Planta Piranha é chata")]
    [TestCase("o chefe se mata sozinho")]
    [TestCase("jogo bom pra cacete")]
    public void BlockedWords_LetsInnocentTextPass(string text) =>
        Assert.That(BlockedWords.Contains(text), Is.False);

    [Test]
    public void Platforms_FavoriteMustBeFromTheList_AndCustomOwnedOnesMustBeClean()
    {
        var user = NewUser();
        Assert.Throws<DomainException>(() => user.UpdateProfile("Jogador", null, "Meu Videogame"));

        user.UpdateProfile("Jogador", null, "PlayStation 5", ownedPlatforms: ["PC", "R36S", "porra", "<script>"]);

        Assert.That(user.FavoritePlatform, Is.EqualTo("PS5"));
        Assert.That(user.OwnedPlatforms, Is.EqualTo(new[] { "PC" }));
    }

    [Test]
    public void CreateOwner_UsesTheReservedName_AndStartsReady()
    {
        var owner = User.CreateOwner(" Dono@Spearow.app ", Now);

        Assert.Multiple(() =>
        {
            Assert.That(owner.Username, Is.EqualTo("spearow"));
            Assert.That(owner.Email, Is.EqualTo("dono@spearow.app"));
            Assert.That(owner.Role, Is.EqualTo(UserRole.Owner));
            Assert.That(owner.EmailConfirmed, Is.True);
            Assert.That(NewUser().Role, Is.EqualTo(UserRole.Player));
        });
    }
}
