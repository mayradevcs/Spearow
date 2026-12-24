using Domain.Entities;
using Infrastructure.Data;
using Infrastructure.ExternalApis.Durations;
using Infrastructure.Persistence.Seed;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Api.Extensions;

public static class DatabaseExtensions
{
    public static async Task InitializeDatabaseAsync(
        this WebApplication app,
        IConfiguration configuration,
        CancellationToken ct = default)
    {
        var isDevelopment = app.Environment.IsDevelopment();
        var isTesting = app.Environment.IsEnvironment("Testing");

        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        if (db.Database.IsSqlite())
        {
            await db.Database.MigrateAsync(ct);
            await db.InitializeSqlitePragmasAsync(ct);
        }

        if (!isTesting || !string.IsNullOrWhiteSpace(configuration["CatalogSeed:CsvPath"]))
        {
            var seedImporter = scope.ServiceProvider.GetRequiredService<DurationCatalogSeedImporter>();
            await seedImporter.ImportAsync(app.Environment.ContentRootPath);
        }

        if (!isDevelopment && !isTesting)
        {
            return;
        }

        await DatabaseSeeder.SeedAsync(db);

        if (!isDevelopment)
        {
            return;
        }

        var devSeedPassword = configuration["SPEAROW_DEV_SEED_PASSWORD"];
        if (!string.IsNullOrWhiteSpace(devSeedPassword))
        {
            var devSeedEmail = configuration["SPEAROW_DEV_SEED_EMAIL"];
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
            await DatabaseSeeder.EnsureDevSeedPasswordAsync(
                db,
                user => hasher.HashPassword(user, devSeedPassword),
                scope.ServiceProvider.GetRequiredService<TimeProvider>(),
                devSeedEmail);
        }
    }
}